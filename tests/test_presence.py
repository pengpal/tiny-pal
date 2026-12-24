"""Coming back to the machine: when it counts as an absence, what the jobs did meanwhile, and what the page says"""
import json
from datetime import datetime, timedelta, timezone

import agent_log as a
import presence
import server
from tests import Case
from tests.chrome_page import read_page

now = datetime.now(timezone.utc)


def row(kind, text, minutes, **more):
    msg = {"role": kind, "content": [{"type": "text", "text": text}]}
    if kind == "assistant":
        msg.update(id=f"m{minutes}", model="claude-opus-5-5", stop_reason="end_turn")
    return {"type": kind, "timestamp": (now - timedelta(minutes=minutes)).isoformat(), "cwd": "/w/shop", "message": msg, **more}


class Watching(Case):
    def gone(self, *looks):
        w = presence.Watch()
        return [g for g in (w.look(*x) for x in looks) if g]

    def test_away_and_back(self):
        looks = [(0, 0, 1000)] + [(s, s, 1000 + s) for s in range(5, 900, 5)] + [(2, 900, 1900), (1, 905, 1905)]
        self.assertEqual(self.gone(*looks), [(1000, 1898)])

    def test_short_break(self):
        self.assertEqual(self.gone((0, 0, 1000), (595, 595, 1595), (1, 600, 1600)), [])

    def test_lid_closed(self):
        # both clocks stood still while it slept an hour, then a key was pressed
        self.assertEqual(self.gone((3, 0, 1000), (1, 5, 4605)), [(997, 4604)])

    def test_woke_by_itself(self):
        # awake for a moment with nobody there: not back yet, whether or not the idle time went on during sleep
        self.assertEqual(self.gone((3, 0, 1000), (8, 5, 4605)), [])
        self.assertEqual(self.gone((3, 0, 1000), (3608, 5, 4605)), [])
        self.assertEqual(self.gone((3, 0, 1000), (8, 5, 4605), (13, 10, 4610), (1, 15, 8000)), [(997, 7999)])

    def test_unreadable(self):
        self.assertEqual(self.gone((None, 0, 1000), (None, 5, 9000)), [])


class Meanwhile(Case):
    def test_what_happened(self):
        go = row("user", "go", 700)
        logs = dict(
            done=[go, row("assistant", "Done.", 30)],
            done_last_night=[go, row("assistant", "Done.", 590)],
            before=[go, row("assistant", "Done.", 650)],
            asks=[go, row("assistant", "Which one?", 20)],
            asked_before=[go, row("assistant", "Which one?", 660)],
            limit=[go, row("assistant", "limit", 25, isApiErrorMessage=True, error="rate_limit")],
            stopped=[go, row("user", "[Request interrupted by user]", 28)])
        folder = a.PROJECTS / "shop"
        folder.mkdir()
        for key, rows in logs.items():
            (folder / f"{key}.jsonl").write_text("\n".join(map(json.dumps, rows)) + "\n")
        idle = {"busy": False, "idle": True, "dialog": None, "name": "", "app": "cli", "started": 0}
        a.live_sessions = lambda: {k: idle for k in logs}
        a.t3_open_sessions = a.desktop_open_sessions = lambda: set()
        got = presence.what_happened(now - timedelta(minutes=600), now)
        self.assertEqual((got["done"], got["waiting"], got["failed"]), (2, ["asks"], ["limit"]))

        presence._back = got
        self.addCleanup(setattr, presence, "_back", None)
        self.assertEqual(server.status_json()["away"]["done"], 2)
        self.assertIsNone(presence.summary(now + timedelta(minutes=31)))


class Page(Case):
    def test_page(self):
        for lang in ("en", "th"):
            said = read_page(self, f"welcome.html?{lang}").split("END")[0].strip()
            self.assertEqual(said, "WELCOME-OK", "\n" + said)
