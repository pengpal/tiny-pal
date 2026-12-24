"""A page left open over an update loads again, and an older one that cannot know about it gets nothing to speak about"""
import json
import threading
import urllib.request
from http.server import ThreadingHTTPServer

import server
from tests import Case


class OldPage(Case):
    def ask(self, path):
        with urllib.request.urlopen(f"http://127.0.0.1:{self.port}{path}", timeout=10) as r:
            return r.read().decode()

    def setUp(self):
        super().setUp()
        job = {"key": "k", "state": "waiting"}
        server.API = {"/api/status": lambda: {"web": server.WEB_MARK, "pal": {"character": "moon", "lang": "en", "sound": False},
                                              "people": [job], "closed": [job], "conflicts": [job]}}
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.port = httpd.server_address[1]
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)

    def test_page_that_says_its_version(self):
        for query in (f"?web={server.WEB_MARK}", "?web=other", "?web="):
            d = json.loads(self.ask("/api/status" + query))
            self.assertEqual((len(d["people"]), d["pal"]["lang"], d["web"]), (1, "en", server.WEB_MARK), query)

    def test_page_from_before(self):
        d = json.loads(self.ask("/api/status"))
        self.assertEqual((d["people"], d["closed"], d["conflicts"]), ([], [], []), "nothing to speak about")
        self.assertNotIn(d["pal"]["lang"], ("th", "en"), "a language the page does not have makes it load again")
        self.assertIs(d["pal"]["sound"], False)

    def test_mark(self):
        self.assertIn(f'tinyPalWeb = "{server.WEB_MARK}"', self.ask("/pal.js"))
        server.WEB = self.tmp / "web"
        server.WEB.mkdir()
        (server.WEB / "a.js").write_text("1")
        first = server.web_mark()
        self.assertEqual(server.web_mark(), first)
        (server.WEB / "a.js").write_text("2")
        self.assertNotEqual(server.web_mark(), first)
