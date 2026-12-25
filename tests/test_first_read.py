"""After a restart nothing is read yet: requests that come together read each log once, and the page asks one at a time
and says it is reading instead of showing an empty day"""
import json
import threading
import time
from datetime import datetime, timezone

import agent_log
import server
from tests import Case
from tests.chrome_page import read_page


class SlowCache(dict):
    """counts how often a log was read to its end, and makes each reading take a moment"""
    reads = 0

    def __setitem__(self, key, value):
        time.sleep(.03)
        self.reads += 1
        super().__setitem__(key, value)


class FirstRead(Case):
    def test_each_log_is_read_once(self):
        folder = agent_log.PROJECTS / "-w-app"
        folder.mkdir()
        now = datetime.now(timezone.utc).isoformat()
        for i in range(5):
            (folder / f"{i}.jsonl").write_text(json.dumps({"type": "user", "timestamp": now, "cwd": "/w/app", "message": {"content": f"step {i}"}}) + "\n")
        agent_log._day_cache = cache = SlowCache()
        got = []
        asks = [threading.Thread(target=lambda: got.append(server.today_json())) for _ in range(4)]
        for t in asks:
            t.start()
        for t in asks:
            t.join()
        self.assertEqual([len(d["sessions"]) for d in got], [5] * 4)
        self.assertEqual(cache.reads, 5)
        server.diary_json(1)  # today's page of the diary comes from the same reading
        self.assertEqual(cache.reads, 5)

    def test_says_how_far(self):
        """the page counts along while the first reading runs, and hears nothing once today was read"""
        folder = agent_log.PROJECTS / "-w-app"
        (folder / "0" / "subagents").mkdir(parents=True)
        now = datetime.now(timezone.utc).isoformat()
        for name in ("0", "1", "2", "0/subagents/a"):
            (folder / f"{name}.jsonl").write_text(json.dumps({"type": "user", "timestamp": now, "cwd": "/w/app", "message": {"content": name}}) + "\n")
        seen, real = [], agent_log.read_day
        agent_log._day_seen, agent_log.reading = None, None

        def read_day(*a):
            seen.append(server.progress_json()["reading"] and dict(server.progress_json()["reading"]))
            return real(*a)
        agent_log.read_day = read_day
        server.today_json()
        self.assertEqual(seen, [{"read": n, "of": 4} for n in range(4)])
        self.assertIsNone(server.progress_json()["reading"])
        seen.clear()
        server.today_json()
        self.assertEqual(set(map(str, seen)), {"None"})
        agent_log._day_seen, agent_log.read_day = None, lambda *a: 1 / 0
        with self.assertRaises(ZeroDivisionError):
            server.today_json()
        self.assertIsNone(server.progress_json()["reading"], "not stuck at reading after an error")

    def test_page(self):
        said = read_page(self, "first-read.html").split("END")[0].strip()
        self.assertEqual(said, "READ-OK", "\n" + said)
