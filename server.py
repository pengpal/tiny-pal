"""tiny-pal: P.A.L., a small assistant that watches your Claude Code sessions.

    python3 server.py
    then open http://pal.localhost:8743  (or http://127.0.0.1:8743)

Chrome sends any *.localhost name to this machine; the floating window's title bar shows that name.
Listens on 127.0.0.1 only: logs hold private text. Data comes from agent_log.py, which only reads.
When T3 Code is installed, it also looks up (read only) which T3 thread runs a session,
so the "go reply" button can open that thread.
"""
import hashlib
import io
import json
import os
import re
import shlex
import sqlite3
import subprocess
import sys
import threading
import time
import traceback
from datetime import date, datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import agent_log
import days
import presence
import updater

HOST, PORT = "127.0.0.1", 8743
# a page on another site can point its own name at 127.0.0.1 (DNS rebinding) and would then read the answers here,
# but the browser still sends that name as Host: answer only when it is one of ours
HOSTS = {"127.0.0.1", "localhost", "pal.localhost"}
WEB = Path(__file__).parent / "web"
T3 = Path.home() / ".t3" / "userdata"
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
# T3 thread ids: a plain uuid, or newer ones such as thread:project:<uuid>:<uuid> and thread:subagent:<hex>
THREAD_ID = re.compile(r"^[0-9a-zA-Z:_-]{8,200}$")
DESKTOP = agent_log.DESKTOP
DESKTOP_ID = re.compile(r"^local_[A-Za-z0-9-]{1,64}$")  # the form the app's claude:// handler accepts


# ---------- data for the pages ----------
def status_json():
    """every open job, jobs closed with a close command, and files two jobs edited"""
    now = datetime.now(timezone.utc)
    pins = {k for k in pal_json().get("pins") or [] if isinstance(k, str)}
    jobs, closed, clashes = agent_log.collect(now, pinned=pins)
    unpin_closed(pins, {j["key"] for j in jobs})
    warn = agent_log.CONFIG["context_warn"]
    return {
        "now": now.isoformat(),
        "pal": pal_json(),
        "web": WEB_MARK,
        "people": [{
            "key": j["key"],
            "name": j["name"],
            "state": j["state"],              # working · waiting (someone has to reply or allow) · sleeping
            "waiting_for": j["waiting_for"],  # question · approval · null
            "in_background": j["in_background"],  # turn ended, waiting for a background command to finish
            "app": j["app"],                  # where it was opened from (cli, t3-code, ...)
            "project": j["project"],
            "task": j["label"],               # latest tool call, "Tool: what"
            "age": round(j["age"]),           # seconds since the last log line
            "subs": j["subs"],                # helpers (subagents) working now
            "stuck": j["stuck"],              # {"tool", "sec"} when stuck for long, else null
            "failed": j["failed"],            # which error cut the turn off (agent_log.FAILURES), else ""
            "interrupted": j["interrupted"],  # a person stopped the turn: resting, but not finished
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
        "config_problems": agent_log.CONFIG_PROBLEMS,  # settings in config.json that could not be used
        "away": presence.summary(),  # what the jobs did while nobody was at the machine, just after someone is back
        "start": START,  # how this server comes back when it stops
        "update": update_now(),  # newer GitHub release, if any (updater.py)
    }


def today_json():
    """today since local midnight"""
    now = datetime.now(timezone.utc)
    t = agent_log.today_summary(now)
    hm = lambda d: d.astimezone().strftime("%H:%M")
    return {
        "active": round(t["active"]), "tools": t["tools"], "typed": t["typed"],
        # for the mood of the day: clock time with any job at work, when today's work began and last moved, turns finished in the last hour
        "wall": round(t["wall"]), "first": t["first"] and hm(t["first"]),
        # work since the last long rest, across midnight: for the tired face and the break reminder
        "since_rest": round(t["since_rest"]["active"]), "rest_start": t["since_rest"]["start"] and t["since_rest"]["start"].isoformat(),
        # a person writing to the AI without a short break, for the hourly reminder
        "sit": round(t["sitting"]["sec"]), "sit_start": t["sitting"]["start"] and t["sitting"]["start"].isoformat(),
        "carried": t["carried"],  # that first work went on from yesterday past midnight
        "idle": t["last"] and round((now - t["last"]).total_seconds()), "done_hour": t["done_hour"],
        "tokens": t["tokens"],  # per model: fresh input, cache read/written, output, messages
        "places": [{**p, "active": round(p["active"])} for p in t["places"]],
        "background": [{**b, "active": round(b["active"])} for b in t["background"]],  # not in active/tools above
        "not_counted": [{**p, "active": round(p["active"])} for p in t["not_counted"]],  # nor are the projects a person left out
        "sessions": [{"key": r["key"], "name": r["title"] or r["key"][:8], "place": r["place"],
                      "active": round(r["active"]), "tools": r["tools"], "from": hm(r["first"]), "to": hm(r["last"]), "carried": r["carried"],
                      "spans": [[hm(a), hm(b)] for a, b in r["spans"]]}  # stretches of work, gaps over 5 min split them
                     for r in t["sessions"]],
    }


def past_day(text):
    """a day before today from "2026-12-24", or None"""
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", text or "", re.ASCII):
        return None
    try:
        day = date.fromisoformat(text)
    except ValueError:
        return None
    return day if date(2000, 1, 1) <= day < date.today() else None


# ---------- a project without a row, or left out of the count: the page sends the name of its row ----------
MARKS = {"hide": ("hidden_dirs", True), "show": ("hidden_dirs", False),
         "skip": ("not_counted_dirs", True), "count": ("not_counted_dirs", False)}


def mark_place(place, do, day=None):
    """the row's folders are looked up here, in the day the person was looking at. False when there is no such row,
    or config.json could not be written"""
    key, on = MARKS[do]
    rows = days.jobs_of(day) if day else agent_log.today_summary(datetime.now(timezone.utc))["rows"]
    folders = {r["folder"] for r in rows if r["place"] == place and r["folder"] and not r["background"]}
    return bool(folders) and agent_log.mark(key, folders, on)


def start_again():
    """for the page to say when the server is gone: macOS starts it again by itself, or the command a person runs. The command
    names the folder, and with it often the person: only in answers another site cannot read, never in /pal.js"""
    me = str(Path(__file__).resolve())
    return {"auto": os.environ.get("TINY_PAL_LAUNCHD") == "1",
            "command": f'python "{me}"' if os.name == "nt" else f"python3 {shlex.quote(me)}"}


START = start_again()


def progress_json():
    """how far a wait is, answered at once: today's logs being read for the first time, and an update being installed"""
    return {"reading": agent_log.reading, "step": updater.state["step"]}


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


# ---------- how to update: kept in config.json only, the page and the file change the same value ----------
_config_seen = None


def update_mode():
    """follow config.json when it was edited by hand; the other settings there still wait for a restart"""
    global _config_seen
    try:
        st = agent_log.CONFIG_FILE.stat()
        seen = (st.st_mtime_ns, st.st_size)  # the size too: two quick edits can carry the same time on Windows
    except OSError:
        seen = 0
    if seen == _config_seen:
        return
    _config_seen = seen
    cfg, problems = agent_log.load_config(agent_log.CONFIG_FILE)
    agent_log.CONFIG_PROBLEMS = [p for p in agent_log.CONFIG_PROBLEMS if p.get("key") != "update"] + [p for p in problems if p.get("key") == "update"]
    updater.set_mode(cfg["update"])


def update_now():
    update_mode()
    return updater.public()


# ---------- which page files this server started with ----------
# a page left open over an update sees another value and loads again, so no old page keeps running (web/tiny-pal.js)
def web_mark():
    """short fingerprint of web/, taken once at start: editing a file does not reload pages until the server restarts"""
    h = hashlib.sha256()
    for f in sorted(p for p in WEB.rglob("*") if p.is_file() and not p.name.startswith(".")):
        h.update(f.relative_to(WEB).as_posix().encode() + b"\0" + f.read_bytes() + b"\0")
    return h.hexdigest()[:12]


WEB_MARK = web_mark()


def for_old_page(status):
    """a page from before the mark does not say "web". It may not hear that the sound was turned off elsewhere, so it gets
    no jobs to speak about, and a language it does not have, which makes it load again (bodies.js, sync) and be up to date"""
    return {**status, "people": [], "closed": [], "conflicts": [], "away": None, "pal": {**status.get("pal", {}), "lang": "reload"}}


# ---------- the character this machine was given, its name, the settings, the pins, and whether it has introduced itself ----------
# kept here, not in the browser: every browser and address (pal.localhost, 127.0.0.1) shows the same
PAL = Path(__file__).parent / "pal.json"  # not in git
PAL_ID = re.compile(r"^[a-z]{1,20}$")
pal_lock = threading.Lock()


def pal_json():
    try:
        kept = json.loads(PAL.read_text(encoding="utf-8"))
        return kept if isinstance(kept, dict) else {}
    except (OSError, ValueError):
        return {}


def pal_name(name):
    """the name the person gave the character in the page, kept short and plain"""
    n = re.sub(r"[<>{}\[\]\n\r\t]", "", str(name or "")).strip()[:16]
    return n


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
    if data.get("lang") in ("th", "en"):  # picked in the settings; until then the page follows the browser
        new["lang"] = data["lang"]
    if data.get("soundMode") in ("all", "alerts", "off"):  # the speaker button: off in one browser is off in all of them
        new["soundMode"] = data["soundMode"]
        new["sound"] = data["soundMode"] != "off"  # for tabs still running a version from before 0.1.7
    elif isinstance(data.get("sound"), bool):  # from such a tab: it only knows on and off
        new["sound"] = data["sound"]
        new["soundMode"] = "all" if data["sound"] else "off"
    if type(data.get("breakEvery")) is int and data["breakEvery"] in (0, 30, 60, 90, 120):  # minutes of writing before a break is suggested, 0 is off
        new["breakEvery"] = data["breakEvery"]
    if isinstance(data.get("stopAt"), str) and re.fullmatch(r"(8h|([01][0-9]|2[0-3]):00)?", data["stopAt"]):  # when to stop for the day: after 8 hours of AI work, at a time, or empty for off
        new["stopAt"] = data["stopAt"]
    if type(data.get("volume")) in (int, float) and 0 <= data["volume"] <= 1:
        new["volume"] = data["volume"]
    for key in ("popups", "autoFloat", "timelineAll", "calm"):  # pop-ups, floating on the first click, every project in the timeline, panels put away
        if isinstance(data.get(key), bool):
            new[key] = data[key]
    if type(data.get("timelineRange")) is int and data["timelineRange"] in (2, 6, 12, 24):  # hours shown
        new["timelineRange"] = data["timelineRange"]
    pins = data.get("pins")  # {job: true or false}: only what changed, so two pages never undo each other's pins
    pins = {k: v for k, v in pins.items() if len(k) <= 80 and isinstance(v, bool)} if isinstance(pins, dict) else None
    with pal_lock:
        kept = pal_json()
        merged = {**new, **kept} if data.get("first") else {**kept, **new}
        if pins is not None:
            was = kept["pins"] if isinstance(kept.get("pins"), list) else []
            merged["pins"] = ([k for k in was if pins.get(k, True)] + [k for k, on in pins.items() if on and k not in was])[-50:]  # closed jobs drop off the old end
        if merged != kept:
            tmp = PAL.with_suffix(".tmp")
            tmp.write_text(json.dumps(merged, ensure_ascii=False), encoding="utf-8")
            tmp.replace(PAL)
        return merged


def unpin_closed(pins, listed):
    """a pin goes when a person closes the job: with a close command, or by archiving it in its app. A job that is
    only gone from the list keeps its pin, because an app may have stopped it by itself"""
    away = pins - listed
    if not away:
        return
    gone = away & (agent_log.ended_sessions(away) | agent_log.archived_sessions())
    if gone:
        pal_save({"pins": {k: False for k in gone}})


# ---------- one pop-up for one event, however many pages are open ----------
# Every open page sees the same event within seconds and asks here before it shows a pop-up.
TOLD_SEC, LOOKING_SEC = 90, 10  # a page in the background may look only once a minute
_told, _looking = {}, {}  # event -> (page that showed it, when) · page -> when a person was last looking at it
_told_lock = threading.Lock()


def looking(page):
    with _told_lock:
        _looking[page] = time.monotonic()


def may_tell(event, page):
    """no while a person is looking at another page, or when another page has just told this; the same page asking again
    means it happened again"""
    now = time.monotonic()
    with _told_lock:
        for old in [p for p, t in _looking.items() if now - t >= LOOKING_SEC]:
            del _looking[old]
        for old in [e for e, (_, t) in _told.items() if now - t >= TOLD_SEC]:
            del _told[old]
        if any(p != page for p in _looking) or _told.get(event, (page,))[0] != page:
            return False
        _told[event] = (page, now)
        return True


# the diary, the morning brief and the evening note come back in a later release: off, its page and data do not exist
DIARY_ON = False
API = {"/api/status": status_json, "/api/today": today_json, "/api/progress": progress_json}
PAGES = {"/": "index.html", "/guide": "guide.html", "/characters": "characters.html", **({"/diary": "diary.html"} if DIARY_ON else {})}
# file names, and addresses from before the first release that may still be bookmarked
MOVED = {**{f"/{name}": path for path, name in PAGES.items()}, "/full.html": "/", "/hologram.html": "/"}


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


def session_meta(session_id):
    """(app, folder) of a session as Claude Code writes them: the app ("t3-code", "claude-desktop", "cli", ...)
    from the running session's file or the first lines of its log, the folder from the log. "" when unknown."""
    app = ((agent_log.live_sessions() or {}).get(session_id) or {}).get("app") or ""
    cwd = ""
    for f in agent_log.PROJECTS.glob(f"*/{session_id}.jsonl"):
        try:
            with f.open(encoding="utf-8") as fh:
                for _, d in zip(range(50), agent_log.log_lines(fh)):
                    app = app or d.get("entrypoint") or ""
                    cwd = cwd or d.get("cwd") or ""
                    if app and cwd:
                        break
        except (OSError, ValueError):
            pass
    return app, cwd


def started_in(session_id):
    return session_meta(session_id)[0] if UUID.match(session_id or "") else ""


# ---------- VS Code extension (optional) ----------
IDE_DIR = Path.home() / ".claude" / "ide"  # <port>.lock per editor window running the Claude Code extension, written by the extension


def vscode_link(session_id):
    """vscode:// link (documented by Claude Code) that resumes this session in a VS Code tab, or None.
    The link opens in whichever VS Code window has focus and starts an empty chat if the session is not
    from that window's folder, so it is used only for a session the extension ran, while exactly one
    VS Code window is open and that window has the session's folder."""
    if not UUID.match(session_id or ""):
        return None
    app, cwd = session_meta(session_id)
    if "vscode" not in app or not cwd:
        return None
    windows = []
    for f in IDE_DIR.glob("*.lock"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get("ideName") == "Visual Studio Code" and agent_log.pid_alive(d.get("pid")):
            windows.append([str(Path(w).resolve()) for w in d.get("workspaceFolders") or [] if isinstance(w, str)])
    here = str(Path(cwd).resolve())
    if len(windows) != 1 or not any(here == w or here.startswith(w + os.sep) for w in windows[0]):
        return None
    return f"vscode://anthropic.claude-code/open?session={session_id}"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=str(WEB), **kw)

    def parse_request(self):  # runs before every method
        if not super().parse_request():
            return False
        # read what was sent before any answer, also a refusal: closing with part of it unread cuts the connection,
        # and the answer can be lost on the way (seen on Windows). Our page never sends more than this
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length < 0:
            self.send_error(400)
            return False
        self.sent = self.rfile.read(min(length, 4096))
        if (self.headers.get("Host") or HOST).rsplit(":", 1)[0].lower() not in HOSTS:
            self.send_error(403)
            return False
        # a page on another site may load a script or a picture from here, and /pal.js says which character and settings are
        # in use. Browsers name such a request; following a link here is fine
        if self.headers.get("Sec-Fetch-Site") in ("cross-site", "same-site") and self.headers.get("Sec-Fetch-Mode") != "navigate":
            self.send_error(403)
            return False
        return True

    def end_headers(self):
        # pages change often: never let the browser keep an old copy
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8", "replace")  # a title cut in the middle of an emoji
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/diary" and DIARY_ON:  # ?days=2 for today and yesterday only
            n = parse_qs(urlparse(self.path).query).get("days", [""])[0]
            return self.send_json(diary_json(int(n) if n.isdigit() else DIARY_DAYS))
        if path == "/api/day":  # ?date=2026-12-24
            day = past_day(parse_qs(urlparse(self.path).query).get("date", [""])[0])
            if not day:
                return self.send_error(400)
            try:
                return self.send_json(days.view(day, date.today()))
            except Exception:  # the page says it could not be read, and asks again
                traceback.print_exc()
                return self.send_error(500)
        if path == "/api/days":  # the last 30 days, for the bars and for what is usual
            try:
                return self.send_json(days.lately(datetime.now()))
            except Exception:
                traceback.print_exc()
                return self.send_error(500)
        if path in API:
            try:
                data = API[path]()
            except Exception:  # the page then says the data could not be read, not that the server is gone
                traceback.print_exc()
                return self.send_error(500)
            if path == "/api/status" and "web" not in parse_qs(urlparse(self.path).query, keep_blank_values=True):
                data = for_old_page(data)
            if path == "/api/status" and (page := parse_qs(urlparse(self.path).query).get("looking", [""])[0]):
                looking(page[:40])
            return self.send_json(data)
        if path == "/pal.js":  # loaded before bodies.js, so the first drawing already has the right character
            body = f"window.tinyPalSaved = {json.dumps(pal_json())}; window.tinyPalDiaryOn = {json.dumps(DIARY_ON)}; window.tinyPalUpdate = {json.dumps(update_now()['mode'])}; window.tinyPalWeb = {json.dumps(WEB_MARK)};".encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.end_headers()
            return self.wfile.write(body)
        return super().do_GET()

    def send_head(self):  # GET and HEAD of everything that is not data
        path = urlparse(self.path).path
        to = MOVED.get(path) or (path.rstrip("/") if path.rstrip("/") in PAGES else None)
        if to and to != path:
            self.send_response(301)
            self.send_header("Location", to)
            self.end_headers()
            return None
        if path in PAGES:
            self.path = f"/{PAGES[path]}"
        elif path.endswith(".html") or not Path(self.translate_path(path)).is_file():
            body = (WEB / "404.html").read_bytes()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return io.BytesIO(body)
        return super().send_head()

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/notify":
            return self.notify()
        if url.path == "/update":
            return self.update()
        if url.path == "/pal":
            return self.pal()
        if url.path == "/mark":
            return self.mark()
        if url.path != "/open":
            return self.send_error(404)
        if self.headers.get("X-Tiny-Pal") != "1":  # same guard as /notify
            return self.send_error(403)
        # open a session where it runs: POST /open?key=<session id>
        # T3 thread first, then the Claude desktop app, then VS Code; otherwise the page says where it is.
        # "running": a Claude process has it open, so the page sends the person there. Resuming it a second time would
        # have two processes write one log and lose messages (Claude Code docs, sessions)
        key = parse_qs(url.query).get("key", [""])[0]
        link, app = thread_link(key), "t3"
        if not link:
            link, app = desktop_link(key), "desktop"
        if not link:
            link, app = vscode_link(key), "vscode"
        if link:
            open_link(link)
        self.send_json({"opened": bool(link), "app": app if link else "", "from": started_in(key),
                        "running": UUID.match(key) is not None and key in (agent_log.live_sessions() or {}),
                        "folder": Path(session_meta(key)[1]).name if UUID.match(key) else "",
                        "resume": f"claude --resume {key}" if UUID.match(key) else ""})

    def notify(self):
        # a page wants to show a pop-up: POST /notify {"title", "body", "event", "page", "self"}. The answer's "show" says
        # whether it may. "self": the browser can show it; when it cannot, the Mac does it here
        # the custom header makes other sites' pages fail the CORS preflight, so only our page can call it
        if self.headers.get("X-Tiny-Pal") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.sent or b"{}")
        except ValueError:
            return self.send_error(400)
        if not isinstance(data, dict):
            return self.send_error(400)
        title, body = str(data.get("title", ""))[:80], str(data.get("body", ""))[:200]
        if data.get("event") and not may_tell(str(data["event"])[:120], str(data.get("page", ""))[:40]):
            return self.send_json({"ok": True, "show": False})
        if data.get("self") is True:
            return self.send_json({"ok": True, "show": True})
        if sys.platform == "darwin":
            script = ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run"]
            subprocess.run(["osascript", *script, title, body], check=False)
        self.send_json({"ok": True, "show": False})

    def pal(self):
        # keep the character, its name, a setting or a pin: POST /pal; same header guard as /notify
        if self.headers.get("X-Tiny-Pal") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.sent or b"{}")
        except ValueError:
            return self.send_error(400)
        if not isinstance(data, dict):
            return self.send_error(400)
        self.send_json(pal_save(data))

    def mark(self):
        # hide a project's row, or leave it out of the count: POST /mark {"place", "do", "date"}; same header guard as /notify
        if self.headers.get("X-Tiny-Pal") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.sent or b"{}")
        except ValueError:
            return self.send_error(400)
        if not isinstance(data, dict) or not isinstance(data.get("do"), str) or data["do"] not in MARKS or not isinstance(data.get("place"), str):
            return self.send_error(400)
        day = past_day(str(data["date"])) if data.get("date") else None
        if data.get("date") and not day:
            return self.send_error(400)
        self.send_json({"ok": mark_place(data["place"], data["do"], day)})

    def update(self):
        # install the newer release and restart: POST /update {"tag"}, or change how to update: {"mode"}; same header guard as /notify
        if self.headers.get("X-Tiny-Pal") != "1":
            return self.send_error(403)
        try:
            data = json.loads(self.sent[:1024] or b"{}")
        except ValueError:
            return self.send_error(400)
        if not isinstance(data, dict):
            return self.send_error(400)
        if "mode" in data:
            if data["mode"] not in ("manual", "auto", "off"):
                return self.send_error(400)
            ok = agent_log.save_setting("update", data["mode"])
            return self.send_json({"ok": ok, "mode": update_now()["mode"]})
        info = updater.public()
        tag = str(data.get("tag", ""))
        if not info["available"] or tag != info["latest"]:
            return self.send_json({"ok": False, "error": {"why": "none"}})
        err = updater.apply(tag)
        self.send_json({"ok": not err, "error": err})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    if not agent_log.PROJECTS.is_dir():
        sys.exit(f"no Claude Code logs at {agent_log.PROJECTS}: is Claude Code installed?")
    tag = updater.current_tag()
    print(f"tiny-pal{' ' + tag if tag else ''}: http://pal.localhost:{PORT}  (or http://{HOST}:{PORT})")
    for p in agent_log.CONFIG_PROBLEMS:
        print(agent_log.problem_text(p), file=sys.stderr)
    presence.start()
    updater.start(agent_log.CONFIG.get("update"), update_mode)
    try:
        httpd = ThreadingHTTPServer((HOST, PORT), Handler)

        def read_logs():  # today's now, so a page opened after a restart waits less; then the days not kept yet
            try:
                today_json()
            finally:
                days.start()
        threading.Thread(target=read_logs, daemon=True).start()
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
