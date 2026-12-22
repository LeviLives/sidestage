#!/usr/bin/env python3
"""Open-period timing store, shared kit function (v1). Standard library only.

The server half of functions/timing.js, lifted from the Study viewer (~/coursework/viewer/study.py: timing_period_clean,
timing_periods_merge, timing_dump, timing_day, timing_day_text, cmd_timing; coursework commit fab52f7) and made general.
The file format is the same as the viewer's timing.json, so this reads that file too:

    {"v": 1, ... any other keys are kept as they are ...,
     "periods": [
      {"id":"p...","s":"2026-12-20T08:12:05-05:00","e":"2026-12-20T08:31:40-05:00","a":1104,"f":"reads/x","q":""},
      ...one line per period...
     ]}

A period: id, f (the item), q (the part inside it, "" if none), s and e (local ISO with the UTC offset), a (active
seconds, never more than e - s). Sent again or grown, a period is updated by its id (earliest start, latest end, the
larger active time), never added twice. The newest MAX_PERIODS (20000) are kept. Writes happen under a lock file and
through a temporary file swapped in, so two servers writing the same file lose nothing.

Use from an app's own server:
    import timing_store
    timing_store.append(path, body["periods"])          # POST {periods: [...]} from timing.js
    timing_store.handle(self, path)                     # or let it answer GET/POST /api/timing in a BaseHTTPRequestHandler
    timing_store.day_summary(timing_store.read(path)["periods"], datetime.date.today())

CLI, equal to `study.py timing`:
    python3 timing_store.py [timing] [--day YYYY-MM-DD] [--json] [--file PATH] [--gap MIN]
(--file defaults to ./timing.json). Prints the day's focus blocks (periods less than --gap minutes apart, 10 by
default, joined) and the day total. Guide: "functions/timing - How this works.md".
"""
import datetime
import json
import math
import os
import pathlib
import re
import sys

MAX_PERIODS = 20000      # periods kept (newest)
MAX_BATCH = 2000         # periods accepted in one request
GAP_MIN = 10             # --day: periods less than this many minutes apart join into one focus block
WHOLE = ("", "(whole file)")   # part keys that mean "no part" (the viewer writes "(whole file)")
_ID = re.compile(r"[A-Za-z0-9_-]{6,40}")


def when(s):
    """An ISO time with its UTC offset ("2026-12-20T08:12:05-05:00") -> an aware datetime, else None."""
    if not isinstance(s, str) or not 10 <= len(s) <= 40:
        return None
    try:
        d = datetime.datetime.fromisoformat(s)
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def clean_period(p):
    """One period from a page -> {"id", "f", "q", "s", "e", "a"}, or None when it is not one."""
    if not isinstance(p, dict):
        return None
    pid, f, q, a = p.get("id"), p.get("f"), p.get("q", ""), p.get("a")
    if not isinstance(pid, str) or not _ID.fullmatch(pid):
        return None
    if not isinstance(f, str) or not f or len(f) > 600 or not isinstance(q, str) or len(q) > 400:
        return None
    ds, de = when(p.get("s")), when(p.get("e"))
    if ds is None or de is None or de < ds or (de - ds).total_seconds() > 2 * 86400:
        return None
    if not isinstance(a, (int, float)) or isinstance(a, bool) or not math.isfinite(a) or a < 0:
        return None
    a = min(int(round(a)), int(math.ceil((de - ds).total_seconds())) + 1)
    return {"id": pid, "f": f, "q": q, "s": p["s"], "e": p["e"], "a": a}


def merge_periods(periods, new, cap=MAX_PERIODS):
    """periods (a list, changed in place) + new clean periods. A new id is added; a known id keeps the earlier start,
    the later end and the larger active time. Returns True when anything changed. Start order, newest `cap` kept."""
    by = {x["id"]: x for x in periods}
    changed = False
    for n in new:
        o = by.get(n["id"])
        if o is None:
            periods.append(n)
            by[n["id"]] = n
            changed = True
            continue
        before = (o["s"], o["e"], o["a"])
        if when(n["s"]) < when(o["s"]):
            o["s"] = n["s"]
        if when(n["e"]) > when(o["e"]):
            o["e"] = n["e"]
        o["a"] = max(o["a"], n["a"])
        changed = changed or before != (o["s"], o["e"], o["a"])
    if changed:
        periods.sort(key=lambda x: when(x["s"]))
        del periods[:-cap]
    return changed


def read(path):
    """The store as a dict with "v" and "periods" (clean); other keys are kept. Missing or bad file: empty."""
    try:
        j = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        j = {}
    if not isinstance(j, dict):
        j = {}
    ps = j.get("periods")
    j["v"] = j.get("v", 1)
    j["periods"] = [c for c in (clean_period(x) for x in (ps if isinstance(ps, list) else [])) if c]
    return j


def dump(data):
    """The file's text: other keys indented, then one short line per period (a git diff shows one line per period)."""
    base = {k: v for k, v in data.items() if k != "periods"}
    text = json.dumps(base, indent=1, sort_keys=True, ensure_ascii=False)
    ps = data.get("periods") or []
    if ps:
        lines = ",\n".join("  " + json.dumps({k: x[k] for k in ("id", "s", "e", "a", "f", "q")}, ensure_ascii=False,
                                              separators=(",", ":")) for x in ps)
        text = text[:-2] + ',\n "periods": [\n' + lines + "\n ]\n}"
    return text + "\n"


def append(path, periods, cap=MAX_PERIODS):
    """Add or update periods in the file at `path` (under a lock, written through a temp file). Returns how many
    periods the file holds after it. Raises ValueError for a request that is not a list of at most MAX_BATCH."""
    if not isinstance(periods, list) or len(periods) > MAX_BATCH:
        raise ValueError(f"periods is a list of at most {MAX_BATCH}")
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    lockp = path.with_name("." + path.name + ".lock")
    with open(lockp, "a") as lk:
        try:
            import fcntl
            fcntl.flock(lk, fcntl.LOCK_EX)
        except ImportError:      # not on macOS or Linux: one writer at a time is up to the app
            fcntl = None
        try:
            data = read(path)
            if merge_periods(data["periods"], [c for c in map(clean_period, periods) if c], cap):
                tmp = path.with_name(path.name + ".tmp")
                tmp.write_text(dump(data), encoding="utf-8")
                os.replace(tmp, path)
            return len(data["periods"])
        finally:
            if fcntl:
                fcntl.flock(lk, fcntl.LOCK_UN)


def day_summary(periods, day, gap_min=GAP_MIN):
    """The periods that started on `day` (a date, in the local time each period was written in) -> focus blocks:
    sorted by start, joined while the next starts within gap_min of the block's end. Each block: start-end, active
    seconds, and per item its active seconds and parts (largest first)."""
    ps = []
    for x in periods:
        ds, de = when(x["s"]), when(x["e"])
        if ds is not None and de is not None and ds.date() == day:
            ps.append((ds, de, x))
    ps.sort(key=lambda t: t[0])
    blocks = []
    for ds, de, x in ps:
        b = blocks[-1] if blocks else None
        if b is None or (ds - b["_e"]).total_seconds() > gap_min * 60:
            b = {"_s": ds, "_e": de, "active_s": 0, "_files": {}}
            blocks.append(b)
        b["_e"] = max(b["_e"], de)
        b["active_s"] += x["a"]
        fq = b["_files"].setdefault(x["f"], {})
        fq[x["q"]] = fq.get(x["q"], 0) + x["a"]
    out = []
    for b in blocks:
        files = sorted(({"path": f, "active_s": sum(q.values()),
                         "questions": [{"key": k, "active_s": v} for k, v in sorted(q.items(), key=lambda kv: -kv[1])]}
                        for f, q in b["_files"].items()), key=lambda d: -d["active_s"])
        out.append({"start": b["_s"].strftime("%H:%M"), "end": b["_e"].strftime("%H:%M"),
                    "start_iso": b["_s"].isoformat(timespec="seconds"), "end_iso": b["_e"].isoformat(timespec="seconds"),
                    "active_s": b["active_s"], "files": files})
    return {"day": day.isoformat(), "gap_min": gap_min, "total_active_s": sum(b["active_s"] for b in out), "blocks": out}


def mins(sec):
    m = int(round(sec / 60))
    if sec > 0 and m == 0:
        return "<1m"
    return f"{m // 60}h{m % 60:02d}m" if m >= 60 else f"{m}m"


def _name(path):
    # "ELEC353_notes/walkthrough/x.md" -> "ELEC353_notes/x" (first folder + last name, no .md)
    parts = path.split("/")
    stem = re.sub(r"\.md$", "", parts[-1])
    return f"{parts[0]}/{stem}" if len(parts) > 1 else stem


def _q(key):
    return key if len(key) <= 24 else key[:23] + "…"


def day_text(summary):
    """The short text of the CLI: one line per focus block, then the day total (the same lines as study.py timing)."""
    d = datetime.date.fromisoformat(summary["day"])
    head = f"{summary['day']} ({d.strftime('%a')})"
    if not summary["blocks"]:
        return f"{head}: no open periods logged.\n"
    lines = [f"{head}: focus blocks (periods within {summary['gap_min']} min joined)"]
    for b in summary["blocks"]:
        parts = []
        for i, f in enumerate(b["files"][:3]):
            qs = [q for q in f["questions"] if q["key"] not in WHOLE]
            name = _name(f["path"]) + ("" if i == 0 else " " + mins(f["active_s"]))
            if i == 0 and qs:
                top = ", ".join(f"{_q(q['key'])} {mins(q['active_s'])}" for q in qs[:3])
                name += f" ({top}{', +' + str(len(qs) - 3) if len(qs) > 3 else ''})"
            parts.append(name)
        more = len(b["files"]) - 3
        lines.append(f"{b['start']}-{b['end']}  active {mins(b['active_s'])}  " + "; ".join(parts) +
                     (f"; +{more} more files" if more > 0 else ""))
    n = len(summary["blocks"])
    lines.append(f"Total active {mins(summary['total_active_s'])} in {n} block{'s' if n != 1 else ''}.")
    return "\n".join(lines) + "\n"


def handle(h, path, route="/api/timing", token=None, token_header="X-Timing-Token"):
    """Answer GET/POST `route` inside a http.server BaseHTTPRequestHandler `h`. Returns True when it answered.
    POST {periods: [...]} -> {"ok": true, "count": n}. GET [?day=YYYY-MM-DD&gap=10] -> that day's summary (JSON).
    With `token`, a POST must carry it in `token_header` (timing.js: headers option). Host checks stay the app's job."""
    from urllib.parse import urlsplit, parse_qs
    u = urlsplit(h.path)
    if u.path != route or h.command not in ("GET", "POST"):
        return False

    def send(code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        h.send_response(code)
        h.send_header("Content-Type", "application/json; charset=utf-8")
        h.send_header("Content-Length", str(len(b)))
        h.send_header("Cache-Control", "no-store")
        h.end_headers()
        h.wfile.write(b)
        return True

    if h.command == "GET":
        qs = parse_qs(u.query)
        try:
            d = datetime.date.fromisoformat(qs["day"][0]) if "day" in qs else datetime.date.today()
            g = int(qs["gap"][0]) if "gap" in qs else GAP_MIN
        except ValueError:
            return send(400, {"error": "day is YYYY-MM-DD, gap is whole minutes"})
        return send(200, day_summary(read(path)["periods"], d, g))
    if token is not None and h.headers.get(token_header) != token:
        return send(403, {"error": "bad token"})
    try:
        n = int(h.headers.get("Content-Length", "0"))
        if n > 2000000:
            return send(413, {"error": "too big"})
        body = json.loads(h.rfile.read(n).decode("utf-8"))
        if not isinstance(body, dict):
            raise ValueError("a JSON object")
        return send(200, {"ok": True, "count": append(path, body.get("periods"))})
    except (ValueError, UnicodeDecodeError) as e:
        return send(400, {"error": f"bad request ({e})"})
    except OSError as e:
        return send(500, {"error": f"the timing file could not be written ({e})"})


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    if args and args[0] == "timing":
        args = args[1:]
    opts, flags = {}, set()
    i = 0
    while i < len(args):
        a = args[i]
        if a in ("--day", "--file", "--gap"):
            if i + 1 >= len(args):
                sys.exit(f"{a} needs a value")
            opts[a] = args[i + 1]
            i += 2
        elif a in ("--json", "-h", "--help"):
            flags.add(a)
            i += 1
        else:
            sys.exit(f"unknown argument {a!r}; usage: timing_store.py [--day YYYY-MM-DD] [--json] [--file PATH] [--gap MIN]")
    if "-h" in flags or "--help" in flags:
        print("usage: timing_store.py [timing] [--day YYYY-MM-DD] [--json] [--file PATH] [--gap MIN]")
        return
    try:
        d = datetime.date.fromisoformat(opts["--day"]) if "--day" in opts else datetime.date.today()
    except ValueError:
        sys.exit("--day takes a date, YYYY-MM-DD")
    try:
        g = int(opts["--gap"]) if "--gap" in opts else GAP_MIN
    except ValueError:
        sys.exit("--gap takes whole minutes")
    summary = day_summary(read(pathlib.Path(opts.get("--file", "timing.json")).expanduser())["periods"], d, g)
    if "--json" in flags:
        print(json.dumps(summary, ensure_ascii=False))
    else:
        sys.stdout.write(day_text(summary))


if __name__ == "__main__":
    main()
