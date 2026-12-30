#!/usr/bin/env python3
"""David's video ads studio helper. Standard library only, spends nothing.

  studio.py new "name" --brand maison [--root DIR]
  studio.py cost plan.json [--rate ILS_PER_USD]
  studio.py check text.txt --brand maison [--prices-ok] [--cues]
  studio.py version PROJECT export.mp4 --change "one thing"
  studio.py like PROJECT v02
  studio.py log log.csv --set date=2027-01-04 --set brand=maison ...
  studio.py rank log.csv
"""
import argparse, csv, json, os, re, shutil, sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
DIRS = ["00-brief", "01-raw", "02-references", "03-anchors", "04-generated", "05-versions", "06-final"]
FIELDS = ["date", "brand", "format", "actor", "hook", "route", "cost_usd", "link", "views", "follows",
          "profile_visits", "booking_conversations", "clients", "variant_of", "changed"]
NUMERIC = ["clients", "booking_conversations", "profile_visits", "follows", "views"]
STALE_DAYS = 14


def die(msg):
    sys.exit("ERROR: " + msg)


def cmd_new(a):
    slug = re.sub(r"[^\w-]+", "-", a.name.strip()).strip("-")
    if not slug:
        die("empty project name")
    p = Path(a.root).expanduser() / f"{date.today():%Y-%m-%d}-{slug}"
    if p.exists():
        die(f"project exists, nothing touched: {p}")
    for d in DIRS:
        (p / d).mkdir(parents=True)
    (p / "liked.json").write_text(json.dumps({"brand": a.brand, "liked": None, "versions": []}, ensure_ascii=False, indent=2), "utf-8")
    print(p)


def cost_route(route, prices):
    rows, one, budget, notes = [], 0.0, 0.0, set()
    for s in route["shots"]:
        e = prices["engines"].get(s["engine"])
        if e is None:
            die(f"no price for engine '{s['engine']}'. Verify it live and add it to prices.json")
        if e["unit"] == "image":
            qty = s.get("images", 1)
        else:
            qty = max(s["seconds"], e.get("min", 0))
        takes = s.get("takes", 1)
        if qty <= 0 or takes < 1:
            die(f"shot {s['id']}: quantity and takes must be positive")
        c = qty * e["rate"]
        one += c
        budget += c * takes
        if e["rate"] and e["grade"] != "A":
            notes.add(f"{s['engine']}: price not confirmed on the provider page")
        if not e["connected"]:
            notes.add(f"{s['engine']}: NOT connected")
        rows.append((s["id"], s["engine"], qty, e["unit"], c, takes, c * takes))
    return rows, one, budget, sorted(notes)


def cmd_cost(a):
    prices = json.loads((HERE / "prices.json").read_text("utf-8"))
    plan = json.loads(Path(a.plan).read_text("utf-8"))
    age = (date.today() - date.fromisoformat(prices["checked"])).days
    print(f"Prices checked {prices['checked']} ({age} days ago)" + ("  STALE, re-verify before Gate 4" if age > STALE_DAYS else ""))
    for name, r in plan["routes"].items():
        rows, one, budget, notes = cost_route(r, prices)
        secs = sum(s["seconds"] for s in r["shots"] if "seconds" in s)
        print(f"\n== {name}: {secs:g} s on screen")
        if secs != plan["length"]:
            die(f"{name}: shots add up to {secs:g} s, video is {plan['length']} s")
        for i, e, q, u, c, t, b in rows:
            print(f"{i:>4}  {e:<22}{q:>5g} {u:<7}${c:>7.3f}  x{t} takes = ${b:>7.3f}")
        ils = f"  (~{budget * a.rate:.0f} ILS at {a.rate})" if a.rate else ""
        print(f"One clean take ${one:.2f} | failed takes ${budget - one:.2f} | ceiling to approve ${budget:.2f}{ils}")
        for n in notes:
            print("  ! " + n)


BRANDS = {"david": r"MEN['’]?S\s+GROOMING", "maison": r"MAISON\s+DE\s+BUZAGLO"}


def check_text(text, brand, prices_ok=False, cues=False):
    bad = []
    if re.search(r"[\u2014\u2013\u2015]|--", text):
        bad.append("long dash or double hyphen")
    other = "maison" if brand == "david" else "david"
    if re.search(BRANDS[other], text, re.I):
        bad.append(f"mentions the other brand ({other})")
    if not prices_ok and re.search(r"\d+\s*(ש[\"״']?ח|שקל|₪|shekel|ILS)|₪\s*\d+", text, re.I):
        bad.append("price in the text, David did not ask for prices")
    if cues:
        prev = None
        for n, line in enumerate((l.strip() for l in text.splitlines()), 1):
            if not line:
                continue
            if len(line.split()) > 3:
                bad.append(f"cue {n} has more than 3 words: {line}")
            if line == prev:
                bad.append(f"cue {n} repeats the one before: {line}")
            prev = line
    return bad


def cmd_check(a):
    bad = check_text(Path(a.file).read_text("utf-8"), a.brand, a.prices_ok, a.cues)
    for b in bad:
        print("FAIL " + b)
    if bad:
        sys.exit(1)
    print("OK")


def load_state(project):
    f = Path(project) / "liked.json"
    if not f.exists():
        die(f"not a studio project: {project}")
    return f, json.loads(f.read_text("utf-8"))


def cmd_version(a):
    f, st = load_state(a.project)
    src = Path(a.file)
    if not src.is_file():
        die(f"no such file: {src}")
    n = max([int(v["id"][1:]) for v in st["versions"]] or [0]) + 1
    dst = Path(a.project) / "05-versions" / f"v{n:02d}{src.suffix}"
    if dst.exists():
        die(f"refusing to overwrite {dst}")
    shutil.copy2(src, dst)
    st["versions"].append({"id": f"v{n:02d}", "file": dst.name, "parent": st["liked"], "change": a.change, "date": str(date.today())})
    f.write_text(json.dumps(st, ensure_ascii=False, indent=2), "utf-8")
    print(f"{dst}  (branched from {st['liked'] or 'nothing liked yet'})")


def cmd_like(a):
    f, st = load_state(a.project)
    v = next((v for v in st["versions"] if v["id"] == a.version), None)
    if not v:
        die(f"unknown version {a.version}")
    os.chmod(Path(a.project) / "05-versions" / v["file"], 0o444)
    st["liked"] = v["id"]
    f.write_text(json.dumps(st, ensure_ascii=False, indent=2), "utf-8")
    print(f"liked: {v['id']}, now read only")


def cmd_log(a):
    row = {}
    for kv in a.set:
        k, sep, v = kv.partition("=")
        if not sep or k not in FIELDS:
            die(f"unknown field '{k}'. Fields: {', '.join(FIELDS)}")
        if k in NUMERIC + ["cost_usd"] and v and not re.fullmatch(r"\d+(\.\d+)?", v):
            die(f"{k} must be a number or empty")
        row[k] = v
    for k in ("date", "brand", "format", "hook", "route", "cost_usd"):
        if not row.get(k):
            die(f"missing {k}")
    p = Path(a.log)
    fresh = not p.exists()
    with p.open("a", encoding="utf-8", newline="") as h:
        w = csv.DictWriter(h, FIELDS)
        if fresh:
            w.writeheader()
        w.writerow(row)
    print("logged")


def cmd_rank(a):
    with open(a.log, encoding="utf-8", newline="") as h:
        rows = list(csv.DictReader(h))
    # unknown sorts below a measured zero
    rows.sort(key=lambda r: tuple(float(r[k]) if r.get(k) else -1 for k in NUMERIC), reverse=True)
    for i, r in enumerate(rows, 1):
        print(f"{i}. {r['date']} {r['brand']} {r['format']} {r['hook']} | " + " ".join(f"{k}={r[k] or '?'}" for k in NUMERIC))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("new"); p.add_argument("name"); p.add_argument("--brand", choices=BRANDS, required=True); p.add_argument("--root", default="."); p.set_defaults(f=cmd_new)
    p = sub.add_parser("cost"); p.add_argument("plan"); p.add_argument("--rate", type=float); p.set_defaults(f=cmd_cost)
    p = sub.add_parser("check"); p.add_argument("file"); p.add_argument("--brand", choices=BRANDS, required=True); p.add_argument("--prices-ok", action="store_true"); p.add_argument("--cues", action="store_true"); p.set_defaults(f=cmd_check)
    p = sub.add_parser("version"); p.add_argument("project"); p.add_argument("file"); p.add_argument("--change", required=True); p.set_defaults(f=cmd_version)
    p = sub.add_parser("like"); p.add_argument("project"); p.add_argument("version"); p.set_defaults(f=cmd_like)
    p = sub.add_parser("log"); p.add_argument("log"); p.add_argument("--set", action="append", default=[], required=True); p.set_defaults(f=cmd_log)
    p = sub.add_parser("rank"); p.add_argument("log"); p.set_defaults(f=cmd_rank)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
