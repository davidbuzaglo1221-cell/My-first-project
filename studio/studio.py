#!/usr/bin/env python3
"""TITAN AI Studio — one command line for the whole production chain.

Every local ComfyUI job goes through the official Comfy MCP server (comfy-mcp,
stdio), the same connection Claude Code uses. Video generation that needs a GPU
goes to free Hugging Face ZeroGPU Spaces (no credits, no subscription).

  studio.py new      <project>                       create a project folder
  studio.py image    <project> <shot> "<prompt>" [--seed N] [--w 720 --h 1280]
  studio.py animate  <project> <shot> "<motion prompt>" [--seconds 4] [--engine wan|ltx]
  studio.py enhance  <project> <shot> [--look sepia|cinema|clean] [--stabilize]
  studio.py produce  <project>                       run every shot in shots.json, then cut
  studio.py cut      <project>                       join finished shots into one film

Run it with the ComfyUI venv python: ~/comfy-env/venv/bin/python studio/studio.py ...
"""
import argparse, asyncio, json, os, shutil, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROJECTS = ROOT / "projects"
WF = ROOT / "workflows" / "api"
ENV = Path(os.environ.get("COMFY_ENV_DIR", "/home/user/comfy-env"))
VENV = ENV / "venv"
HFVENV = ENV / "hfvenv"
COMFY_DIR = ENV / "ComfyUI"


def log(msg):
    print(f"[studio] {msg}", flush=True)


# ---------------------------------------------------------------- Comfy MCP
async def _mcp(calls):
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    params = StdioServerParameters(command=str(VENV / "bin" / "comfy-mcp"),
                                   env={**os.environ, "COMFY_BIN": str(VENV / "bin" / "comfy")})
    out = []
    async with stdio_client(params) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            for name, args in calls:
                res = await s.call_tool(name, args)
                text = "".join(getattr(c, "text", "") for c in res.content)
                try:
                    out.append(json.loads(text))
                except json.JSONDecodeError:
                    out.append({"raw": text})
    return out


def mcp(*calls):
    return asyncio.run(_mcp(list(calls)))


def ensure_comfy():
    info = mcp(("server_info", {}))[0]
    if not info.get("server", {}).get("running"):
        log("ComfyUI is not running: launching it")
        mcp(("launch_comfyui", {"extra_args": ["--cpu", "--cache-none"]} if not info.get("hardware", {}).get("gpu") else {}))


def run_workflow(graph: dict, out_dir: Path, timeout=7200):
    """Submit an API-format graph through comfy-mcp, wait, copy outputs to out_dir."""
    ensure_comfy()
    mcp(("free_memory", {}))  # unload the previous stage's models: 15 GB RAM is shared by every stage
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = out_dir / "_workflow.json"
    tmp.write_text(json.dumps(graph, indent=1))
    v = mcp(("validate_workflow", {"workflow_path": str(tmp)}))[0]
    if not v.get("valid", False):
        raise SystemExit(f"workflow invalid: {json.dumps(v.get('errors'))[:800]}")
    if v.get("spends_credits"):
        raise SystemExit("workflow uses paid partner nodes: refused (needs David's approval)")
    sub = mcp(("run_workflow", {"workflow_path": str(tmp), "wait": False}))[0]
    pid = sub.get("prompt_id") or sub.get("data", {}).get("prompt_id")
    if not pid:
        raise SystemExit(f"submit failed: {json.dumps(sub)[:800]}")
    log(f"ComfyUI job {pid} queued")
    t0 = time.time()
    while True:
        st = mcp(("job", {"action": "status", "prompt_id": pid}))[0]
        state = json.dumps(st).lower()
        if '"completed"' in state or '"success"' in state:
            break
        if st.get("error") or '"failed"' in state:
            err = mcp(("job", {"action": "error", "prompt_id": pid}))[0]
            raise SystemExit(f"job failed: {json.dumps(err)[:1200]}")
        if not mcp(("server_info", {}))[0].get("server", {}).get("running"):
            raise SystemExit("ComfyUI stopped during the job (out of memory?): see get_logs")
        if time.time() - t0 > timeout:
            raise SystemExit("job timed out")
        time.sleep(10)
    log(f"done in {time.time() - t0:.0f}s")
    got = mcp(("fetch_outputs", {"prompt_id": pid, "out_dir": str(out_dir)}))[0]
    tmp.unlink(missing_ok=True)
    return got


# ---------------------------------------------------------------- projects
def project(name) -> Path:
    p = PROJECTS / name
    if not p.exists():
        raise SystemExit(f"no project {name}: run `studio.py new {name}`")
    return p


def cmd_new(a):
    p = PROJECTS / a.project
    for sub in ("refs", "images", "clips", "enhanced", "final"):
        (p / sub).mkdir(parents=True, exist_ok=True)
    if not (p / "shots.json").exists():
        (p / "shots.json").write_text(json.dumps({
            "title": a.project, "format": "9:16", "look": "cinema", "music": "",
            "character": {"name": "", "sheet": "refs/character.png", "description": ""},
            "shots": [{"id": "s01", "image_prompt": "", "motion_prompt": "", "seconds": 4, "seed": 1}]
        }, indent=2, ensure_ascii=False))
    log(f"project ready: {p}")


# ---------------------------------------------------------------- image
def cmd_image(a):
    p = project(a.project)
    g = json.loads((WF / "t2i_zimage_turbo_gguf.json").read_text())
    g["5"]["inputs"]["text"] = a.prompt
    g["7"]["inputs"].update(width=a.w, height=a.h)
    g["8"]["inputs"]["seed"] = a.seed
    g["8"]["inputs"]["steps"] = a.steps
    g["10"]["inputs"]["filename_prefix"] = f"studio/{a.project}/{a.shot}"
    tmpdir = p / "images" / f"_{a.shot}"
    run_workflow(g, tmpdir)
    pngs = sorted(tmpdir.rglob("*.png"), key=os.path.getmtime)
    if not pngs:
        raise SystemExit("no image returned")
    dst = p / "images" / f"{a.shot}.png"
    shutil.move(str(pngs[-1]), dst)
    shutil.rmtree(tmpdir, ignore_errors=True)
    (p / "images" / f"{a.shot}.json").write_text(json.dumps(
        {"prompt": a.prompt, "seed": a.seed, "size": [a.w, a.h], "model": "Z-Image-Turbo Q8 GGUF",
         "steps": a.steps}, indent=2, ensure_ascii=False))
    log(f"image -> {dst}")
    return dst


# ---------------------------------------------------------------- animate (free GPU)
SPACES = {
    "wan": "https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space/",
}

ANIMATE_PY = r'''
import json, os, shutil, sys
from gradio_client import Client, handle_file
space, image, prompt, seconds, seed, out, steps = sys.argv[1:8]
c = Client(space, headers={"Authorization": "Bearer hf_proxy_injected_placeholder"}, verbose=False)
res = c.predict(input_image=handle_file(image), prompt=prompt, steps=int(steps),
                duration_seconds=float(seconds), guidance_scale=1,
                guidance_scale_2=1, seed=int(seed), randomize_seed=False, api_name="/generate_video")
video = res[0]["video"] if isinstance(res[0], dict) else res[0]
shutil.copy(video, out)
print(json.dumps({"video": out, "seed": res[1]}))
'''


def cmd_animate(a):
    p = project(a.project)
    img = Path(a.image) if a.image else p / "images" / f"{a.shot}.png"
    if not img.exists():
        raise SystemExit(f"missing start image {img}")
    out = p / "clips" / f"{a.shot}.mp4"
    script = ENV / "animate_space.py"
    script.write_text(ANIMATE_PY)
    log(f"animating on free GPU ({a.engine}) — usually 1–3 minutes")
    r = subprocess.run([str(HFVENV / "bin" / "python"), "-I", str(script), SPACES[a.engine], str(img),
                        a.prompt, str(a.seconds), str(a.seed), str(out), str(a.steps)], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"animate failed: {r.stderr.strip().splitlines()[-1] if r.stderr else r.stdout}")
    (p / "clips" / f"{a.shot}.json").write_text(json.dumps(
        {"engine": "Wan 2.2 14B I2V (Lightning, ZeroGPU)", "prompt": a.prompt, "seconds": a.seconds,
         "seed": a.seed, "start_image": str(img.name)}, indent=2, ensure_ascii=False))
    log(f"clip -> {out}")
    return out


# ---------------------------------------------------------------- enhance
LOOKS = {
    # warm editorial sepia (david-brand): lifted blacks, warm mids, low saturation
    "sepia": "eq=contrast=1.06:saturation=0.55:gamma=0.98,colorbalance=rs=.06:gs=.02:bs=-.06:rm=.05:bm=-.05,curves=all='0/0.03 0.5/0.5 1/0.97'",
    # cinematic teal/amber, deep but not crushed
    "cinema": "eq=contrast=1.08:saturation=0.92,colorbalance=rs=-.04:bs=.05:rh=.05:bh=-.04,curves=all='0/0.02 0.25/0.22 0.75/0.78 1/0.98'",
    "clean": "eq=contrast=1.03:saturation=1.02",
}


def ffmpeg(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"ffmpeg: {r.stderr[-800:]}")


def probe_fps(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    n, d = r.split("/")
    return float(n) / float(d)


def cmd_enhance(a):
    p = project(a.project)
    src = p / "clips" / f"{a.shot}.mp4"
    fps = probe_fps(src)
    # 1) ComfyUI (via comfy-mcp): AI upscale x2 -> 1080x1920, RIFE x2 frame interpolation (before upscaling, to keep RAM low)
    ensure_comfy()  # upload needs a running server (it failed silently when ComfyUI was down)
    up = mcp(("upload_file", {"paths": [str(src)], "overwrite": True}))[0]
    if not (Path(os.environ.get("COMFY_INPUT", "/home/user/comfy-env/ComfyUI/input")) / src.name).exists():
        raise SystemExit(f"upload of {src.name} to ComfyUI failed: {str(up)[:300]}")
    g = json.loads((WF / "enhance_upscale_rife.json").read_text())
    g["1"]["inputs"]["file"] = src.name
    g["5"]["inputs"].update(width=a.w, height=a.h)
    g["8"]["inputs"]["filename_prefix"] = f"studio/{a.project}/{a.shot}_enh"
    frames = p / "enhanced" / f"_{a.shot}_frames"
    shutil.rmtree(frames, ignore_errors=True)
    run_workflow(g, frames)
    pngs = sorted(frames.rglob("*.png"))
    seq = frames / "seq"
    seq.mkdir(exist_ok=True)
    for i, f in enumerate(pngs):
        f.rename(seq / f"{i:05d}.png")
    out_fps = fps * 2
    # 2) ffmpeg finishing: optional stabilisation, grade, grain, gentle sharpening, broadcast encode
    chain = []
    if a.stabilize:
        ffmpeg("-framerate", str(out_fps), "-i", str(seq / "%05d.png"), "-vf",
               f"vidstabdetect=shakiness=5:accuracy=15:result={frames}/t.trf", "-f", "null", "-")
        chain.append(f"vidstabtransform=input={frames}/t.trf:smoothing=12:zoom=1,unsharp=5:5:0.4")
    chain += [LOOKS[a.look], "noise=alls=5:allf=t", "unsharp=5:5:0.35", "format=yuv420p"]
    dst = p / "enhanced" / f"{a.shot}.mp4"
    ffmpeg("-framerate", str(out_fps), "-i", str(seq / "%05d.png"), "-vf", ",".join(chain),
           "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-movflags", "+faststart", str(dst))
    shutil.rmtree(frames, ignore_errors=True)
    log(f"enhanced -> {dst} ({a.w}x{a.h} @ {out_fps:g} fps, look={a.look})")
    return dst


# ---------------------------------------------------------------- produce / cut
def cmd_cut(a):
    p = project(a.project)
    spec = json.loads((p / "shots.json").read_text())
    clips = [p / "enhanced" / f"{s['id']}.mp4" for s in spec["shots"]]
    clips = [c for c in clips if c.exists()]
    if not clips:
        raise SystemExit("no enhanced shots yet")
    lst = p / "final" / "_list.txt"
    lst.write_text("".join(f"file '{c}'\n" for c in clips))
    dst = p / "final" / f"{a.project}.mp4"
    ffmpeg("-f", "concat", "-safe", "0", "-i", str(lst), "-c:v", "libx264", "-crf", "16", "-preset", "slow",
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dst))
    lst.unlink()
    log(f"final -> {dst}")


def cmd_produce(a):
    p = project(a.project)
    spec = json.loads((p / "shots.json").read_text())
    for s in spec["shots"]:
        ns = argparse.Namespace(project=a.project, shot=s["id"], seed=s.get("seed", 1), w=720, h=1280, steps=8,
                                prompt=s["image_prompt"], image=None, engine="wan", seconds=s.get("seconds", 4),
                                look=spec.get("look", "cinema"), stabilize=s.get("stabilize", False))
        if not (p / "images" / f"{s['id']}.png").exists():
            cmd_image(ns)
        if not (p / "clips" / f"{s['id']}.mp4").exists():
            ns.prompt, ns.steps = s["motion_prompt"], s.get("steps", 6)
            cmd_animate(ns)
        if not (p / "enhanced" / f"{s['id']}.mp4").exists():
            ns.w, ns.h = 1080, 1920
            cmd_enhance(ns)
    cmd_cut(a)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("new"); s.add_argument("project"); s.set_defaults(f=cmd_new)
    s = sp.add_parser("image"); s.add_argument("project"); s.add_argument("shot"); s.add_argument("prompt")
    s.add_argument("--seed", type=int, default=1); s.add_argument("--w", type=int, default=720)
    s.add_argument("--h", type=int, default=1280); s.add_argument("--steps", type=int, default=8); s.set_defaults(f=cmd_image)
    s = sp.add_parser("animate"); s.add_argument("project"); s.add_argument("shot"); s.add_argument("prompt")
    s.add_argument("--image"); s.add_argument("--seconds", type=float, default=4); s.add_argument("--seed", type=int, default=1)
    s.add_argument("--steps", type=int, default=6)
    s.add_argument("--engine", default="wan", choices=list(SPACES)); s.set_defaults(f=cmd_animate)
    s = sp.add_parser("enhance"); s.add_argument("project"); s.add_argument("shot")
    s.add_argument("--look", default="cinema", choices=list(LOOKS)); s.add_argument("--stabilize", action="store_true")
    s.add_argument("--w", type=int, default=1080); s.add_argument("--h", type=int, default=1920); s.set_defaults(f=cmd_enhance)
    s = sp.add_parser("produce"); s.add_argument("project"); s.set_defaults(f=cmd_produce)
    s = sp.add_parser("cut"); s.add_argument("project"); s.set_defaults(f=cmd_cut)
    s = sp.add_parser("assemble", help="sync voice-over, shots, music and captions (assemble.py)")
    s.add_argument("project"); s.set_defaults(f=lambda a: subprocess.run([sys.executable, str(Path(__file__).parent / "assemble.py"), a.project], check=True))
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
