"""The server answers only its own names, and actions only its own page, and each page has one address"""
import http.client
import json
import socket
import threading
import time
from http.server import ThreadingHTTPServer

import server
from tests import Case

OURS = {"X-Tiny-Pal": "1"}


class Server(Case):
    def setUp(self):
        super().setUp()
        server.API = {"/api/status": lambda: {"name": "\ud83d"}, "/api/today": lambda: 1 / 0}
        printed = server.traceback.print_exc
        server.traceback.print_exc = lambda: None
        self.addCleanup(setattr, server.traceback, "print_exc", printed)
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.port = httpd.server_port

    def ask(self, method, path, host="127.0.0.1", body=None, **headers):
        status, _, data = self.reply(method, path, host, body, **headers)
        return status, data

    def reply(self, method, path, host="127.0.0.1", body=None, **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        self.addCleanup(c.close)
        c.request(method, path, body, {"Host": host, **headers})
        r = c.getresponse()
        return r.status, r.headers, r.read()

    def test_only_its_own_names(self):
        for host in ("127.0.0.1:8743", "localhost:8743", "pal.localhost:8743", "PAL.localhost"):
            assert self.ask("GET", "/api/status", host)[0] == 200, host
        for host in ("evil.com", "evil.com:8743", "127.0.0.1.evil.com", "pal.localhost.evil.com", "localhost@evil.com"):
            for method, path in (("GET", "/api/status"), ("GET", "/pal.js"), ("GET", "/"), ("HEAD", "/"), ("POST", "/open?key=x")):
                assert self.ask(method, path, host, **OURS)[0] == 403, (host, method, path)

    def test_other_sites_cannot_load_from_here(self):
        """/pal.js is a script, which any page may load from another site: it would tell the character's name and the settings"""
        for site in ("cross-site", "same-site"):  # same-site: another port of localhost
            for path in ("/pal.js", "/api/status", "/tiny-pal.js"):
                assert self.ask("GET", path, **{"Sec-Fetch-Site": site, "Sec-Fetch-Mode": "no-cors"})[0] == 403, (site, path)
            assert self.ask("GET", "/", **{"Sec-Fetch-Site": site, "Sec-Fetch-Mode": "navigate"})[0] == 200, "a link to the page works"
        assert self.ask("GET", "/pal.js", **{"Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "no-cors"})[0] == 200
        assert self.ask("GET", "/pal.js")[0] == 200, "browsers that do not say"

    def test_marks_and_past_days(self):
        ask = json.dumps({"place": "app", "do": "hide"})
        assert self.ask("POST", "/mark", body=ask)[0] == 403
        assert self.ask("POST", "/mark", body=ask, **OURS) == (200, b'{"ok": false}'), "no such row"
        for bad in ("[]", "{", '{"place": "app", "do": "x"}', '{"do": "hide"}', '{"place": "app", "do": ["hide"]}', '{"place": "app", "do": "hide", "date": "x"}'):
            assert self.ask("POST", "/mark", body=bad, **OURS)[0] == 400, bad
        assert self.ask("GET", "/api/day?date=2020-01-01")[0] == 200
        for bad in ("/api/day", "/api/day?date=../x", "/api/day?date=2999-01-01"):
            assert self.ask("GET", bad)[0] == 400, bad

    def test_the_folder_is_not_in_a_script(self):
        folder = str(server.Path(server.__file__).resolve().parent)
        assert folder in server.START["command"].replace("'", "")
        assert folder.encode() not in self.ask("GET", "/pal.js")[1]

    def test_actions_need_the_header(self):
        for path in ("/open?key=x", "/notify", "/pal", "/update"):
            assert self.ask("POST", path, body="{}")[0] == 403, path
        for path in ("/notify", "/pal", "/update"):
            assert self.ask("POST", path, body="[1]", **OURS)[0] == 400, path

    def test_refusals_arrive(self):
        """a refused request still gets its answer: closing with part of it unread makes the system cut the connection"""
        for path, host, ours, status in (("/update", "127.0.0.1", "", b"403"), ("/nope", "127.0.0.1", "", b"404"), ("/pal", "evil.com", "X-Tiny-Pal: 1\r\n", b"403"),
                                         ("/pal", "127.0.0.1", "X-Tiny-Pal: 1\r\n", b"400")):
            with socket.create_connection(("127.0.0.1", self.port), timeout=5) as c:
                c.sendall(f"POST {path} HTTP/1.1\r\nHost: {host}\r\n{ours}Content-Length: 2000\r\n\r\n".encode() + b"x" * 2000)
                time.sleep(.2)  # a slow reader: the server has answered and closed by now
                got = b""
                while part := c.recv(4096):  # to the end: a cut connection raises here
                    got += part
                assert got.split()[1] == status, (path, host)
        for length in ("-1", "many"):  # must not wait for a body that never comes
            assert self.ask("POST", "/pal", **OURS, **{"Content-Length": length})[0] == 400, length

    def test_unreadable_logs_are_an_error(self):
        assert self.ask("GET", "/api/today")[0] == 500, "logs that cannot be read are not a missing server"

    def test_pages(self):
        for path in ("/", "/guide", "/characters", "/?demo"):
            status, headers, data = self.reply("GET", path)
            assert status == 200 and headers["Content-Type"].startswith("text/html") and b"<title" in data, path
            assert self.ask("HEAD", path) == (200, b""), path
        moved = {"/index.html": "/", "/full.html": "/", "/hologram.html": "/", "/guide.html": "/guide",
                 "/characters.html": "/characters", "/guide/": "/guide"}
        for old, new in moved.items():
            status, headers, _ = self.reply("GET", old)
            assert (status, headers["Location"]) == (301, new), old

    def test_never_sends_a_reader_elsewhere(self):
        for path in ("//evil.com/guide/", "//evil.com/full.html"):  # older Pythons read evil.com as the host here
            assert self.reply("GET", path)[1]["Location"] in (None, "/", "/guide"), path

    def test_wrong_address(self):
        for path in ("/nope", "/nope.js", "/404.html", "/../server.py", "/%2e%2e/server.py"):
            status, headers, data = self.reply("GET", path)
            assert status == 404 and "ไม่พบหน้านี้".encode() in data, path
            assert self.ask("HEAD", path) == (404, b""), path

    def test_diary_is_closed(self):
        for path in ("/diary", "/diary.html", "/api/diary", "/api/diary?days=2"):
            assert self.ask("GET", path)[0] == 404, path

    def test_open(self):
        key = "12345678-1234-1234-1234-123456789abc"
        server.thread_link = server.desktop_link = server.vscode_link = lambda k: None
        server.session_meta = lambda k: ("cli", "/w/shop")
        server.agent_log.live_sessions = lambda: {key: {}}
        got = json.loads(self.ask("POST", f"/open?key={key}", **OURS)[1])
        assert got["running"] is True and got["folder"] == "shop" and got["from"] == "cli", got
        server.agent_log.live_sessions = lambda: {}
        assert json.loads(self.ask("POST", f"/open?key={key}", **OURS)[1])["running"] is False
