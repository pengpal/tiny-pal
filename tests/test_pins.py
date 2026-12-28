"""A pinned job stays listed while it is open, and loses its pin only when a person closes it"""
import json
import sqlite3

import agent_log as a
import server as s
from tests import Case
from tests.test_waiting import write

IDLE = {"busy": False, "idle": True, "dialog": None, "name": "", "app": "cli"}
CLOSE = "<command-name>/exit</command-name>"


class Pins(Case):
    def setUp(self):
        super().setUp()
        self.folder = a.PROJECTS / "shop"
        self.folder.mkdir()
        a.CLOSE_TAGS = [CLOSE]
        a.T3_DB = self.tmp / "t3.sqlite"
        a.DESKTOP = self.tmp / "desktop"
        self.live = {}
        a.live_sessions = lambda: self.live

    def app(self, key, archived):
        d = a.DESKTOP / "claude-code-sessions" / "acct" / "org"
        d.mkdir(parents=True, exist_ok=True)
        (d / f"local_{key}.json").write_text(json.dumps({"cliSessionId": key, "isArchived": archived}))

    def shown(self):
        return {p["key"] for p in s.status_json()["people"]}

    def pins(self):
        return s.pal_json().get("pins")

    def test_stays_on_later_days(self):
        for key in ("pinned", "plain", "parked"):
            write(self.folder, key, 72, "All done.")
        self.live = {"pinned": IDLE, "plain": IDLE}
        self.app("parked", False)  # the app stopped its process by itself
        s.pal_save({"pins": {"pinned": True, "parked": True}})
        self.assertEqual(self.shown(), {"pinned", "parked"})
        self.assertEqual(self.pins(), ["pinned", "parked"])

    def test_gone_for_no_known_reason_keeps_its_pin(self):
        write(self.folder, "job", 1, "All done.")
        s.pal_save({"pins": {"job": True}})
        self.assertEqual(self.shown(), set())
        self.assertEqual(self.pins(), ["job"])
        self.live = {"job": IDLE}
        self.assertEqual(self.shown(), {"job"})

    def test_close_command_unpins(self):
        for key, hours in (("today", 1), ("before", 72), ("shut", 72)):  # shut: its process has ended too
            write(self.folder, key, hours, "All done.", [CLOSE])
        self.live = {"today": IDLE, "before": IDLE}
        s.pal_save({"pins": {"today": True, "before": True, "shut": True, "other": True}})
        self.assertEqual(self.shown(), set())
        self.assertEqual(self.pins(), ["other"])

    def test_archive_unpins(self):
        self.app("away", True)
        self.app("open", False)
        self.app("running", True)
        self.live = {"running": IDLE}
        db = sqlite3.connect(a.T3_DB)
        db.execute("create table orchestration_v2_projection_threads (thread_id, archived_at, deleted_at, payload_json)")
        db.execute("create table orchestration_v2_projection_provider_threads (thread_id, payload_json)")
        for key, archived, deleted, settled in (("t-away", "x", None, None), ("t-deleted", None, "x", None),
                                                ("t-settled", None, None, "x"), ("t-open", None, None, None)):
            db.execute("insert into orchestration_v2_projection_threads values (?, ?, ?, ?)",
                       (key, archived, deleted, json.dumps({"settledAt": settled})))
            db.execute("insert into orchestration_v2_projection_provider_threads values (?, ?)",
                       (key, json.dumps({"nativeThreadRef": {"nativeId": key}})))
        db.commit()
        db.close()
        s.pal_save({"pins": {k: True for k in ("away", "open", "running", "t-away", "t-deleted", "t-settled", "t-open")}})
        s.status_json()
        self.assertEqual(self.pins(), ["open", "running", "t-settled", "t-open"])
