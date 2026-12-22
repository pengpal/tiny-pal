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
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from datetime import datetime, timedelta, timezone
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
# the Claude desktop app keeps one small file per Claude Code session it started (Electron userData)
if sys.platform == "darwin":
    DESKTOP = Path.home() / "Library" / "Application Support" / "Claude"
elif sys.platform == "win32":
    DESKTOP = Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming") / "Claude"
else:
    DESKTOP = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "Claude"
DESKTOP_ID = re.compile(r"^local_[A-Za-z0-9-]{1,64}$")  # the form the app's claude:// handler accepts


# ---------- data for the pages ----------
def status_json():
    """every open job, jobs closed with a close command, and files two jobs edited"""
    now = datetime.now(timezone.utc)
    jobs, closed, clashes = agent_log.collect(now)
    warn = agent_log.CONFIG["context_warn"]
    return {
        "now": now.isoformat(),
        "pal": pal_json(),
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
            "model": j["model"],              # model of the latest reply, e.g. claude-sonnet-...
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
        "carried": t["carried"],  # that first work went on from yesterday past midnight
        "idle": t["last"] and round((now - t["last"]).total_seconds()), "done_hour": t["done_hour"],
        "tokens": t["tokens"],  # per model: fresh input, cache read/written, output, messages
        "places": [{**p, "active": round(p["active"])} for p in t["places"]],
        "background": [{**b, "active": round(b["active"])} for b in t["background"]],  # not in active/tools above
        "sessions": [{"key": r["key"], "name": r["title"] or r["key"][:8], "place": r["place"],
                      "active": round(r["active"]), "tools": r["tools"], "from": hm(r["first"]), "to": hm(r["last"]), "carried": r["carried"],
                      "spans": [[hm(a), hm(b)] for a, b in r["spans"]]}  # stretches of work, gaps over 5 min split them
                     for r in t["sessions"]],
    }


def ask_json():
    """open questions sent to Claude today, and the daily limit"""
    try:
        c = json.loads(ASK_COUNT.read_text())
    except (OSError, ValueError, NameError):
        c = {}
    used = c.get("count", 0) if c.get("day") == datetime.now().strftime("%Y-%m-%d") else 0
    return {"used": used, "limit": agent_log.CONFIG["ask_per_day"], "gap": agent_log.CONFIG["ask_gap_sec"],
            "claude": bool(claude_bin())}


# ---------- diary: one short entry per day, written by the page from these numbers ----------
DIARY = Path(__file__).parent / "diary.json"  # finished days, kept so the diary outlives old logs (not in git)
DIARY_DAYS = 30
DIARY_VERSION = 2  # kept days written by an older version are read again
DIARY_BUDGET_SEC = 6  # a past day takes about a second to read; the page asks again for the rest
diary_lock = threading.Lock()


def diary_json(want=DIARY_DAYS):
    """today live, then past days newest first; past days are read once and kept in diary.json"""
    with diary_lock:
        try:
            kept = json.loads(DIARY.read_text())
        except (OSError, ValueError):
            kept = {}
        now = datetime.now(timezone.utc)
        midnight = now.astimezone().replace(hour=0, minute=0, second=0, microsecond=0)
        oldest = agent_log.oldest_log()
        days, more, added, t0 = [agent_log.diary_day(midnight, now)], False, False, time.monotonic()
        for k in range(1, min(want, DIARY_DAYS)):
            start = midnight - timedelta(days=k)
            key = start.date().isoformat()
            if kept.get(key, {}).get("v") != DIARY_VERSION:
                if not oldest or start.timestamp() + 86400 < oldest:
                    break  # before the first log on this machine
                if time.monotonic() - t0 > DIARY_BUDGET_SEC:
                    more = True
                    break
                kept[key], added = {**agent_log.diary_day(start, now), "v": DIARY_VERSION}, True
            days.append(kept[key])
        if added:
            DIARY.write_text(json.dumps(kept, ensure_ascii=False))
        return {"days": days, "more": more}


# ---------- the character this machine was given, its name, and whether it has introduced itself ----------
# kept here, not in the browser: every browser and address (pal.localhost, 127.0.0.1) shows the same one
PAL = Path(__file__).parent / "pal.json"  # not in git
PAL_ID = re.compile(r"^[a-z]{1,20}$")
pal_lock = threading.Lock()


def pal_json():
    try:
        kept = json.loads(PAL.read_text(encoding="utf-8"))
        return kept if isinstance(kept, dict) else {}
    except (OSError, ValueError):
        return {}


def pal_save(data):
    """keep what the page sent; with "first", only fill in what is missing, so two pages
    opened at the same time end up with the same character"""
    new = {}
    if PAL_ID.match(str(data.get("character", ""))):
        new["character"] = data["character"]
    if "name" in data:
        new["name"] = pal_name(data["name"])
    if data.get("met") is True:
        new["met"] = True
    with pal_lock:
        kept = pal_json()
        merged = {**new, **kept} if data.get("first") else {**kept, **new}
        if merged != kept:
            tmp = PAL.with_suffix(".tmp")
            tmp.write_text(json.dumps(merged, ensure_ascii=False), encoding="utf-8")
            tmp.replace(PAL)
        return merged


API = {"/api/status": status_json, "/api/today": today_json, "/api/ask": ask_json, "/api/diary": diary_json}


# ---------- open questions, answered by the local Claude Code (off unless the page turns it on) ----------
ASK_PROMPT = Path(__file__).parent / "ask_prompt.md"
# a server started by launchd has a short PATH: look in the usual install places too
CLAUDE_BINS = ["~/.local/bin/claude", "~/.claude/local/claude", "/opt/homebrew/bin/claude", "/usr/local/bin/claude"]


ASK_COUNT = Path(__file__).parent / "ask_count.json"  # questions sent today, kept across restarts (not in git)
ask_lock = threading.Lock()
ask_last = 0.0


def ask_allowed():
    """count one open question against today's limit; None when allowed, else why not"""
    global ask_last
    today = datetime.now().strftime("%Y-%m-%d")
    with ask_lock:
        if time.monotonic() - ask_last < agent_log.CONFIG["ask_gap_sec"]:
            return {"error": "too_fast", "gap": agent_log.CONFIG["ask_gap_sec"]}
        try:
            c = json.loads(ASK_COUNT.read_text())
        except (OSError, ValueError):
            c = {}
        n = c.get("count", 0) if c.get("day") == today else 0
        limit = agent_log.CONFIG["ask_per_day"]
        if n >= limit:
            return {"error": "limit", "limit": limit}
        ask_last = time.monotonic()
        try:
            ASK_COUNT.write_text(json.dumps({"day": today, "count": n + 1}))
        except OSError:
            pass
    return None


def claude_bin():
    found = shutil.which("claude")
    if found:
        return found
    for b in CLAUDE_BINS:
        b = Path(b).expanduser()
        if b.is_file() and os.access(b, os.X_OK):
            return str(b)
    return None


def ask_data(mood):
    """a short snapshot for the model: state, latest tool, minutes and counts; never chat text"""
    st, td = status_json(), today_json()
    jobs = []
    for p in st["people"]:
        j = {"name": p["name"], "state": {"sleeping": "idle"}.get(p["state"], p["state"])}
        if p["state"] == "waiting":
            j["waiting_for"] = p["waiting_for"] or "question"
        if p["task"]:
            j["doing"] = p["task"]
        j["for_min"] = round(p["age"] / 60)
        if p["stuck"]:
            j["stuck"] = p["stuck"]
        if p["compact_pct"]:
            j["context_pct"] = p["compact_pct"]
        if p["context_full"]:
            j["near_full"] = True
        if p["subs"]:
            j["helpers"] = p["subs"]
        jobs.append(j)
    data = {
        "now": datetime.now().strftime("%H:%M"),
        "jobs": jobs,
        "conflicts": [{"file": c["file"], "jobs": c["names"], "min_ago": round(c["ago"] / 60)} for c in st["conflicts"]],
        "today": {"clock_hours": round(td["wall"] / 3600, 1), "tool_calls": td["tools"],
                  "turns_done_last_hour": td["done_hour"], "first_work": td["first"], "first_work_carried_from_yesterday": td.get("carried", False),
                  "projects": [{"name": p["place"], "hours": round(p["active"] / 3600, 1)} for p in td["places"][:8]]},
    }
    if mood:
        data["mood"] = mood
    return data


ASK_MODELS = ("haiku", "sonnet", "opus")
ASK_EFFORTS = ("low", "medium", "high")


def pal_name(name):
    """the name the person gave the character in the page, kept short and plain for the prompt"""
    n = re.sub(r"[<>{}\[\]\n\r\t]", "", str(name or "")).strip()[:16]
    return n


def ask_prompt(name):
    """the system prompt; a name the person gave goes after P.A.L., which always stays"""
    text = ASK_PROMPT.read_text(encoding="utf-8")
    return text.replace("You are P.A.L.,", f"You are P.A.L. {name} (P.A.L. named {name}),", 1) if name else text


def ask_claude(question, mood, model=None, effort=None, name=None):
    """{"answer": text} · {"error": why}; model and effort come from the page, checked against short lists"""
    model = model if model in ASK_MODELS else agent_log.CONFIG["ask_model"]
    effort = effort if effort in ASK_EFFORTS else "low"
    exe = claude_bin()
    if not exe:
        return {"error": "no_claude"}
    stop = ask_allowed()
    if stop:
        return stop
    msg = f"<data>\n{json.dumps(ask_data(mood), ensure_ascii=False)}\n</data>\n<question>{question}</question>"
    cmd = [exe, "-p", msg, "--model", model, "--output-format", "json",
           "--system-prompt", ask_prompt(pal_name(name)),
           "--tools", "", "--effort", effort, "--strict-mcp-config", "--setting-sources", "",
           "--no-session-persistence"]  # no log file, so the answer never shows up as a job
    try:
        # run from the temp folder: no project's CLAUDE.md gets read
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=60, cwd=tempfile.gettempdir())
        d = json.loads(r.stdout)
    except subprocess.TimeoutExpired:
        return {"error": "timeout"}
    except (OSError, ValueError):
        return {"error": "failed"}
    text = str(d.get("result") or "").strip()
    if d.get("is_error") or not text:
        return {"error": "login" if "login" in text.lower() or "auth" in text.lower() else "failed"}
    return {"answer": text[:400]}


# ---------- T3 Code (optional) ----------
def open_link(link):
    """Hand a t3code:// or claude:// link to the OS so the app that registered it opens."""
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


# ---------- Claude desktop app (optional) ----------
def desktop_link(session_id):
    """claude:// link that opens this Claude Code session in the Claude desktop app, or None.
    The app's files map its own session id (local_...) to the Claude Code session id (cliSessionId).
    These links are what the app's own menus use; they are not documented, so a session the app ran
    but that cannot be matched falls back to the app's list of sessions waiting for a person."""
    if not UUID.match(session_id or ""):
        return None
    for f in (DESKTOP / "claude-code-sessions").glob("*/*/local_*.json"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get("cliSessionId") == session_id and DESKTOP_ID.match(d.get("sessionId") or ""):
            return f"claude://code/continue?session={d['sessionId']}"
    if (agent_log.live_sessions() or {}).get(session_id, {}).get("app") == "claude-desktop":
        return "claude://code/needs-input"
    return None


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
        if path == "/api/diary":  # ?days=2 for today and yesterday only
            n = parse_qs(urlparse(self.path).query).get("days", [""])[0]
            return self.send_json(diary_json(int(n) if n.isdigit() else DIARY_DAYS))
        if path in API:
            return self.send_json(API[path]())
        if path == "/pal.js":  # loaded before bodies.js, so the first drawing already has the right character
            body = f"window.tinyPalSaved = {json.dumps(pal_json())};".encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.end_headers()
            return self.wfile.write(body)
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
        if url.path == "/ask":
            return self.ask()
        if url.path == "/update":
            return self.update()
        if url.path == "/pal":
            return self.pal()
        if url.path != "/open":
            return self.send_error(404)
        # open a session where it runs: POST /open?key=<session id>
        # T3 thread first, then the Claude desktop app; otherwise the page copies a resume command
        key = parse_qs(url.query).get("key", [""])[0]
        link, app = thread_link(key), "t3"
        if not link:
            link, app = desktop_link(key), "desktop"
        if link:
            open_link(link)
        self.send_json({"opened": bool(link), "app": app if link else "",
                        "resume": f"claude --resume {key}" if UUID.match(key) else ""})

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

    def pal(self):
        # keep the character, its name or "met": POST /pal; same header guard as /notify
        if self.headers.get("X-Companion") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 1024)) or b"{}")
        except ValueError:
            return self.send_error(400)
        if not isinstance(data, dict):
            return self.send_error(400)
        self.send_json(pal_save(data))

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

    def ask(self):
        # POST /ask {"q", "model", "effort", "mood": {"name", "why"}}: same CORS guard as /notify
        if self.headers.get("X-Companion") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 4096)) or b"{}")
        except ValueError:
            return self.send_error(400)
        q = str(data.get("q", "")).strip()[:300]
        if not q:
            return self.send_error(400)
        m = data.get("mood") if isinstance(data.get("mood"), dict) else None
        mood = m and {"name": str(m.get("name", ""))[:20], "why": str(m.get("why", ""))[:200]}
        self.send_json(ask_claude(q, mood, data.get("model"), data.get("effort"), data.get("name")))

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
