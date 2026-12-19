#!/usr/bin/env python3
"""MY-CINEMATIC-STUDIO - הופך סרטון רגיל שלך לסרטון קולנועי באולפן.

  python3 studio.py                 כל סרטון חדש בתיקיית INPUT -> OUTPUT (בחירה אוטומטית)
  python3 studio.py run FILE [...]  סרטון אחד עם בחירות (ראו --help)
  python3 studio.py preview FILE    שלוש תמונות לדוגמה לפני ייצוא מלא (מהיר)
  python3 studio.py analyze FILE    מה זוהה ומה מומלץ
  python3 studio.py watch           משגיח על INPUT ומעבד כל סרטון חדש שנכנס
  python3 studio.py ui              לוח בקרה בדפדפן: http://127.0.0.1:7880
  python3 studio.py list            סגנונות תאורה ורקעים
  python3 studio.py check           בדיקת התקנה
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))


def _opts(ns) -> dict:
    ov = {}
    for k, attr in (("light_intensity", "intensity"), ("light_color", "color"), ("light_angle", "angle"),
                    ("shadow_type", "shadow"), ("shadow_intensity", "shadow_intensity"), ("effects", "effects"),
                    ("bg_blur", "bg_blur")):
        v = getattr(ns, attr, None)
        if v is not None:
            ov[k] = v
    for kv in getattr(ns, "set", None) or []:
        k, v = kv.split("=", 1)
        try:
            v = json.loads(v)
        except json.JSONDecodeError:
            pass
        ov[k] = v
    return ov


def _print_result(r):
    print()
    print(f"מוכן: {r['output']}")
    print(f"סוג הסרטון: {r['suggestion'].get('type_he', '')}")
    print(f"סגנון: {r['params']['name_he']} | רקע: {r['background']} | יחס: {r['aspect']} | זמן: {r['seconds']} שניות")
    print("בקרת איכות:")
    for line in r["qc"]["lines_he"]:
        print("  " + line)
    if not r["qc"]["passed"]:
        print("  חלק מהבדיקות לא עברו. הפירוט נשמר בתיקיית PROJECTS.")


def _processed_db():
    p = ROOT / "PROJECTS" / "processed.json"
    return p, (json.loads(p.read_text()) if p.exists() else {})


def process_inbox(ns=None, once=True):
    from engine import pipeline
    p, db = _processed_db()
    vids = sorted(f for f in (ROOT / "INPUT").iterdir() if f.suffix.lower() in pipeline.VIDEO_EXT)
    todo = [f for f in vids if db.get(f.name) != f.stat().st_size]
    if not todo and once:
        print("אין סרטונים חדשים בתיקיית INPUT.")
    for f in todo:
        print(f"\n>>> {f.name}")
        try:
            r = pipeline.render(f, preset_id=getattr(ns, "preset", None), bg_id=getattr(ns, "bg", None),
                                aspect=getattr(ns, "aspect", None), overrides=_opts(ns) if ns else {})
            _print_result(r)
            db[f.name] = f.stat().st_size
            p.write_text(json.dumps(db, ensure_ascii=False, indent=1))
        except Exception as e:
            print(f"תקלה בסרטון {f.name}: {e}")
    return todo


def main():
    ap = argparse.ArgumentParser(description="MY-CINEMATIC-STUDIO")
    sub = ap.add_subparsers(dest="cmd")

    def common(sp):
        sp.add_argument("--preset", help="סגנון תאורה, למשל warm-podcast")
        sp.add_argument("--bg", help="רקע, למשל podcast-books")
        sp.add_argument("--aspect", choices=["9:16", "16:9", "1:1", "4:5", "source"])
        sp.add_argument("--intensity", type=float, help="עוצמת תאורה 0-2 (1 = כמו בסגנון)")
        sp.add_argument("--color", help="צבע האור הראשי, למשל #FFB46B")
        sp.add_argument("--angle", type=float, help="זווית האור: 0 מימין, 90 מלמעלה, 180 משמאל")
        sp.add_argument("--shadow", choices=["soft", "contact", "cast", "window", "none"], help="סוג צל")
        sp.add_argument("--shadow-intensity", dest="shadow_intensity", type=float)
        sp.add_argument("--effects", type=float, help="עוצמת אפקטים 0-2 (קו אור, ערפל, זוהר, גרעין)")
        sp.add_argument("--bg-blur", dest="bg_blur", type=float, help="טשטוש הרקע (0 = חד)")
        sp.add_argument("--scale", type=float, default=1.0, help="גודל הדמות 0.5-1 (1 = הכי גדול בלי לחתוך)")
        sp.add_argument("--draft", action="store_true", help="טיוטה מהירה בחצי גודל")
        sp.add_argument("--set", action="append", help="כל פרמטר, למשל rim.color=#88AAFF")

    sp = sub.add_parser("run"); sp.add_argument("file"); common(sp)
    sp = sub.add_parser("preview"); sp.add_argument("file"); common(sp)
    sp = sub.add_parser("analyze"); sp.add_argument("file")
    sp = sub.add_parser("watch"); common(sp)
    sp = sub.add_parser("ui"); sp.add_argument("--port", type=int, default=7880)
    sub.add_parser("list"); sub.add_parser("check")
    ns = ap.parse_args()

    if ns.cmd in (None,):
        process_inbox(ns)
        return
    if ns.cmd == "check":
        from engine import doctor
        sys.exit(0 if doctor.run() else 1)
    from engine import pipeline, backgrounds
    if ns.cmd == "list":
        print("סגנונות תאורה:")
        for p in pipeline.list_presets():
            print(f"  {p['id']:16} {p['name_he']} - {p['description_he']}")
        print("\nרקעים:")
        for b in backgrounds.load_library(ROOT)["backgrounds"]:
            print(f"  {b['id']:16} {b['name_he']}")
        return
    if ns.cmd == "analyze":
        st = pipeline.analyze_and_matte(Path(ns.file))
        s, sug = st["summary"], pipeline.suggest(st)
        print(json.dumps({"סוג": sug.get("type_he"), "מומלץ": sug, "ניתוח": s}, ensure_ascii=False, indent=1))
        return
    if ns.cmd == "watch":
        print("משגיח על תיקיית INPUT. כל סרטון חדש יעובד לבד. לעצירה: Ctrl+C")
        while True:
            process_inbox(ns, once=False)
            time.sleep(5)
    if ns.cmd == "ui":
        from engine import ui
        ui.serve(ns.port)
        return
    src = Path(ns.file)
    if not src.exists() and (ROOT / "INPUT" / ns.file).exists():
        src = ROOT / "INPUT" / ns.file
    if ns.cmd == "preview":
        import cv2
        from engine import media
        info = media.probe(src)
        n = info.frames
        idx = [int(n * 0.15), int(n * 0.5), int(n * 0.85)]
        r = pipeline.render(src, ns.preset, ns.bg, ns.aspect, _opts(ns), draft=ns.draft, preview_frames=idx,
                            subject_scale=ns.scale)
        d = ROOT / "PROJECTS" / r["project"]
        for k, im in r["previews"].items():
            path = d / f"preview_{r['preset']}_{r['background']}_{k}.jpg"
            cv2.imwrite(str(path), im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
            print(path)
        return
    r = pipeline.render(src, ns.preset, ns.bg, ns.aspect, _opts(ns), draft=ns.draft, subject_scale=ns.scale)
    _print_result(r)


if __name__ == "__main__":
    main()
