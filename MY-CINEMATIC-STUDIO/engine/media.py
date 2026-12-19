"""Video I/O through ffmpeg pipes: probe, frame reader, frame writer with audio mux.

The source file is only ever read. Every output goes to a new path.
"""
from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass, asdict
from fractions import Fraction
from pathlib import Path

import numpy as np

FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"
MAX_LONG_SIDE = 1920  # 4K phone footage is decoded at 1080p: same look, 4x faster


@dataclass
class VideoInfo:
    path: str
    width: int          # display width (rotation applied)
    height: int
    fps: float
    fps_str: str        # exact rational, e.g. 30000/1001
    duration: float
    frames: int
    has_audio: bool
    audio_offset: float  # audio start minus video start, seconds
    hdr: bool
    vfr: bool
    codec: str
    rotation: int

    @property
    def aspect(self) -> float:
        return self.width / self.height

    def to_dict(self):
        return asdict(self)


def _run(cmd: list[str]) -> str:
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def probe(path: str | Path) -> VideoInfo:
    data = json.loads(_run([FFPROBE, "-v", "error", "-print_format", "json",
                            "-show_streams", "-show_format", str(path)]))
    vs = next(s for s in data["streams"] if s["codec_type"] == "video")
    aus = [s for s in data["streams"] if s["codec_type"] == "audio"]
    w, h = int(vs["width"]), int(vs["height"])
    rot = 0
    for sd in vs.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    if "rotate" in vs.get("tags", {}):
        rot = int(vs["tags"]["rotate"])
    if abs(rot) % 180 == 90:
        w, h = h, w
    avg = vs.get("avg_frame_rate", "0/0")
    rfr = vs.get("r_frame_rate", "0/0")
    fr = avg if avg not in ("0/0", "0") else rfr
    fps = float(Fraction(fr)) if fr not in ("0/0", "0") else 30.0
    # Phones record variable frame rate; we render a constant rate at the average.
    vfr = rfr not in ("0/0", "0") and abs(float(Fraction(rfr)) - fps) > 0.5
    if fps > 61 or fps < 10:
        fps, fr = 30.0, "30/1"
    if vfr:
        # round to a clean rate for a constant-frame-rate render
        for clean in (23.976, 24, 25, 29.97, 30, 50, 59.94, 60):
            if abs(fps - clean) < 0.6:
                fps = clean
                fr = {23.976: "24000/1001", 29.97: "30000/1001", 59.94: "60000/1001"}.get(clean, f"{int(clean)}/1")
    dur = float(vs.get("duration") or data["format"].get("duration") or 0)
    vstart = float(vs.get("start_time") or 0)
    astart = float(aus[0].get("start_time") or 0) if aus else 0.0
    transfer = vs.get("color_transfer", "")
    return VideoInfo(
        path=str(path), width=w, height=h, fps=fps, fps_str=fr, duration=dur,
        frames=max(1, int(round(dur * fps))), has_audio=bool(aus),
        audio_offset=round(astart - vstart, 4), hdr=transfer in ("arib-std-b67", "smpte2084"),
        vfr=bool(vfr), codec=vs.get("codec_name", ""), rotation=rot,
    )


def work_size(info: VideoInfo, max_long: int = MAX_LONG_SIDE, crop=None) -> tuple[int, int]:
    cw, ch = (crop[2], crop[3]) if crop else (info.width, info.height)
    s = min(1.0, max_long / max(cw, ch))
    w = int(round(cw * s / 2)) * 2
    h = int(round(ch * s / 2)) * 2
    return w, h


def detect_bars(info: VideoInfo):
    """Black letterbox / pillarbox bars baked into the picture -> content box (x, y, w, h) or None."""
    W, H = info.width, info.height
    acc = None
    for t in np.linspace(0.1, 0.9, 6) * max(0.1, info.duration):
        raw = subprocess.run([FFMPEG, "-v", "error", "-ss", f"{t:.2f}", "-i", info.path, "-frames:v", "1",
                              "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
        if len(raw) < W * H:
            continue
        g = np.frombuffer(raw[: W * H], np.uint8).reshape(H, W)
        acc = g if acc is None else np.maximum(acc, g)
    if acc is None:
        return None
    rows = np.where(acc.max(1) > 24)[0]
    cols = np.where(acc.max(0) > 24)[0]
    if not rows.size or not cols.size:
        return None
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    if y0 < 4 and H - y1 < 4 and x0 < 4 and W - x1 < 4:
        return None
    # even numbers, small inset so no dark seam survives
    x0, y0 = (x0 + 2) // 2 * 2, (y0 + 2) // 2 * 2
    x1, y1 = (x1 - 2) // 2 * 2, (y1 - 2) // 2 * 2
    return [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]


def has_filter(name: str) -> bool:
    try:
        out = _run([FFMPEG, "-hide_banner", "-filters"])
    except Exception:
        return False
    return f" {name} " in out


def _decode_filters(info: VideoInfo, w: int, h: int, crop=None) -> str:
    f = []
    if info.hdr and has_filter("zscale") and has_filter("tonemap"):
        # iPhone HDR (HLG/PQ) -> SDR Rec.709 so colors are not washed out
        f.append("zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,"
                 "tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p")
    f.append(f"fps={info.fps_str}")
    if crop:
        f.append(f"scale={info.width}:{info.height},crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}")
    f.append(f"scale={w}:{h}:flags=lanczos")
    f.append("format=rgb24")
    return ",".join(f)


class FrameReader:
    """Yields HxWx3 uint8 RGB frames at constant frame rate."""

    def __init__(self, info: VideoInfo, w: int, h: int, gray: bool = False, path: str | None = None, crop=None):
        self.w, self.h, self.gray = w, h, gray
        vf = f"scale={w}:{h},format=gray" if gray else _decode_filters(info, w, h, crop)
        cmd = [FFMPEG, "-v", "error", "-i", path or info.path, "-an", "-vf", vf,
               "-f", "rawvideo", "-pix_fmt", "gray" if gray else "rgb24", "-"]
        self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=10 ** 8)
        self.size = w * h * (1 if gray else 3)

    def __iter__(self):
        while True:
            buf = self.proc.stdout.read(self.size)
            if len(buf) < self.size:
                break
            a = np.frombuffer(buf, np.uint8)
            yield a.reshape(self.h, self.w) if self.gray else a.reshape(self.h, self.w, 3)
        self.close()

    def close(self):
        if self.proc.poll() is None:
            self.proc.stdout.close()
            self.proc.kill()
        self.proc.wait()


class FrameWriter:
    """Writes RGB frames; optionally muxes the source audio (kept in sync)."""

    def __init__(self, out: str | Path, w: int, h: int, fps_str: str, audio_src: VideoInfo | None = None,
                 gray_lossless: bool = False, crf: int = 16, preset: str = "slow"):
        cmd = [FFMPEG, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray" if gray_lossless else "rgb24",
               "-s", f"{w}x{h}", "-r", fps_str, "-i", "-"]
        if audio_src is not None and audio_src.has_audio:
            cmd += ["-i", audio_src.path]
        if gray_lossless:
            cmd += ["-c:v", "ffv1", "-level", "3", "-pix_fmt", "gray"]
        else:
            cmd += ["-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-pix_fmt", "yuv420p",
                    "-profile:v", "high", "-tune", "film",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                    "-movflags", "+faststart"]
        if audio_src is not None and audio_src.has_audio:
            off = audio_src.audio_offset
            af = f"adelay={int(off * 1000)}:all=1" if off > 0.001 else (f"atrim=start={-off},asetpts=PTS-STARTPTS" if off < -0.001 else "anull")
            cmd += ["-map", "0:v:0", "-map", "1:a:0", "-af", af, "-c:a", "aac", "-b:a", "256k",
                    "-t", f"{audio_src.duration:.3f}"]
        cmd.append(str(out))
        self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, bufsize=10 ** 8)

    def write(self, frame: np.ndarray):
        self.proc.stdin.write(np.ascontiguousarray(frame).tobytes())

    def close(self):
        self.proc.stdin.close()
        rc = self.proc.wait()
        if rc != 0:
            raise RuntimeError("ffmpeg writer failed")


def audio_envelope(path: str, rate: int = 200) -> np.ndarray | None:
    """Loudness envelope at `rate` Hz, used to prove audio/video sync."""
    try:
        raw = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "8000",
                              "-f", "s16le", "-"], check=True, capture_output=True).stdout
    except subprocess.CalledProcessError:
        return None
    a = np.frombuffer(raw, np.int16).astype(np.float32)
    if a.size < 800:
        return None
    hop = 8000 // rate
    n = a.size // hop
    return np.sqrt((a[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-6)
