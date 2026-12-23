"""A turn cut off by an error or stopped by a person is not finished work"""
import json
from datetime import datetime, timedelta, timezone

import agent_log as a
from tests import Case
from tests.chrome_page import read_page

now = datetime.now(timezone.utc)


def row(kind, text, sec, **more):
    msg = {"role": kind, "content": [{"type": "text", "text": text}]}
    if kind == "assistant":
        msg.update(id=f"m{sec}", model="<synthetic>" if "error" in more else "claude-opus-5-5", stop_reason="stop_sequence" if "error" in more else "end_turn")
    return {"type": kind, "timestamp": (now - timedelta(seconds=sec)).isoformat(), "cwd": "/w/shop", "message": msg, **more}


LIMIT = {"isApiErrorMessage": True, "error": "rate_limit"}


class Stopped(Case):
    def jobs(self, live=True, **logs):
        folder = a.PROJECTS / "shop"
        folder.mkdir()
        for key, rows in logs.items():
            (folder / f"{key}.jsonl").write_text("\n".join(map(json.dumps, rows)) + "\n")
        idle = {"busy": False, "idle": True, "dialog": None, "name": "", "app": "cli", "started": 0}
        a.live_sessions = lambda: {k: idle for k in logs} if live else None
        a.t3_open_sessions = a.desktop_open_sessions = lambda: set()
        return {j["key"]: j for j in a.collect(now)[0]}

    def test_error_and_interrupt(self):
        go = row("user", "go", 60)
        got = self.jobs(
            finished=[go, row("assistant", "Done.", 5)],
            limit=[go, row("assistant", "limit reached", 5, **LIMIT)],
            other=[go, row("assistant", "failed", 5, isApiErrorMessage=True, error="something new")],
            went_on=[go, row("assistant", "limit reached", 30, **LIMIT), row("user", "continue", 20), row("assistant", "Done.", 5)],
            retried=[go, row("assistant", "failed", 30, **LIMIT), row("assistant", "Done.", 5)],
            esc=[go, row("user", "[Request interrupted by user for tool use]", 5)],
            old_limit=[row("assistant", "limit reached", 3 * 86400, **LIMIT)])
        assert {j["state"] for j in got.values()} == {"sleeping"}, got
        assert {k: j["failed"] for k, j in got.items()} == {"finished": "", "limit": "rate_limit", "other": "other", "went_on": "",
                                                            "retried": "", "esc": "", "old_limit": "rate_limit"}
        assert [k for k, j in got.items() if j["interrupted"]] == ["esc"]

    def test_without_the_sessions_folder(self):
        got = self.jobs(live=False, limit=[row("assistant", "limit reached", 5, **LIMIT)])
        assert got["limit"]["state"] == "sleeping" and got["limit"]["failed"], got

    def test_page(self):
        for lang in ("th", "en"):
            with self.subTest(lang):
                said = read_page(self, f"stopped.html?lang={lang}").split("END")[0].strip()
                self.assertEqual(said, "STOPPED-OK", "\n" + said)
