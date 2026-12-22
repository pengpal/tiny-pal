"""tiny-pal: P.A.L., a small assistant that watches your Claude Code sessions.

    python3 server.py
    then open http://pal.localhost:8743/hologram.html  (or http://127.0.0.1:8743)

Chrome sends any *.localhost name to this machine; the floating window's title bar shows that name.
Listens on 127.0.0.1 only: logs hold private text. Data comes from agent_log.py, which only reads.
When T3 Code is installed, it also looks up (read only) which T3 thread runs a session,
so the "go reply" button can open that thread.
"""
import json
import os
import re
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import agent_log
import updater

HOST, PORT = "127.0.0.1", 8743
WEB = Path(__file__).parent / "web"
T3 = Path.home() / ".t3" / "userdata"
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
# T3 thread ids: a plain uuid, or newer ones such as thread:project:<uuid>:<uuid> and thread:subagent:<hex>
THREAD_ID = re.compile(r"^[0-9a-zA-Z:_-]{8,200}$")


# ---------- data for the pages ----------
def status_json():
    """every open job, jobs closed with a close command, and files two jobs edited"""
    now = datetime.now(timezone.utc)
    jobs, closed, clashes = agent_log.collect(now)
    warn = agent_log.CONFIG["context_warn"]
    return {
        "now": now.isoformat(),
        "people": [{
            "key": j["key"],
            "name": j["name"],
            "state": j["state"],              # working · waiting (someone has to reply or allow) · sleeping
            "waiting_for": j["waiting_for"],  # question · approval · null
            "app": j["app"],                  # where it was opened from (cli, t3-code, ...)
            "project": j["project"],
            "task": j["label"],               # latest tool call, "Tool: what"
            "age": round(j["age"]),           # seconds since the last log line
            "subs": j["subs"],                # helpers (subagents) working now
            "stuck": j["stuck"],              # short text when stuck for long, else null
            "context": j["context"],          # percent of the model's full window in use (0 = unknown)
            "tokens": j["tokens"], "window": j["window"],
            "compact_at": j["compact_at"],    # tokens where Claude Code auto-compacts
            "compact_pct": j["compact_pct"],  # percent of the way to auto-compact
            "context_full": j["compact_pct"] >= warn,  # warn against the compact point: that is when context is cut
        } for j in jobs if not j["background"]],
        # sessions a tool started on its own (claude-mem observer, scripts in dontAsk): no orb, no alerts
        "background": [{"key": j["key"], "name": j["name"], "source": j["background"], "state": j["state"]}
                       for j in jobs if j["background"]],
        "closed": closed,
        "conflicts": [{"file": c["file"], "path": c["path"], "ago": round((now - c["last"]).total_seconds()),
                       "keys": c["keys"], "names": c["names"]} for c in clashes],
        "update": updater.public(),  # newer GitHub release, if any (updater.py)
    }


def today_json():
    """today since local midnight"""
    now = datetime.now(timezone.utc)
    t = agent_log.today_summary(now)
    hm = lambda d: d.astimezone().strftime("%H:%M")
    return {
        "active": round(t["active"]), "tools": t["tools"],
        # for the mood of the day: clock time with any job at work, when today's work began and last moved, turns finished in the last hour
        "wall": round(t["wall"]), "first": t["first"] and hm(t["first"]),
        "idle": t["last"] and round((now - t["last"]).total_seconds()), "done_hour": t["done_hour"],
        "places": [{**p, "active": round(p["active"])} for p in t["places"]],
        "background": [{**b, "active": round(b["active"])} for b in t["background"]],  # not in active/tools above
        "sessions": [{"key": r["key"], "name": r["title"] or r["key"][:8], "place": r["place"],
                      "active": round(r["active"]), "tools": r["tools"], "from": hm(r["first"]), "to": hm(r["last"]),
                      "spans": [[hm(a), hm(b)] for a, b in r["spans"]]}  # stretches of work, gaps over 5 min split them
                     for r in t["sessions"]],
    }


API = {"/api/status": status_json, "/api/today": today_json}


# ---------- T3 Code (optional) ----------
def open_link(link):
    """Hand a t3code:// link to the OS so the app that registered it opens."""
    try:
        if sys.platform == "darwin":
            subprocess.run(["open", link], check=False)
        elif sys.platform == "win32":
            os.startfile(link)
        else:
            subprocess.run(["xdg-open", link], check=False)
    except OSError:
        pass


def thread_link(session_id):
    """t3code:// link for the T3 thread that runs this Claude session, or None."""
    if not UUID.match(session_id or ""):
        return None
    try:
        env = (T3 / "environment-id").read_text().strip()
        db = sqlite3.connect(f"file:{T3 / 'statev2.sqlite'}?mode=ro", uri=True, timeout=2)
        row = db.execute(
            "select thread_id from orchestration_v2_projection_provider_threads"
            " where json_extract(payload_json, '$.nativeThreadRef.nativeId') = ?"
            " order by updated_at desc limit 1", (session_id,)).fetchone()
        db.close()
    except (OSError, sqlite3.Error):
        return None
    if not row or not UUID.match(env) or not THREAD_ID.match(row[0] or ""):
        return None
    return f"t3code://threads/{env}/{quote(row[0], safe='')}"


def pending_requests():
    """{claude session id: "approval" | "question"} for T3 threads waiting on a person right now.
    T3 keeps open requests in its own database: kind user_input is a question
    (AskUserQuestion); any other kind asks the person to approve something."""
    try:
        db = sqlite3.connect(f"file:{T3 / 'statev2.sqlite'}?mode=ro", uri=True, timeout=2)
        rows = db.execute(
            "select json_extract(t.payload_json, '$.nativeThreadRef.nativeId'), r.kind"
            " from orchestration_v2_projection_runtime_requests r"
            " join orchestration_v2_projection_provider_threads t on t.thread_id = r.thread_id"
            " where r.status = 'pending'").fetchall()
        db.close()
    except (OSError, sqlite3.Error):
        return {}
    out = {}
    for sid, kind in rows:
        if UUID.match(sid or "") and out.get(sid) != "approval":  # approval wins if a thread has both
            out[sid] = "question" if kind == "user_input" else "approval"
    return out


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=str(WEB), **kw)

    def end_headers(self):
        # pages change often: never let the browser keep an old copy
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path in API:
            return self.send_json(API[path]())
        if path == "/pending":
            return self.send_json(pending_requests())
        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/hologram.html")
            return self.end_headers()
        return super().do_GET()

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/notify":
            return self.notify()
        if url.path == "/update":
            return self.update()
        if url.path != "/open":
            return self.send_error(404)
        # open the T3 thread of a session: POST /open?key=<session id>
        key = parse_qs(url.query).get("key", [""])[0]
        link = thread_link(key)
        if link:
            open_link(link)
        self.send_json({"opened": bool(link), "resume": f"claude --resume {key}" if UUID.match(key) else ""})

    def notify(self):
        # Mac notification when the browser cannot show one: POST /notify {"title", "body"}
        # the custom header makes other sites' pages fail the CORS preflight, so only our page can call it
        if self.headers.get("X-Companion") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 4096)) or b"{}")
        except ValueError:
            return self.send_error(400)
        title, body = str(data.get("title", ""))[:80], str(data.get("body", ""))[:200]
        if sys.platform == "darwin":
            script = ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run"]
            subprocess.run(["osascript", *script, title, body], check=False)
        self.send_json({"ok": True})

    def update(self):
        # install the newer release and restart: POST /update {"tag"}; same header guard as /notify
        if self.headers.get("X-Companion") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 1024)) or b"{}")
        except ValueError:
            return self.send_error(400)
        info = updater.public()
        tag = str(data.get("tag", ""))
        if not info["available"] or tag != info["latest"]:
            return self.send_json({"ok": False, "error": "ไม่มีรุ่นใหม่ให้อัปเดต"})
        err = updater.apply(tag)
        self.send_json({"ok": not err, "error": err})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    if not agent_log.PROJECTS.is_dir():
        sys.exit(f"no Claude Code logs at {agent_log.PROJECTS}: is Claude Code installed?")
    tag = updater.current_tag()
    print(f"tiny-pal{' ' + tag if tag else ''}: http://pal.localhost:{PORT}/hologram.html  (or http://{HOST}:{PORT})")
    updater.start(agent_log.CONFIG.get("update"))
    try:
        ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
