"""Past days: what each job did, kept in days.json so a day can still be opened after Claude Code deletes its logs (30 days
by default). Job names, project folders and times only, never what was said. The file stays on this machine and is not in git."""
import json
import threading
import time
import traceback
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import agent_log

DAYS = Path(__file__).parent / "days.json"
SETTLED_SEC = 10 * 60  # a day is kept once it has been over this long: the last lines may be written just after midnight
LOG_DAYS = 30  # Claude Code deletes a log this long after its last line, unless cleanupPeriodDays in its settings says otherwise
MOST_DAYS = 400  # never read further back than this
_lock = threading.Lock()
_kept = None  # what days.json holds: {"2026-12-24": [jobs]}


def midnight(day):
    """local midnight, also right where the clock changes in summer"""
    return datetime(day.year, day.month, day.day).astimezone()


def _load():
    global _kept
    if _kept is None:
        try:
            _kept = json.loads(DAYS.read_text(encoding="utf-8"))
            if not isinstance(_kept, dict):
                raise ValueError("not a {...} object")
        except FileNotFoundError:
            _kept = {}
        except ValueError:
            DAYS.replace(DAYS.with_suffix(".broken"))  # never write over days whose logs may be gone
            _kept = {}
    return _kept


def _save():
    tmp = DAYS.with_suffix(".tmp")
    tmp.write_text(json.dumps(_kept, ensure_ascii=False), encoding="utf-8")
    tmp.replace(DAYS)


def _read(day):
    """one finished day from the logs. Marks (hidden, not counted) are not kept: they apply when the day is shown"""
    start, end = midnight(day), midnight(day + timedelta(days=1))
    sec = lambda t: round(t.timestamp())
    return [{"key": r["key"], "name": r["title"], "place": r["place"], "folder": r["folder"], "background": r["background"],
             "active": round(r["active"]), "tools": r["tools"], "typed": r["typed"], "carried": r["carried"],
             "spans": [[sec(a), sec(b)] for a, b in r["spans"]], "ends": [sec(t) for t in r["ends"]],
             "wrote": sorted({sec(t) for t in r["person"] if start <= t < end})}  # when a person wrote or answered, for the time spent writing
            for r in agent_log.today_summary(end, since=start, until=end)["rows"]]


def jobs_of(day):
    """the jobs of a past day, read from the logs the first time and kept"""
    key = day.isoformat()
    with _lock:
        if key in _load():
            return _kept[key]
    jobs = _read(day)
    if time.time() - midnight(day + timedelta(days=1)).timestamp() >= SETTLED_SEC:
        with _lock:
            _load().setdefault(key, jobs)
            _save()
    return jobs


def _add_wrote(day):
    """a day kept by an earlier version has no "wrote": add it from the logs that are left, and nothing else, as some may be
    gone by now. None: its log is gone, so nobody knows"""
    found = {j["key"]: j["wrote"] for j in _read(day)}
    with _lock:
        for j in _load()[day.isoformat()]:
            j.setdefault("wrote", found.get(j["key"]))
        _save()


def _log_days():
    try:
        n = json.loads(agent_log.CLAUDE_SETTINGS.read_text(encoding="utf-8")).get("cleanupPeriodDays")
    except (OSError, ValueError, AttributeError):
        n = None
    return min(n, MOST_DAYS) if type(n) is int and n > 0 else LOG_DAYS


def first_day(today):
    """the oldest day that can be opened. Of the days before the last LOG_DAYS some logs are gone and a few still used ones
    are left, so they would look emptier than they were: only days kept here go back further"""
    with _lock:
        kept = [date.fromisoformat(k) for k, jobs in _load().items() if jobs]
    oldest = agent_log.oldest_log()
    if oldest:
        kept.append(max(datetime.fromtimestamp(oldest).date(), today - timedelta(days=_log_days() - 1)))
    return min(kept, default=today)


def clock_time(jobs):
    """seconds with at least one of these jobs at work, the same count as agent_log.clock_time: pauses up to GAP_SEC count"""
    total, end = 0, None
    for a, b in sorted(s for j in jobs for s in j["spans"]):
        if end is None or a - end > agent_log.GAP_SEC:
            total, end = total + b - a, b
        elif b > end:
            total, end = total + b - end, b
    return total


def _group(jobs, key):
    by = {}
    for j in jobs:
        by.setdefault(j[key], []).append(j)
    return sorted(({key: name, "sessions": len(js), "active": clock_time(js)} for name, js in by.items()), key=lambda g: -g["active"])


def view(day, today):
    """one past day for the page, in the shape of today's numbers"""
    jobs = jobs_of(day)
    hm = lambda t: datetime.fromtimestamp(t).strftime("%H:%M")
    aside = lambda j: agent_log.marked("not_counted_dirs", j["folder"])
    own = [j for j in jobs if not j["background"]]
    mine = [j for j in own if not aside(j)]
    hidden = {j["place"] for j in mine if agent_log.marked("hidden_dirs", j["folder"])}
    spans = [s for j in mine for s in j["spans"]]
    return {"date": day.isoformat(), "oldest": day <= first_day(today),
            "wall": clock_time(mine), "active": sum(j["active"] for j in mine), "tools": sum(j["tools"] for j in mine),
            "typed": sum(j["typed"] for j in mine),
            "first": hm(min(a for a, _ in spans)) if spans else None, "last": hm(max(b for _, b in spans)) if spans else None,
            "places": [{**p, "hidden": p["place"] in hidden} for p in _group(mine, "place")],
            "not_counted": _group([j for j in own if aside(j)], "place"),
            "background": _group([j for j in jobs if j["background"]], "background"),
            "sessions": [{"key": j["key"], "name": j["name"] or j["key"][:8], "place": j["place"], "active": j["active"], "tools": j["tools"],
                          "carried": j["carried"], "from": hm(j["spans"][0][0]), "to": hm(j["spans"][-1][1]),
                          "spans": [[hm(a), hm(b)] for a, b in j["spans"]], "ends": [hm(t) for t in j["ends"]]}
                         for j in sorted(mine, key=lambda j: -j["active"])]}


def keep_missing(pause=.5):
    """read every finished day that is not kept yet, or lacks what is kept now, oldest first: its logs are the next to be deleted"""
    today = datetime.now().date()
    day = first_day(today)
    while day < today:
        with _lock:
            kept = _load().get(day.isoformat())
            old = kept is not None and any("wrote" not in j for j in kept)
        if kept is None or old:
            _add_wrote(day) if old else jobs_of(day)
            time.sleep(pause)  # the page asks for its own numbers in between
        day += timedelta(days=1)


def _keep_on():
    while True:
        try:
            keep_missing()
        except Exception:  # a full disk, say: the next round tries again
            traceback.print_exc()
        time.sleep(15 * 60)


def start():
    threading.Thread(target=_keep_on, daemon=True).start()
