"""How to update is one value in config.json: the page and the file both change it, while the server runs"""
import json
import os
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import agent_log
import server
import updater
from tests import Case
from tests.chrome_page import read_page


class UpdateMode(Case):
    def setUp(self):
        super().setUp()
        updater.state = dict(updater.state, mode="manual")
        server._config_seen = None
        web = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.addCleanup(web.server_close)
        self.addCleanup(web.shutdown)
        self.url = f"http://127.0.0.1:{web.server_address[1]}/update"
        threading.Thread(target=web.serve_forever, daemon=True).start()

    def post(self, body, **headers):
        req = urllib.request.Request(self.url, json.dumps(body).encode(), {"Content-Type": "application/json", "X-Tiny-Pal": "1", **headers})
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.load(r)

    def by_hand(self, text):
        agent_log.CONFIG_FILE.write_text(text, encoding="utf-8")
        at = agent_log.CONFIG_FILE.stat().st_mtime_ns + 10**9  # an edit is never in the same tick
        os.utime(agent_log.CONFIG_FILE, ns=(at, at))

    def test_page_to_file(self):
        self.assertEqual(self.post({"mode": "auto"}), {"ok": True, "mode": "auto"})
        self.assertEqual(json.loads(agent_log.CONFIG_FILE.read_text(encoding="utf-8")), {"update": "auto"}, "made when there was none")
        self.by_hand('{"workspace": "~/งาน", "mine": 1, "update": "auto"}')
        self.post({"mode": "off"})
        self.assertEqual(json.loads(agent_log.CONFIG_FILE.read_text(encoding="utf-8")), {"workspace": "~/งาน", "mine": 1, "update": "off"}, "the rest stays")
        self.by_hand('\ufeff{"context_warn": 70}')  # Notepad's mark at the front
        self.assertTrue(self.post({"mode": "auto"})["ok"])

    def test_file_to_page(self):
        self.assertEqual(server.update_now()["mode"], "manual")
        self.by_hand('{"update": "auto"}')
        self.assertEqual(server.update_now()["mode"], "auto", "no restart")
        self.by_hand('{"update": "sometimes"}')
        self.assertEqual(server.update_now()["mode"], "off")
        self.assertEqual([p["key"] for p in agent_log.CONFIG_PROBLEMS], ["update"])
        self.post({"mode": "manual"})
        self.assertEqual(agent_log.CONFIG_PROBLEMS, [], "picked again on the page: nothing left to fix")

    def test_two_edits_in_one_tick(self):
        """some systems keep a coarse file time: two quick edits can carry the same one"""
        for mode in ("auto", "off"):
            agent_log.CONFIG_FILE.write_text(json.dumps({"update": mode}), encoding="utf-8")
            os.utime(agent_log.CONFIG_FILE, ns=(10**18, 10**18))
            self.assertEqual(server.update_now()["mode"], mode)

    def test_broken_file_is_not_touched(self):
        self.by_hand('{"workspace": "~/Projects",,}')
        self.assertEqual(self.post({"mode": "auto"}), {"ok": False, "mode": "off"})
        self.assertEqual(agent_log.CONFIG_FILE.read_text(encoding="utf-8"), '{"workspace": "~/Projects",,}')

    def test_guards(self):
        for body, headers in (({"mode": "x"}, {}), ({"mode": None}, {}), ({"mode": "auto"}, {"X-Tiny-Pal": "0"})):
            with self.assertRaises(urllib.error.HTTPError) as e:
                self.post(body, **headers)
            e.exception.close()
        self.assertFalse(agent_log.CONFIG_FILE.exists())

    def test_running(self):
        """a change counts at once; off stops asking GitHub and takes the update bar away"""
        asked, installed = threading.Event(), threading.Event()

        def check():
            updater.state.update(latest="v9.0.0", available=True, note=None)
            asked.set()
        updater.check, updater.apply, updater.FIRST = check, lambda tag, wait=0: installed.set(), 3600
        updater._wake = threading.Event()
        updater.start("off")
        updater.set_mode("manual")
        self.assertTrue(asked.wait(5))
        self.assertFalse(installed.wait(.3), "manual only shows the button")
        updater.set_mode("auto")
        self.assertTrue(installed.wait(5))
        asked.clear()
        updater.set_mode("off")
        self.assertFalse(asked.wait(.3))
        self.assertFalse(updater.public()["available"])

    def test_page(self):
        said = read_page(self, "update-mode.html").split("END")[0].strip()
        self.assertEqual(said, "UPDATE-OK", "\n" + said)
