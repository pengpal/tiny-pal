"""Was anyone at this machine? Only the seconds since the mouse or keyboard was last used are read, never what was typed.

After AWAY_SEC without either, the next use counts as coming back: `summary` then tells the page what the jobs did meanwhile.
macOS only for now. Where the time can't be read, nobody is ever "away" and the page says nothing.
"""
import ctypes
import sys
import threading
import time
from datetime import datetime, timezone

import agent_log

AWAY_SEC = 600   # no mouse or keyboard for this long: away
KEEP_SEC = 1800  # a return nobody was told about by then is old news
EVERY = 5

_lock = threading.Lock()
_back = None      # the last return: {"start", "end", "done", "waiting", "failed"}
_quartz = None


def idle_sec():
    """seconds since the mouse or keyboard was last used, or None where that can't be read"""
    global _quartz
    if sys.platform != "darwin":
        return None
    try:
        if _quartz is None:
            f = ctypes.CDLL("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices").CGEventSourceSecondsSinceLastEventType
            f.restype, f.argtypes = ctypes.c_double, [ctypes.c_int32, ctypes.c_uint32]
            _quartz = f
        sec = _quartz(1, 0xFFFFFFFF)  # the real devices, any kind of event
        return sec if sec >= 0 else None
    except (OSError, AttributeError):
        return None


class Watch:
    """turns readings into absences"""

    def __init__(self):
        self.idle = self.mono = self.last = None  # last: when the machine was last used, by the clock on the wall

    def look(self, idle, mono, wall):
        """(start, end) of an absence that has just ended, else None. While the machine sleeps, `mono` and `idle` may
        both stand still and only `wall` goes on: a use shows as less idle time than the time that passed would give"""
        if idle is None:
            return None
        first = self.last is None
        used = first or idle < self.idle + (mono - self.mono) - 1
        self.idle, self.mono = idle, mono
        if not used:
            return None
        before, self.last = self.last, wall - idle
        return None if first or self.last - before < AWAY_SEC else (before, self.last)


def what_happened(start, end):
    """the jobs that finished, stopped to wait for a person, or were cut off between start and end"""
    jobs = agent_log.collect(end, since=start)[0]
    jobs = [j for j in jobs if not j["background"] and j["last"] >= start]
    return {"start": start, "end": end,
            "done": sum(1 for j in jobs if j["state"] == "sleeping" and not j["failed"] and j["finished"] and j["finished"] >= start),
            "waiting": [j["key"] for j in jobs if j["state"] == "waiting"],
            "failed": [j["key"] for j in jobs if j["failed"]]}


def summary(now=None):
    """for /api/status: the last return, while it is news"""
    with _lock:
        b = _back
    if not b or ((now or datetime.now(timezone.utc)) - b["end"]).total_seconds() > KEEP_SEC:
        return None
    return {"id": b["start"].isoformat(), "done": b["done"], "waiting": b["waiting"], "failed": b["failed"]}


def start():
    def loop():
        global _back
        watch = Watch()
        while True:
            try:
                gone = watch.look(idle_sec(), time.monotonic(), time.time())
                if gone:
                    b = what_happened(*(datetime.fromtimestamp(t, timezone.utc) for t in gone))
                    with _lock:
                        _back = b
            except Exception as e:  # a summary is not worth losing the watch over
                print(f"tiny-pal: could not sum up the time away: {e!r}", file=sys.stderr)
            time.sleep(EVERY)

    if idle_sec() is not None:
        threading.Thread(target=loop, daemon=True, name="presence").start()
