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

    def test_page(self):
        said = read_page(self, "first-read.html").split("END")[0].strip()
        self.assertEqual(said, "READ-OK", "\n" + said)
