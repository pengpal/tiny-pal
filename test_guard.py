"""python3 test_guard.py: the server answers only its own names, and actions only its own page"""
import http.client, json, threading
from http.server import ThreadingHTTPServer
import server

server.API = {"/api/status": lambda: {"name": "\ud83d"}, "/api/today": lambda: 1 / 0}
server.traceback.print_exc = lambda: None
httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()


def ask(method, path, host="127.0.0.1", body=None, **headers):
    c = http.client.HTTPConnection("127.0.0.1", httpd.server_port, timeout=5)
    c.request(method, path, body, {"Host": host, **headers})
    r = c.getresponse()
    return r.status, r.read()


ours = {"X-Companion": "1"}
for host in ("127.0.0.1:8743", "localhost:8743", "pal.localhost:8743", "PAL.localhost"):
    assert ask("GET", "/api/status", host)[0] == 200, host
for host in ("evil.com", "evil.com:8743", "127.0.0.1.evil.com", "pal.localhost.evil.com", "localhost@evil.com"):
    for method, path in (("GET", "/api/status"), ("GET", "/pal.js"), ("GET", "/full.html"), ("HEAD", "/full.html"), ("POST", "/open?key=x")):
        assert ask(method, path, host, **ours)[0] == 403, (host, method, path)
for path in ("/open?key=x", "/notify", "/pal", "/update"):
    assert ask("POST", path, body="{}")[0] == 403, path
for path in ("/notify", "/pal", "/update"):
    assert ask("POST", path, body="[1]", **ours)[0] == 400, path
assert ask("GET", "/api/today")[0] == 500, "logs that cannot be read are not a missing server"

key = "12345678-1234-1234-1234-123456789abc"
server.thread_link = server.desktop_link = server.vscode_link = lambda k: None
server.session_meta = lambda k: ("cli", "/w/shop")
server.agent_log.live_sessions = lambda: {key: {}}
got = json.loads(ask("POST", f"/open?key={key}", **ours)[1])
assert got["running"] is True and got["folder"] == "shop" and got["from"] == "cli", got
server.agent_log.live_sessions = lambda: {}
assert json.loads(ask("POST", f"/open?key={key}", **ours)[1])["running"] is False
print("ok")
