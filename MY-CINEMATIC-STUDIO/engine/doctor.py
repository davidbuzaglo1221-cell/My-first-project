"""Installation check: prints what is installed and what works, in Hebrew."""
from __future__ import annotations

import importlib
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run() -> bool:
    ok = True

    def line(good, text):
        nonlocal ok
        ok = ok and good
        print(("✓ " if good else "✗ ") + text)

    ff = shutil.which("ffmpeg")
    line(bool(ff), f"FFmpeg: {ff or 'חסר (במק: brew install ffmpeg)'}")
    if ff:
        enc = subprocess.run([ff, "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
        line("libx264" in enc, "מקודד וידאו איכותי (libx264)")
        flt = subprocess.run([ff, "-hide_banner", "-filters"], capture_output=True, text=True).stdout
        z = " zscale " in flt
        print(("✓ " if z else "• ") + ("המרת HDR של אייפון לצבע רגיל" if z else
                                       "אין zscale: סרטוני HDR של אייפון יעובדו, אבל הצבעים עלולים להיות דהויים"))
    for mod, name in (("numpy", "NumPy"), ("cv2", "OpenCV (עם ximgproc לחידוד קצוות)"), ("onnxruntime", "ONNX Runtime (מריץ את מודל ההפרדה)")):
        try:
            m = importlib.import_module(mod)
            extra = ""
            if mod == "cv2":
                extra = "" if hasattr(m, "ximgproc") else " - חסר ximgproc, התקן opencv-contrib-python-headless"
            line(not extra, f"{name} {getattr(m, '__version__', '')}{extra}")
        except ImportError:
            line(False, f"{name}: חסר (pip install -r requirements.txt)")
    model = ROOT / "ASSETS" / "models" / "rvm_mobilenetv3_fp32.onnx"
    if model.exists():
        line(True, "מודל הפרדת אדם (Robust Video Matting) מוכן")
    else:
        print("• מודל הפרדת אדם יורד לבד בהרצה הראשונה (15 מ\"ב)")
    try:
        import onnxruntime as ort
        prov = ort.get_available_providers()
        print(("✓ " if "CoreMLExecutionProvider" in prov else "• ") +
              ("האצה של שבב אפל פעילה" if "CoreMLExecutionProvider" in prov else "ההפרדה רצה על המעבד"))
    except ImportError:
        pass
    bgs = list((ROOT / "BACKGROUNDS").glob("*.*"))
    line(len(bgs) >= 5, f"ספריית רקעים: {len([b for b in bgs if b.suffix != '.json'])} רקעים")
    presets = list((ROOT / "PRESETS").glob("*.json"))
    line(len(presets) >= 10, f"סגנונות תאורה: {len(presets)}")
    return ok
