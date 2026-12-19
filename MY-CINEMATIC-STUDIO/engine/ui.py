"""Local control panel (Hebrew, RTL). Standard library only. http://127.0.0.1:7880"""
from __future__ import annotations

import base64
import json
import threading
import traceback
import uuid
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

import cv2

from . import backgrounds, media, pipeline

ROOT = pipeline.ROOT
JOBS: dict = {}
LOCK = threading.Lock()  # one heavy job at a time


def _state():
    vids = sorted((f for f in (ROOT / "INPUT").iterdir() if f.suffix.lower() in pipeline.VIDEO_EXT),
                  key=lambda f: -f.stat().st_mtime)
    outs = sorted((ROOT / "OUTPUT").glob("*.mp4"), key=lambda f: -f.stat().st_mtime)
    return {
        "videos": [f.name for f in vids],
        "outputs": [f.name for f in outs][:30],
        "presets": [{k: p[k] for k in ("id", "name_he", "description_he", "background")} | {"key_color": p["key"]["color"], "angle": p["key"]["angle"], "shadow": p["shadow"]["type"]}
                    for p in pipeline.list_presets()],
        "backgrounds": [{"id": b["id"], "name_he": b["name_he"], "file": b["file"]}
                        for b in backgrounds.load_library(ROOT)["backgrounds"]],
        "brand": pipeline.brand(),
    }


def _job(fn, *args):
    jid = uuid.uuid4().hex[:8]
    JOBS[jid] = {"status": "בתור", "log": [], "result": None}

    def run():
        with LOCK:
            JOBS[jid]["status"] = "עובד"
            old = pipeline.log
            pipeline.log = lambda m: (JOBS[jid]["log"].append(str(m)), old(m))
            try:
                JOBS[jid]["result"] = fn(*args)
                JOBS[jid]["status"] = "הסתיים"
            except Exception as e:
                traceback.print_exc()
                JOBS[jid]["status"] = "תקלה"
                JOBS[jid]["log"].append(str(e))
            finally:
                pipeline.log = old
    threading.Thread(target=run, daemon=True).start()
    return jid


def _do_preview(req):
    src = ROOT / "INPUT" / req["file"]
    info = media.probe(src)
    k = int(info.frames * float(req.get("at", 0.5)))
    r = pipeline.render(src, req.get("preset"), req.get("bg"), req.get("aspect"), req.get("overrides") or {},
                        preview_frames=[k], subject_scale=float(req.get("scale", 1)))
    im = r["previews"][k][..., ::-1]
    h = 960
    im = cv2.resize(im, (int(im.shape[1] * h / im.shape[0]), h), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", im, [cv2.IMWRITE_JPEG_QUALITY, 88])
    return {"image": "data:image/jpeg;base64," + base64.b64encode(buf).decode(), "preset": r["preset"],
            "background": r["background"], "aspect": r["aspect"], "suggestion": r["suggestion"],
            "qc": r["qc_partial"]}


def _do_render(req):
    src = ROOT / "INPUT" / req["file"]
    r = pipeline.render(src, req.get("preset"), req.get("bg"), req.get("aspect"), req.get("overrides") or {},
                        subject_scale=float(req.get("scale", 1)), draft=bool(req.get("draft")))
    return {"output": Path(r["output"]).name, "qc": r["qc"], "seconds": r["seconds"]}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False, default=str).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        p = unquote(self.path.split("?")[0])
        if p == "/":
            return self._send(200, (Path(__file__).parent / "ui.html").read_bytes(), "text/html; charset=utf-8")
        if p == "/api/state":
            return self._send(200, _state())
        if p.startswith("/api/job/"):
            j = JOBS.get(p.rsplit("/", 1)[1])
            return self._send(200 if j else 404, j or {"status": "לא נמצא"})
        for prefix, folder in (("/out/", "OUTPUT"), ("/bg/", "BACKGROUNDS")):
            if p.startswith(prefix):
                f = (ROOT / folder / Path(p[len(prefix):]).name)
                if f.exists():
                    if folder == "BACKGROUNDS":
                        im = cv2.imread(str(f))
                        im = cv2.resize(im, (240, int(240 * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA)
                        return self._send(200, cv2.imencode(".jpg", im)[1].tobytes(), "image/jpeg")
                    return self._send(200, f.read_bytes(), "video/mp4")
        self._send(404, {"error": "not found"})

    def do_POST(self):
        p = self.path
        n = int(self.headers.get("Content-Length", 0))
        if p == "/api/upload":
            name = Path(unquote(self.headers.get("X-Name", "video.mp4"))).name
            dest = ROOT / "INPUT" / name
            k = 2
            while dest.exists():  # never overwrite an original
                dest = dest.with_name(f"{Path(name).stem}-{k}{Path(name).suffix}")
                k += 1
            with open(dest, "wb") as f:
                left = n
                while left > 0:
                    chunk = self.rfile.read(min(left, 1 << 20))
                    if not chunk:
                        break
                    f.write(chunk)
                    left -= len(chunk)
            return self._send(200, {"file": dest.name})
        req = json.loads(self.rfile.read(n) or b"{}")
        if p == "/api/preview":
            return self._send(200, {"job": _job(_do_preview, req)})
        if p == "/api/render":
            return self._send(200, {"job": _job(_do_render, req)})
        self._send(404, {"error": "not found"})


def serve(port=7880):
    srv = ThreadingHTTPServer(("127.0.0.1", port), H)
    url = f"http://127.0.0.1:{port}"
    print(f"לוח הבקרה פתוח: {url}  (לעצירה: Ctrl+C)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    srv.serve_forever()
