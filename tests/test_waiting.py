"""An unanswered question keeps waiting while its session is open"""
import json
import os
from datetime import datetime, timedelta, timezone

import agent_log as a
from tests import Case

now = datetime.now(timezone.utc)


def write(folder, key, hours, text, after=()):
    at = now - timedelta(hours=hours)
    row = lambda kind, msg: json.dumps({"type": kind, "timestamp": at.isoformat(), "cwd": "/w/shop", "message": msg})
    said = {"role": "assistant", "stop_reason": "end_turn", "content": [{"type": "text", "text": text}]}
    f = folder / f"{key}.jsonl"
    f.write_text("\n".join([row("assistant", said), *(row("user", {"role": "user", "content": t}) for t in after)]) + "\n")
    os.utime(f, (at.timestamp(), at.timestamp()))


def states(live, parked=()):
    a.live_sessions = lambda: live
    a.t3_open_sessions = lambda: set(parked)
    a.desktop_open_sessions = lambda: set()
    return {j["key"]: j for j in a.collect(now)[0]}


class Waiting(Case):
    def test_waits_until_answered(self):
        folder = a.PROJECTS / "shop"
        folder.mkdir()
        write(folder, "ask3h", 3, "Shall I go on?")
        write(folder, "ask3d", 72, "Shall I go on?")
        write(folder, "answered", 72, "Shall I go on?", ["yes"])
        write(folder, "idle3d", 72, "All done.")
        write(folder, "dialog3d", 72, "All done.")
        write(folder, "shut", 3, "Shall I go on?")
        idle = {"busy": False, "idle": True, "dialog": None, "name": "", "app": "cli"}
        live = {k: idle for k in ("ask3h", "answered", "idle3d")}
        live["dialog3d"] = {**idle, "idle": False, "dialog": "permission prompt"}
        got = states(live, parked=["ask3d"])
        assert {k: j["state"] for k, j in got.items()} == {"ask3h": "waiting", "ask3d": "waiting", "dialog3d": "waiting"}, got
        assert got["dialog3d"]["waiting_for"] == "approval"
        assert got["ask3d"]["stuck"]["tool"] is None and got["ask3d"]["stuck"]["sec"] // 3600 == 72, got["ask3d"]["stuck"]
        # no sessions folder: open or closed is unknown, so the 2 hour limit stays
        assert not any(j["state"] == "waiting" for j in states(None).values())
