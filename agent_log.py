"""tiny-pal: read Claude Code's logs and tell what every open session is doing.

Read only. It looks at ~/.claude/projects/ (the logs), ~/.claude/sessions/ (which sessions are
running) and, when T3 Code or the Claude desktop app is installed, which of their sessions are still
open. It never writes, moves or deletes
anything there.

    python3 agent_log.py        print the open sessions once
"""

import difflib
import json
import os
import re
import sqlite3
import sys
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECTS = Path.home() / ".claude" / "projects"
LIVE_DIR = Path.home() / ".claude" / "sessions"  # <pid>.json for every running session, written by Claude Code
CLAUDE_SETTINGS = Path.home() / ".claude" / "settings.json"
T3_DB = Path.home() / ".t3" / "userdata" / "statev2.sqlite"  # T3 Code's own database, if T3 is installed
# the Claude desktop app keeps one small file per Claude Code session it started (Electron userData)
if sys.platform == "darwin":
    DESKTOP = Path.home() / "Library" / "Application Support" / "Claude"
elif sys.platform == "win32":
    DESKTOP = Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming") / "Claude"
else:
    DESKTOP = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "Claude"
CONFIG_FILE = Path(__file__).with_name("config.json")

WORKING_SEC = 2 * 60  # a log line within 2 minutes = working
LEAVE_SEC = 2 * 60 * 60  # quiet for over 2 hours = gone for the day (still listed until midnight)
WAIT_LONG_SEC = 30 * 60  # waiting for a reply over 30 minutes = stuck (most replies come within 15)
TOOL_STUCK_SEC = 10 * 60  # a tool call with no result for over 10 minutes = stuck
LONG_TOOLS = {"Agent", "Task", "Workflow"}  # tools that wait on helpers and may take long
SKIP_DIRS = ("t3code-claude-title-",)  # throwaway sessions T3 Code starts to name a thread
GAP_SEC = 5 * 60  # today summary: gaps up to 5 minutes count as continuous work
REST_SEC = 2 * 3600  # no job at work for 2 hours counts as a long rest: the break counter starts over
SHORT_REST_SEC = 10 * 60  # nothing typed for 10 minutes counts as a short break (common advice: 5 to 10 minutes every hour)
BACKGROUND_SEC = 30 * 60  # a background command may run this long when the call sets no timeout (Claude Code default)
CONFLICT_SEC = 30 * 60  # two open jobs editing the same file within 30 minutes
EDIT_TOOLS = {"Edit", "MultiEdit", "Write", "NotebookEdit"}

# the last line of a turn ends with a question (English, Thai and Chinese). Thai questions often close with a polite
# word (ครับ, คะ) and no question mark, or go on with another choice (ไหม หรือ...).
# อะไร and ยังไง end plain statements as often as questions, so they count only with ดี after them
_POLITE = r"(?:\s*(?:นะ|น้า|ครับ|ค่ะ|คะ|คับ|จ้ะ|จ๊ะ|จ้า))*"
_ASKS = r"(?:(?<!ผ้า)(?<!เส้น)ไหม|มั้ย|มั๊ย|(?:หรือ|รึ)(?:เปล่า|ยัง))"
QUESTION = re.compile(rf"(?:[?？](?:\s*[(（][^()（）]*[)）])?|{_ASKS}{_POLITE}(?:\s+หรือ.*)?"
                      rf"|(?:ไหน(?:ดี|ก่อน|บ้าง)*|(?:อะไร|ยังไง|เท่าไร|เมื่อไร)ดี){_POLITE}|[吗呢])\W*$")

DEFAULT_CONFIG = {
    "workspace": "",                    # folder that holds your projects: its first-level folders name the projects
                                        # empty = name a project after the folder the session runs in
    "close_commands": [],               # your own commands or skills that close a job: it leaves the list until you type again
    "context_windows": {},               # start of a model name -> its context size, only for models the built-in sizes get wrong
    "context_warn": 80,                 # percent of context used that counts as nearly full
    "background_dirs": ["~/.claude-mem"],  # sessions run from inside these folders are tools' own work, not yours
    "hidden_dirs": [],                  # projects without a row in the timeline, still counted (the page writes this)
    "not_counted_dirs": [],             # projects left out of the time, the alerts and the lights (the page writes this)
    "update": "manual",                 # new GitHub release: manual = show a button · auto = install and restart · off = never check
}


def _names(v):
    return isinstance(v, list) and all(isinstance(x, str) and x.strip() for x in v)


def _sizes(v):
    return isinstance(v, dict) and all(type(n) is int and n > 0 for n in v.values())


# setting -> (is the value usable, what a usable one looks like)
CONFIG_RULES = {
    "workspace": (lambda v: isinstance(v, str), '"~/Projects"'),
    "close_commands": (_names, '["wrap-up"]'),
    "context_windows": (_sizes, '{"claude-haiku-4": 150000}'),
    "context_warn": (lambda v: type(v) in (int, float) and 0 < v <= 100, "80"),
    "background_dirs": (_names, '["~/.claude-mem"]'),
    "hidden_dirs": (_names, '["~/Projects/app"]'),
    "not_counted_dirs": (_names, '["~/Projects/app"]'),
    "update": (lambda v: v in ("manual", "auto", "off"), '"manual", "auto", "off"'),
}


def load_config(path=CONFIG_FILE):
    """config.json next to this file (not in git) -> (settings, problems). A setting that cannot be used keeps its
    default and is listed in problems, so one typo never stops the server. "update" falls back to "off" instead:
    the person may have meant to turn it off, so GitHub is not contacted until the file is right."""
    cfg = dict(DEFAULT_CONFIG)
    try:
        user = json.loads(path.read_text(encoding="utf-8-sig"))  # Notepad may put a BOM first
        if not isinstance(user, dict):
            raise ValueError("not a {...} object")
    except FileNotFoundError:
        return cfg, []
    except (OSError, ValueError) as e:
        return {**cfg, "update": "off"}, [{"kind": "unreadable", "line": getattr(e, "lineno", None), "why": str(e)}]
    problems = []
    for key, value in user.items():
        if key.startswith("_"):
            continue
        if key not in CONFIG_RULES:
            near = difflib.get_close_matches(key, CONFIG_RULES, 1)
            problems.append({"kind": "unknown", "key": key, "near": near[0] if near else None})
            continue
        usable, example = CONFIG_RULES[key]
        if usable(value):
            cfg[key] = value
        else:
            problems.append({"kind": "wrong", "key": key, "example": example})
            if key == "update":
                cfg[key] = "off"
    return cfg, problems


def problem_text(p):
    """one line for the server log; the page words it in its own language (index.html)"""
    if p["kind"] == "unreadable":
        return f"config.json cannot be read, using the defaults without update checks: {p['why']}"
    if p["kind"] == "unknown":
        return f"config.json: no setting named \"{p['key']}\"" + (f", did you mean \"{p['near']}\"?" if p["near"] else "")
    return f"config.json: \"{p['key']}\" cannot be used as written, use for example {p['example']}"


CONFIG, CONFIG_PROBLEMS = load_config()


_config_lock = threading.Lock()


def save_setting(key, value):
    """write one setting into config.json and leave the rest as it is. False when the file cannot be read or written:
    then it is not touched, so nothing the person wrote in it is lost."""
    with _config_lock:
        path = CONFIG_FILE.resolve()
        try:
            kept = json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else {}
            if not isinstance(kept, dict):
                return False
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps({**kept, key: value}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            tmp.replace(path)
        except (OSError, ValueError):
            return False
        return True


WORKSPACE = Path(CONFIG["workspace"]).expanduser() if CONFIG["workspace"] else None
CLOSE_COMMANDS = tuple(str(c).lstrip("/") for c in CONFIG["close_commands"] if str(c).strip("/ "))
BACKGROUND_DIRS = [Path(d).expanduser() for d in CONFIG.get("background_dirs") or []]
# the system's temporary folders, where scripts make a new folder for each run (mktemp).
# fixed names, not $TMPDIR: that can be set to any folder, even one that holds real projects
TEMP_DIRS = ([Path(os.environ[k], *sub) for k, sub in (("TEMP", ()), ("LOCALAPPDATA", ("Temp",))) if os.environ.get(k)]
             if os.name == "nt" else
             [Path(d) for d in ("/tmp", "/private/tmp", "/var/tmp", "/private/var/tmp", "/var/folders", "/private/var/folders")])
CLOSE_TAGS = tuple(f"<command-name>/{c}</command-name>" for c in CLOSE_COMMANDS)

# why Claude stopped before the work was done: the "error" Claude Code writes on the message it shows instead of a reply
# (the page has words for these; any other error is "other")
FAILURES = ("rate_limit", "billing_error", "authentication_failed", "server_error")
INTERRUPTED = "[Request interrupted by user"  # the line Claude Code logs when a person stops a turn

CORE_TOOLS = ("Bash", "Read", "Edit", "Write", "WebSearch", "WebFetch", "Skill",
              "Artifact", "NotebookEdit", "Agent", "Workflow")


def tool_name(raw):
    """tool names may carry a prefix such as mcp__server__x_Bash: keep the main name"""
    for core in CORE_TOOLS:
        if raw == core or raw.endswith("_" + core):
            return core
    return raw.split("__")[-1]


def touched_path(inp):
    for key in ("file_path", "path", "notebook_path"):
        if isinstance(inp.get(key), str):
            return inp[key]
    return ""


def label(name, inp):
    """short "Tool: what" line for the latest tool call"""
    if name == "Bash" and inp.get("description"):
        return f"Bash: {inp['description']}"
    path = touched_path(inp)
    if path:
        return f"{name}: {Path(path).name}"
    for key in ("query", "url", "skill", "description"):
        if isinstance(inp.get(key), str):
            return f"{name}: {inp[key][:60]}"
    return name


def parse_ts(s):
    try:
        ts = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None
    return ts if ts.tzinfo else ts.replace(tzinfo=timezone.utc)


def background_of(cwd, entrypoint, mode):
    """who started a session nobody typed into, or "" for your own sessions.
    1. cwd inside a background_dirs folder: named after that folder (~/.claude-mem -> claude-mem)
    2. started by a script (entrypoint sdk-*) in dontAsk mode: nobody is there to approve a tool call
    3. opened inside a temporary folder of the system, at any depth, unless your workspace is in there too
    The log does not say who typed: a script in one of your own folders, in another mode, still counts as yours"""
    p = Path(cwd) if cwd else None
    for d in BACKGROUND_DIRS:
        if p and (p == d or d in p.parents):
            return d.name.lstrip(".")
    if (entrypoint or "").startswith("sdk") and mode == "dontAsk":
        return "headless"
    if p and any(p == d or d in p.parents for d in TEMP_DIRS) and not (WORKSPACE and (p == WORKSPACE or WORKSPACE in p.parents)):
        return "temp"
    return ""


def folder_of(cwd):
    """the folder that gives a session its project name (project_of): marks on a project are kept by folder"""
    p = Path(cwd)
    if WORKSPACE and WORKSPACE in p.parents:
        return WORKSPACE / p.relative_to(WORKSPACE).parts[0]
    if "worktrees" in p.parts:
        i = p.parts.index("worktrees")
        if i + 1 < len(p.parts):
            return Path(*p.parts[:i + 2])
    return p


def same_project(a, b):
    """one folder, or a project and its worktrees elsewhere: they share one row"""
    return a == b or (a.name == b.name and "worktrees" in a.parts + b.parts)


def marked(key, folder):
    """is this project folder in hidden_dirs or not_counted_dirs?"""
    return bool(folder) and any(same_project(Path(d).expanduser(), Path(folder)) for d in CONFIG.get(key) or [])


def mark(key, folders, on):
    """put these project folders in hidden_dirs or not_counted_dirs, or take them out; used at once, no restart.
    False when config.json could not be written: then nothing changes"""
    kept = [d for d in CONFIG.get(key) or [] if not any(same_project(Path(d).expanduser(), Path(f)) for f in folders)]
    dirs = kept + sorted(set(folders)) if on else kept
    if not save_setting(key, dirs):
        return False
    CONFIG[key] = dirs
    return True


def project_of(cwd):
    """project name of a session: first folder under workspace when set, else the folder name.
    Worktrees (…/worktrees/<project>/<id>) are named after the project."""
    if not cwd:
        return ""
    p = Path(cwd)
    if WORKSPACE:
        try:
            rel = p.relative_to(WORKSPACE)
            return rel.parts[0] if rel.parts else WORKSPACE.name
        except ValueError:
            pass
    if "worktrees" in p.parts:
        i = p.parts.index("worktrees")
        if i + 1 < len(p.parts):
            return p.parts[i + 1]
    return p.name


# ---------- one log file ----------
def _int(d, key):
    v = d.get(key) if isinstance(d, dict) else None
    return v if isinstance(v, int) else 0


def log_lines(fh):
    """the log's lines as dicts, in the shapes the readers expect. Claude Code's log format is internal and can change
    with any version, so a line or field of another shape is left out instead of stopping the whole page"""
    for line in fh:
        try:
            d = json.loads(line)
        except (ValueError, RecursionError):
            continue
        if not isinstance(d, dict):
            continue
        for k in ("cwd", "entrypoint", "permissionMode", "customTitle", "aiTitle", "agentName", "timestamp"):
            if k in d and not isinstance(d[k], str):
                del d[k]
        msg = d.get("message")
        if isinstance(msg, dict):
            for k in ("id", "model", "stop_reason"):
                if k in msg and not isinstance(msg[k], str):
                    msg[k] = None
            if isinstance(msg.get("usage"), dict):
                msg["usage"] = {k: v for k, v in msg["usage"].items() if isinstance(v, (int, float))}
            if isinstance(msg.get("content"), list):
                msg["content"] = [b for b in msg["content"] if isinstance(b, dict)]
                for b in msg["content"]:
                    for k in ("text", "name", "id", "tool_use_id"):
                        if k in b and not isinstance(b[k], str):
                            b[k] = ""
                    if "input" in b and not isinstance(b["input"], dict):
                        b["input"] = {}
        yield d


_cache = {}


def read_session(path):
    """latest state of one session log (cached until the file changes)"""
    try:
        st = path.stat()
    except OSError:
        return _read_session(path)
    stamp = (st.st_mtime, st.st_size)
    hit = _cache.get(path)
    if hit and hit[0] == stamp:
        return hit[1]
    info = _read_session(path)
    _cache[path] = (stamp, info)
    return info


def user_text(msg):
    """text the person typed (not a tool result), or None"""
    content = msg.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        texts = [b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text"]
        return "\n".join(texts) if texts else None
    return None


NOT_TYPED = ("<task-notification", "<local-command", "<cross-session-message")


def by_person(d, msg, asks):
    """did a person do this: wrote a message, or answered a question the AI asked (ids in asks)?"""
    if d.get("type") != "user" or d.get("isMeta") or d.get("isSidechain") or d.get("isCompactSummary") or not isinstance(msg, dict):
        return False
    origin = d.get("origin")
    if d.get("promptSource") == "system" or (isinstance(origin, dict) and origin.get("kind") not in (None, "human")):
        return False
    if isinstance(msg.get("content"), list) and any(isinstance(b, dict) and b.get("tool_use_id") in asks for b in msg["content"]):
        return True
    text = user_text(msg)
    return text is not None and not text.lstrip().startswith(NOT_TYPED)


def typed_message(d, msg):
    """a message a person wrote: not an answer picked from a list, nor the line logged when they stop a turn"""
    return by_person(d, msg, ()) and not user_text(msg).lstrip().startswith((INTERRUPTED, "<bash-stdout"))


def blocks_of(msg, kind=None):
    """the blocks of a message, all or of one kind; [] when its content is plain text"""
    content = msg.get("content") if isinstance(msg, dict) else None
    if not isinstance(content, list):
        return []
    return [b for b in content if isinstance(b, dict) and (kind is None or b.get("type") == kind)]


def note_titles(titles, d):
    for key in ("customTitle", "aiTitle", "agentName"):
        if d.get(key):
            titles[key] = d[key]


def title_of(titles):
    """the name a person gave comes first"""
    return titles.get("customTitle") or titles.get("aiTitle") or titles.get("agentName") or ""


# ---------- commands left running in the background ----------
def note_background(runs, limits, d):
    """keep `runs` (tool call id -> (task id, start, seconds it may run)) up to date with one log line.
    A result with backgroundTaskId starts one; a task notification with a status, or a stop call, ends it."""
    msg = d.get("message") if isinstance(d.get("message"), dict) else {}
    blocks = [b for b in msg.get("content") or [] if isinstance(b, dict)] if isinstance(msg.get("content"), list) else []
    if d.get("type") == "assistant":
        for b in blocks:
            inp = b.get("input")
            if b.get("type") != "tool_use" or not isinstance(inp, dict):
                continue
            if inp.get("run_in_background") is True and isinstance(inp.get("timeout"), (int, float)):
                limits[b.get("id")] = inp["timeout"] / 1000
            if b.get("name") in ("TaskStop", "KillShell"):
                gone = inp.get("task_id") or inp.get("shell_id")
                for k in [k for k, r in runs.items() if r[0] == gone]:
                    del runs[k]
        return
    result, ts = d.get("toolUseResult"), parse_ts(d.get("timestamp"))
    if isinstance(result, dict) and result.get("backgroundTaskId") and ts:
        for b in blocks:
            if b.get("type") == "tool_result":
                k = b.get("tool_use_id")
                runs[k] = (result["backgroundTaskId"], ts, limits.get(k, BACKGROUND_SEC))
    # the notice is queued the moment the command ends, then handed to Claude as a user line
    text = d.get("content") if d.get("type") == "queue-operation" else user_text(msg) if d.get("type") == "user" else None
    if isinstance(text, str) and text.lstrip().startswith("<task-notification") and "<status>" in text:
        for k in re.findall(r"<tool-use-id>([^<]+)</tool-use-id>", text):
            runs.pop(k, None)


def background_running(info, now, started):
    """is a command of this Claude process still running in the background? Claude carries on when it ends.
    `started`: when the process began (epoch seconds); commands from before that ended with the old process.
    A server left on cannot be told from a command being waited for, so each counts only for its time limit."""
    return any(ts.timestamp() >= started and (now - ts).total_seconds() < limit
               for _, ts, limit in info["background_runs"].values())


def _read_session(path):
    info = {"last": None, "cwd": "", "home": "",  # cwd: where it is now, home: the folder it was opened in (names the project)
            "title": "", "label": "", "path": "", "ended": False,
            "failed": "",  # the turn was cut off by an error (which one, see FAILURES), until someone types or Claude goes on
            "interrupted": False,  # a person stopped the turn
            "finished": None,  # when Claude ended its turn, until the next one begins
            "asking": False, "pending": None, "background_runs": {},
            "edits": {},  # files edited: full path -> last edit time
            "tokens": 0, "model": "", "entrypoint": "", "mode": ""}  # context in use = input tokens of the latest turn
    pending = {}  # tool calls with no result yet: id -> (name, time)
    limits = {}  # background commands that set their own timeout: tool call id -> seconds
    titles = {}
    try:
        fh = open(path, encoding="utf-8", errors="replace")
    except OSError:
        return info
    with fh:
        for d in log_lines(fh):
            ts = parse_ts(d.get("timestamp"))
            note_titles(titles, d)
            note_session(info, d, ts)
            note_background(info["background_runs"], limits, d)
            msg = d.get("message")
            if not isinstance(msg, dict):
                continue
            if d.get("type") == "user":
                note_reply(info, d, msg)
                for b in blocks_of(msg, "tool_result"):
                    pending.pop(b.get("tool_use_id"), None)
            elif d.get("type") == "assistant":
                note_tokens(info, msg)
                note_turn(info, d, msg, ts)
                note_tools(info, pending, msg, ts)
    info["title"] = title_of(titles)
    if pending:
        info["pending"] = min(pending.values(), key=lambda v: v[1])  # the one waiting longest
    return info


# each of these keeps `info` (see _read_session) up to date with one log line
def note_session(info, d, ts):
    """when and where the session is, how it was started, and a conversation that was compacted"""
    if ts:
        info["last"] = ts
    if d.get("cwd"):
        info["cwd"] = d["cwd"]
        info["home"] = info["home"] or d["cwd"]
    info["entrypoint"] = info["entrypoint"] or d.get("entrypoint") or ""
    info["mode"] = info["mode"] or d.get("permissionMode") or ""
    if d.get("type") == "system" and d.get("subtype") == "compact_boundary":
        info["tokens"] = _int(d.get("compactMetadata"), "postTokens")


def note_reply(info, d, msg):
    """a user line: the person wrote, or a tool gave its result"""
    if d.get("isMeta"):
        return
    text = user_text(msg)
    if text is not None and not text.lstrip().startswith(("<local-command", "<task-notification")):
        # a close command ends the job until the person types again in the same thread
        info["ended"] = any(t in text for t in CLOSE_TAGS)
        info["asking"], info["finished"] = False, None  # the person replied
        info["failed"], info["interrupted"] = "", text.lstrip().startswith(INTERRUPTED)
    elif blocks_of(msg, "tool_result"):
        info["asking"] = False  # a choice was picked, or a tool finished


def note_tokens(info, msg):
    u = msg.get("usage")
    if isinstance(u, dict) and msg.get("model") != "<synthetic>":
        info["tokens"] = sum(u.get(k) or 0 for k in ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"))
        info["model"] = msg.get("model") or info["model"]


def note_turn(info, d, msg, ts):
    """did this line of Claude's end the turn, was it cut off by an error, and does it wait for a reply?"""
    end_turn, error = msg.get("stop_reason") == "end_turn", d.get("isApiErrorMessage")
    info["interrupted"] = False
    info["finished"] = ts if end_turn and not error else None
    info["failed"] = "" if not error else d.get("error") if d.get("error") in FAILURES else "other"
    # waiting for a reply: the turn ends with a question, or a multiple-choice question is open
    # (only true or false is kept, never the text)
    calls = blocks_of(msg, "tool_use")
    if calls:
        info["asking"] = any(tool_name(b.get("name", "")) == "AskUserQuestion" for b in calls)
    elif end_turn:
        text = "\n".join(b.get("text", "") for b in blocks_of(msg, "text")).strip()
        if text:
            info["asking"] = bool(QUESTION.search(text.splitlines()[-1]))


def note_tools(info, pending, msg, ts):
    """the tools Claude called: the latest one, those with no result yet, and the files edited"""
    for block in blocks_of(msg, "tool_use"):
        name = tool_name(block.get("name", ""))
        inp = block.get("input") if isinstance(block.get("input"), dict) else {}
        if block.get("id") and ts:
            pending[block["id"]] = (name, ts)
        if name == "Skill" and str(inp.get("skill", "")).split(":")[-1] in CLOSE_COMMANDS:
            info["ended"] = True
        info["label"] = label(name, inp)
        path = touched_path(inp)
        if path:
            info["path"] = path
            if name in EDIT_TOOLS and ts:
                info["edits"][str(Path(info["cwd"] or "/", path))] = ts  # relative paths are under cwd


# ---------- which sessions are open ----------
def _pid_alive_windows(pid):
    # On Windows os.kill(pid, 0) sends CTRL_C_EVENT instead of checking, so ask the process table instead.
    import ctypes
    from ctypes import wintypes
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
    kernel32.OpenProcess.restype = wintypes.HANDLE
    kernel32.GetExitCodeProcess.argtypes = (wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD))
    kernel32.CloseHandle.argtypes = (wintypes.HANDLE,)
    handle = kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return ctypes.get_last_error() == 5  # access denied: exists, owned by another user
    try:
        code = wintypes.DWORD()
        if not kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
            return False
        return code.value == 259  # STILL_ACTIVE
    finally:
        kernel32.CloseHandle(handle)


def pid_alive(pid):
    try:
        if sys.platform == "win32":
            return _pid_alive_windows(int(pid))
        os.kill(int(pid), 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True  # exists, owned by another user
    except (OSError, ValueError, TypeError):
        return False
    return True


def live_sessions():
    """running sessions from ~/.claude/sessions/<pid>.json -> {sessionId: info}
    None when that folder does not exist (older Claude Code): then only log times are used"""
    if not LIVE_DIR.is_dir():
        return None
    out = {}
    for f in LIVE_DIR.glob("*.json"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(d, dict) or not d.get("sessionId") or not pid_alive(d.get("pid")):
            continue
        out[d["sessionId"]] = {
            "busy": d.get("status") == "busy",
            "idle": d.get("status") == "idle",  # Claude Code writes busy/idle the moment a turn starts or ends
            # an interactive session showing a dialog (a permission prompt and the like) writes "waiting" plus what for
            "dialog": (d.get("waitingFor") or "dialog") if d.get("status") == "waiting" else None,
            "name": d.get("name") or "",
            "app": d.get("entrypoint") or "",
            "started": _int(d, "startedAt") / 1000,
        }
    return out


def t3_open_sessions():
    """Claude session ids of T3 Code threads that are still open (not settled, archived or deleted).
    T3 stops the Claude process of an idle thread; the thread is still open and starts again on the
    next message. Empty when T3 is not installed or its database cannot be read."""
    if not T3_DB.is_file():
        return set()
    try:
        db = sqlite3.connect(f"file:{T3_DB}?mode=ro", uri=True, timeout=2)
        rows = db.execute(
            "select json_extract(p.payload_json, '$.nativeThreadRef.nativeId')"
            " from orchestration_v2_projection_threads t"
            " join orchestration_v2_projection_provider_threads p on p.thread_id = t.thread_id"
            " where t.archived_at is null and t.deleted_at is null"
            " and json_extract(t.payload_json, '$.settledAt') is null").fetchall()
        db.close()
    except sqlite3.Error:
        return set()
    return {r[0] for r in rows if r[0]}


def desktop_open_sessions():
    """Claude session ids of Claude desktop app sessions that are still open (not archived).
    The app stops the Claude process of an idle session when memory runs low, and starts none for
    open sessions after it restarts until one is opened; the session is still open and starts again
    on the next message. Empty when the app is not installed or its files cannot be read."""
    out = set()
    for f in (DESKTOP / "claude-code-sessions").glob("*/*/local_*.json"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get("isArchived") is False and isinstance(d.get("cliSessionId"), str):
            out.add(d["cliSessionId"])
    return out


def ended_sessions(keys):
    """those of `keys` whose log ends with a close command, also when the session is no longer open"""
    return {f.stem for f in PROJECTS.glob("*/*.jsonl") if f.stem in keys and read_session(f)["ended"]}


def archived_sessions():
    """Claude session ids a person put away in their app: archived or deleted in T3 Code, archived in the Claude
    desktop app. One that is open somewhere else, or still running, is left out. A settled T3 thread is not here:
    it may be taken up again"""
    out = set()
    if T3_DB.is_file():
        try:
            db = sqlite3.connect(f"file:{T3_DB}?mode=ro", uri=True, timeout=2)
            rows = db.execute(
                "select json_extract(p.payload_json, '$.nativeThreadRef.nativeId')"
                " from orchestration_v2_projection_threads t"
                " join orchestration_v2_projection_provider_threads p on p.thread_id = t.thread_id"
                " where t.archived_at is not null or t.deleted_at is not null").fetchall()
            db.close()
            out |= {r[0] for r in rows if r[0]}
        except sqlite3.Error:
            pass
    for f in (DESKTOP / "claude-code-sessions").glob("*/*/local_*.json"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get("isArchived") is True and isinstance(d.get("cliSessionId"), str):
            out.add(d["cliSessionId"])
    return out - t3_open_sessions() - desktop_open_sessions() - set(live_sessions() or {})


def ago(sec):
    if sec < 60:
        return f"{int(sec)} s"
    if sec < 3600:
        return f"{int(sec // 60)} min"
    if sec < 48 * 3600:
        return f"{sec / 3600:.1f} h"
    return f"{int(sec // 86400)} d"


def stuck_of(p, now):
    """a job stuck for long: waiting for a reply over 30 minutes, or a tool call with no result over 10 minutes.
    {"tool": its name, or None when it is the reply that takes long, "sec": how long}, or None; the page words it"""
    if p["overnight"]:
        return None
    if p["state"] == "waiting" and p["age"] > WAIT_LONG_SEC:
        return {"tool": None, "sec": round(p["age"])}
    if p["pending"] and not p["subs"]:
        name, ts = p["pending"]
        sec = (now - ts).total_seconds()
        if name not in LONG_TOOLS and name != "AskUserQuestion" and sec > TOOL_STUCK_SEC:
            return {"tool": name, "sec": round(sec)}
    return None


# models with a native 1M window (Claude Code docs, model-config "Default auto-compact thresholds":
# Fable, Sonnet 5 and later, Haiku 5.5, Opus 4.7 and later). Others have 200K. config context_windows overrides both.
# hand-kept list, the Models API max_input_tokens is the real source but needs a network call
NATIVE_1M = re.compile(r"^claude-(fable|mythos)-|^claude-(opus|sonnet)-5|^claude-haiku-5-5|^claude-opus-4-[789]")
OTHER = 200_000    # full window of every other model
AUTO_1M = 400_000  # `auto` window on native 1M models; compaction runs near 367K


def model_window(model):
    """the model's full context window"""
    for prefix, size in (CONFIG.get("context_windows") or {}).items():
        if (model or "").startswith(prefix):
            return size
    return 1_000_000 if NATIVE_1M.search(model or "") else OTHER


def compact_window(model):
    """where Claude Code auto-compacts: modelSettings[model].autoCompactWindow, then top-level
    autoCompactWindow, else `auto`. Capped at the model's window.
    Not visible from here: --autocompact, CLAUDE_CODE_AUTO_COMPACT_WINDOW, and an `auto` window
    Claude Code raises for one conversation (big tool list, resumed past 400K)."""
    full = model_window(model)
    win = None
    try:
        s = json.loads(CLAUDE_SETTINGS.read_text(encoding="utf-8"))
        win = ((s.get("modelSettings") or {}).get(model) or {}).get("autoCompactWindow") or s.get("autoCompactWindow")
    except (OSError, ValueError, AttributeError):
        pass
    if isinstance(win, (int, float)) and win > 0:
        return min(win, full)
    return AUTO_1M if full == 1_000_000 else full  # unset or "auto"


def context_info(info):
    """tokens in use, the model window, and the auto-compact window (all 0 when unknown)"""
    if not info["tokens"]:
        return {"context": 0, "tokens": 0, "window": 0, "compact_at": 0, "compact_pct": 0}
    t, m = info["tokens"], info["model"]
    win, at = model_window(m), compact_window(m)
    return {"context": min(100, round(t * 100 / win)), "tokens": t, "window": win,
            "compact_at": at, "compact_pct": min(100, round(t * 100 / at))}


def open_logs(live, cutoff):
    """the log of every session that may be open -> (file, its process or None, parked).
    Parked: the app stopped the process, the session is still open"""
    app_open = (t3_open_sessions() | desktop_open_sessions()) if live is not None else set()
    for f in PROJECTS.glob("*/*.jsonl"):
        if any(k in f.parent.name for k in SKIP_DIRS):
            continue
        if live is not None:
            me = live.get(f.stem)
            if me or f.stem in app_open:  # known to be open: read it however old, it may still wait for a reply
                yield f, me, not me
            continue  # otherwise the process has ended (or /clear gave it a new id)
        try:
            if f.stat().st_mtime < cutoff:
                continue
        except OSError:
            continue
        yield f, None, False


def waiting_on(info, me):
    """what a person has to do before work goes on: "question", "approval" or None"""
    if info["asking"]:
        return "question"
    if me and me["dialog"]:
        return "question" if me["dialog"] == "input needed" else "approval"
    return None


def state_of(info, me, parked, age, waiting_for, overnight):
    if overnight:
        return "sleeping"
    if waiting_for:
        return "waiting"
    over = info["failed"] or info["interrupted"] or parked or (me and me["idle"])  # the turn is over, however fresh the log is
    return "working" if age <= WORKING_SEC and not over else "sleeping"


def helpers_at_work(f, now, cutoff):
    """helpers (subagents) of this session that are working; they live in <project>/<session>/subagents/*.jsonl"""
    subs = []
    for sf in (f.parent / f.stem / "subagents").glob("*.jsonl"):
        try:
            if sf.stat().st_mtime < cutoff:
                continue
        except OSError:
            continue
        si = read_session(sf)
        if si["last"] and (now - si["last"]).total_seconds() <= WORKING_SEC:
            subs.append(si)
    return subs


def collect(now, since=None, pinned=()):
    """every open session -> (jobs, closed, conflicts)
    `since`: also keep jobs that have rested past midnight, when they did something after it
    `pinned`: keys of jobs that stay however long they rest, while their session is open
    job state: working · waiting (a person has to reply or allow) · sleeping"""
    midnight = now.astimezone().replace(hour=0, minute=0, second=0, microsecond=0)
    midnight = min(midnight, since or midnight)
    cutoff = min(now.timestamp() - LEAVE_SEC, midnight.timestamp())
    jobs, closed = [], []
    live = live_sessions()
    for f, me, parked in open_logs(live, cutoff):
        info = read_session(f)
        if not info["last"]:
            continue
        age = (now - info["last"]).total_seconds()
        if me and me["busy"] and not info["asking"]:
            age = min(age, WORKING_SEC)  # the turn is still running (a long command, say) though the log is quiet
        waiting_for = waiting_on(info, me)
        # an unanswered question waits until someone replies or the session closes, also past midnight.
        # Without the sessions folder there is no telling whether it is open, so the time limit stays
        # a turn cut off by an error is unfinished work, so it is kept the same way
        held = (waiting_for or info["failed"]) and live is not None and not info["ended"]
        overnight = age > LEAVE_SEC and not held
        if overnight and info["last"] < midnight and not (live is not None and f.stem in pinned):
            continue
        state = state_of(info, me, parked, age, waiting_for, overnight)
        name = (me and me["name"]) or info["title"] or f.stem[:8]
        aside = marked("not_counted_dirs", info["home"] and folder_of(info["home"]))  # no light, no alerts, like background work
        if info["ended"] and state != "working":
            if not aside:
                closed.append({"key": f.stem, "name": name})
            continue
        # the turn has ended but a background command has not: Claude wakes up when it does, so the job is not resting
        in_background = bool(state == "sleeping" and me and not overnight and not info["failed"]
                             and background_running(info, now, me.get("started") or 0))
        subs = helpers_at_work(f, now, cutoff)
        if state != "working" and (in_background or subs):  # waiting on its command or helpers: still working
            state, age = "working", min(age, WORKING_SEC)
        project = project_of(info["home"])
        job = {**info, "key": f.stem, "name": name,
               "app": me["app"] if me else "", "age": age, "state": state, "overnight": overnight,
               "waiting_for": waiting_for if state == "waiting" else None,
               "in_background": in_background and not subs,
               "failed": info["failed"] if state == "sleeping" and not overnight else "",
               "project": project, "subs": len(subs),
               "background": background_of(info["home"], info["entrypoint"], info["mode"]) or (project if aside else "")}
        job["stuck"] = stuck_of({**job, "subs": subs}, now)
        job.update(context_info(info), model=info["model"])
        for s in subs:
            job["edits"] = {**job["edits"], **s["edits"]}  # a helper edits files for its job
        jobs.append(job)
    return jobs, closed, conflicts_of(jobs, now)


def conflicts_of(jobs, now):
    """the same file edited by two or more open jobs within CONFLICT_SEC, newest first"""
    by_file = {}
    for j in jobs:
        if j["background"]:
            continue  # no alerts about these
        for path, ts in j["edits"].items():
            if (now - ts).total_seconds() <= CONFLICT_SEC:
                by_file.setdefault(path, []).append((ts, j))
    out = []
    for path, hits in by_file.items():
        if len(hits) < 2:
            continue
        hits.sort(key=lambda h: h[0], reverse=True)
        out.append({"file": Path(path).name, "path": path, "last": hits[0][0],
                    "keys": [j["key"] for _, j in hits], "names": [j["name"] for _, j in hits]})
    out.sort(key=lambda c: c["last"], reverse=True)
    return out


# ---------- today: sessions active since midnight, work time and tool calls ----------
_day_cache = {}


def read_day(path, since, until=None):
    """what one log did from `since` up to `until` (cached until the file changes): title, cwd, and one event per
    user or assistant line as [key, time, tool calls]. The key spots lines a fork or resume copied
    from another log: copies keep the timestamp and message but get a new uuid."""
    try:
        st = path.stat()
    except OSError:
        return None
    if until and until > datetime.now(timezone.utc):
        until = None  # a day that is not over: the diary and today's numbers share one reading
    stamp = (st.st_mtime, st.st_size, since, until)
    hit = None if until else _day_cache.get(path)  # a past day is read once and kept elsewhere: today's reading stays here
    if hit and hit[0] == stamp:
        return hit[1]
    got = {"events": [], "ends": [], "usage": [],
           "before": None,  # the last line before `since`: tells work that ran on past midnight
           "earlier": [],  # lines of the day before `since`: work since the last long rest can begin there
           "person": [],  # when a person wrote or answered, the day before `since` included
           "wrote": [],  # the messages a person wrote that day, as keys
           "waits": [], "edits": []}  # how long each question of the AI waited for its answer, files edited
    memo = {"asked": set(),  # ids of the AI's questions, the day before `since` included
            "open": {},  # that day's questions with no answer yet: id -> when it was asked
            "billed": set(), "ended": set(),  # ids of messages whose tokens, or whose finished work, are counted
            "start": None, "tools": 0}  # the turn in progress: when the person wrote, tools used since
    titles, cwd, entry, mode = {}, "", "", ""
    try:
        fh = open(path, encoding="utf-8", errors="replace")
    except OSError:
        return None
    with fh:
        for d in log_lines(fh):
            note_titles(titles, d)
            cwd = cwd or d.get("cwd") or ""  # the folder it was opened in: a later cd elsewhere does not move the job
            entry = entry or d.get("entrypoint") or ""
            mode = mode or d.get("permissionMode") or ""
            ts = parse_ts(d.get("timestamp"))
            if not ts or d.get("type") not in ("user", "assistant") or (until and ts >= until):
                continue
            if (since - ts).total_seconds() <= 86400:
                note_person(got, memo, d, ts)
            if ts < since:
                got["before"] = ts
                if (since - ts).total_seconds() <= 86400:
                    got["earlier"].append(ts)
                continue
            note_day_line(got, memo, d, ts)
    out = None
    if got["events"]:
        out = {"title": title_of(titles), "cwd": cwd, "background": background_of(cwd, entry, mode), **got,
               "born": getattr(st, "st_birthtime", st.st_mtime), **shape(got["events"])}
    if not until:
        _day_cache[path] = (stamp, out)
    return out


# these add one log line to `got`, what one log did in a day; `memo` is what they remember between lines (see read_day)
def note_person(got, memo, d, ts):
    msg = d.get("message")
    memo["asked"].update(b.get("id") for b in blocks_of(msg) if b.get("name") == "AskUserQuestion")
    if by_person(d, msg, memo["asked"]):
        got["person"].append(ts)


def note_day_line(got, memo, d, ts):
    msg = d.get("message")
    body = msg.get("id") or str(msg.get("content"))[:300] if isinstance(msg, dict) else ""
    key = (d.get("timestamp"), d.get("type"), body)
    used = 0
    if typed_message(d, msg):
        got["wrote"].append(key)
    if d.get("type") == "user" and not d.get("isMeta") and isinstance(msg, dict) and user_text(msg) is not None:
        memo["start"], memo["tools"] = ts, 0  # a person wrote: a new turn begins
    if d.get("type") == "assistant" and isinstance(msg, dict) and isinstance(msg.get("content"), list):
        used = len(blocks_of(msg, "tool_use"))
        memo["tools"] += used
        note_finished(got, memo, msg, key, ts)
        note_usage(got, memo, msg, key)
    note_questions_and_edits(got, memo, msg, key, ts)
    got["events"].append((key, ts, used))


def note_finished(got, memo, msg, key, ts):
    """a finished piece of work: the turn used tools and ran 2 minutes or more (a quick chat reply is not counted).
    One message can be logged on several lines, so count each message id once"""
    if msg.get("stop_reason") != "end_turn" or msg.get("id") in memo["ended"] or not memo["tools"]:
        return
    if memo["start"] and (ts - memo["start"]).total_seconds() >= 120:
        memo["ended"].add(msg.get("id"))
        got["ends"].append((key, ts))


def note_usage(got, memo, msg, key):
    """tokens of each message once (one message can be logged on several lines):
    (key, model, fresh input, input read from or written to the cache, output)"""
    u = msg.get("usage")
    if not isinstance(u, dict) or msg.get("model") in (None, "<synthetic>") or msg.get("id") in memo["billed"]:
        return
    memo["billed"].add(msg.get("id"))
    n = lambda k: u.get(k) or 0
    got["usage"].append((key, msg["model"], n("input_tokens"),
                         n("cache_read_input_tokens") + n("cache_creation_input_tokens"), n("output_tokens")))


def note_questions_and_edits(got, memo, msg, key, ts):
    for b in blocks_of(msg):
        if b.get("type") == "tool_use" and b.get("name") == "AskUserQuestion":
            memo["open"][b.get("id")] = ts
        elif b.get("type") == "tool_use" and b.get("name") in EDIT_TOOLS:
            inp = b.get("input") or {}
            fp = inp.get("file_path") or inp.get("notebook_path")
            if fp:
                got["edits"].append((key, ts, fp))
        elif b.get("type") == "tool_result" and b.get("tool_use_id") in memo["open"]:
            got["waits"].append((key, (ts - memo["open"].pop(b["tool_use_id"])).total_seconds()))


def shape(events):
    """first and last time, active seconds, tool calls and stretches of work for a list of events"""
    times = sorted(t for _, t, _ in events)
    if not times:
        return {"first": None, "last": None, "active": 0, "tools": 0, "spans": []}
    spans = [[times[0], times[0]]]  # stretches of work: a gap over GAP_SEC starts a new one
    for t in times[1:]:
        if (t - spans[-1][1]).total_seconds() <= GAP_SEC:
            spans[-1][1] = t
        else:
            spans.append([t, t])
    active = sum(gap for gap in ((b - a).total_seconds() for a, b in zip(times, times[1:])) if gap <= GAP_SEC)
    return {"first": times[0], "last": times[-1], "active": active, "tools": sum(u for _, _, u in events), "spans": spans}


def clock_time(rows):
    """clock seconds with at least one of these sessions at work: all their lines on one timeline,
    gaps up to GAP_SEC count, so sessions side by side count once"""
    return shape([e for r in rows for e in r["events"]])["active"]


def since_rest(times, now):
    """work since the last long rest (REST_SEC with no job at work), which may begin before midnight:
    {"active": clock seconds, "start": when it began}. Resting that long right now means 0."""
    times = sorted(times)
    if not times or (now - times[-1]).total_seconds() >= REST_SEC:
        return {"active": 0, "start": None}
    i = len(times) - 1
    while i and (times[i] - times[i - 1]).total_seconds() < REST_SEC:
        i -= 1
    return {"active": shape([(None, t, 0) for t in times[i:]])["active"], "start": times[i]}


def sitting(times, now):
    """how long a person has kept writing to the AI without a short break: {"sec", "start"}. This only knows what is
    typed, so reading or watching for SHORT_REST_SEC looks like a break."""
    times = sorted(set(times))
    if not times or (now - times[-1]).total_seconds() >= SHORT_REST_SEC:
        return {"sec": 0, "start": None}
    i = len(times) - 1
    while i and (times[i] - times[i - 1]).total_seconds() < SHORT_REST_SEC:
        i -= 1
    return {"sec": (times[-1] - times[i]).total_seconds(), "start": times[i]}


def tell_apart(rows):
    """Two different folders can get names that differ only by case (a "notes" project in the workspace
    and a "Notes" folder elsewhere). Rows outside the workspace then show their parent folder too,
    "Notes (Vault)", so the timeline does not list what looks like one place twice."""
    def inside(cwd):
        return bool(WORKSPACE and cwd and Path(cwd).is_relative_to(WORKSPACE))
    kinds = {}
    for r in rows:
        kinds.setdefault(r["place"].lower(), set()).add((inside(r["cwd"]), r["place"]))
    for r in rows:
        if len(kinds.get(r["place"].lower(), ())) > 1 and r["cwd"] and not inside(r["cwd"]):
            parent = Path(r["cwd"]).parent.name
            if parent:
                r["place"] = f"{r['place']} ({parent})"


_day_lock = threading.Lock()
reading = None  # while today's logs are read for the first time: {"read": files done, "of": files to read or None}, for the page


def read_whole_day(now, since, until):
    """_today_summary, counting the logs it reads while nobody has seen today's numbers yet"""
    global reading, _day_seen
    today = now.astimezone().date()
    if until or _day_seen == today:
        return _today_summary(now, since, until)
    reading = {"read": 0, "of": None}
    try:
        day = _today_summary(now, since, until)
        _day_seen = today
        return day
    finally:
        reading = None


_day_seen = None  # the date whose numbers were read once: from then on only what is new is read

def today_summary(now, since=None, until=None):
    """today since local midnight, or one past day from `since` to `until` (the diary). One at a time: with many logs the
    first reading takes a while, and whoever asks meanwhile waits for it instead of reading the same logs again"""
    with _day_lock:
        return read_whole_day(now, since, until)


def logs_to_read(since):
    """how many logs today's numbers come from: today's, their helpers', and yesterday's. A log that is copied whole
    into another is skipped later, so this can be a few too many"""
    n = 0
    for f in PROJECTS.glob("*/*.jsonl"):
        if any(k in f.parent.name for k in SKIP_DIRS):
            continue
        try:
            changed = f.stat().st_mtime
        except OSError:
            continue
        if changed >= since.timestamp():
            n += 1 + sum(1 for _ in (f.parent / f.stem / "subagents").glob("*.jsonl"))
        elif changed >= since.timestamp() - 86400:
            n += 1
    return n


def read_counted(path, since, until):
    """read_day, telling the page how far the first reading is"""
    day = read_day(path, since, until)
    if reading:
        reading["read"] += 1
    return day


def logs_of_day(since, until):
    """what every log did that day -> (found, eve, typed)
    found: [(file, its day)] · eve: work of the evening before in logs with nothing since · typed: when a person wrote then"""
    found, eve, typed = [], [], []
    for f in PROJECTS.glob("*/*.jsonl"):
        if any(k in f.parent.name for k in SKIP_DIRS):
            continue
        try:
            st = f.stat()
        except OSError:
            continue
        if st.st_mtime < since.timestamp():
            # nothing today, but it may have worked last evening (the file no longer changes, so this is read once)
            if not until and st.st_mtime >= since.timestamp() - 86400:
                old = read_counted(f, since - timedelta(days=1), since)
                if old and not old["background"] and not marked("not_counted_dirs", old["cwd"] and folder_of(old["cwd"])):
                    eve += [e[1] for e in old["events"]]
                    typed += old["person"]
            continue
        # a log begun after that day holds no new work of it (a fork's copied lines are counted in the original)
        # a copied or restored log can be born later than its last line (Windows), so the earlier of the two counts
        if until and (min(st.st_birthtime, st.st_mtime) if hasattr(st, "st_birthtime") else began(f) or 0) > until.timestamp():
            continue
        day = read_counted(f, since, until)
        if day:
            found.append((f, day))
    return found, eve, typed


def day_rows(found, since, until):
    """one row per job. A fork or resume copies the earlier log's lines into a new file: read logs oldest file first
    and drop lines already seen, so copied work is not counted twice"""
    seen, rows = set(), []
    for f, day in sorted(found, key=lambda x: (x[1]["born"], x[0].stem)):
        events = [e for e in day["events"] if e[0] not in seen]
        seen.update(e[0] for e in day["events"])
        if not events:
            continue  # nothing new since the copy
        subs = [read_counted(sf, since, until) for sf in (f.parent / f.stem / "subagents").glob("*.jsonl")]
        rows.append(day_row(f, day, events, [s for s in subs if s]))
    tell_apart(rows)
    rows.sort(key=lambda r: -r["active"])
    return rows


def day_row(f, day, events, subs):
    """one job's day, from its own lines (`events`, without those copied from another log) and its helpers'"""
    own, got = {e[0] for e in events}, shape(events)
    folder = str(folder_of(day["cwd"])) if day["cwd"] else ""
    return {**day, **got, "events": events, "key": f.stem, "place": project_of(day["cwd"]),
            "folder": folder, "typed": len(own.intersection(day["wrote"])),
            "ends": [t for k, t in day["ends"] if k in own],
            "waits": [w for k, w in day["waits"] if k in own], "edits": [(t, fp) for k, t, fp in day["edits"] if k in own],
            "usage": [u for u in day["usage"] if u[0] in own] + [u for s in subs for u in s["usage"]],
            "tools": got["tools"] + sum(s["tools"] for s in subs),
            # no long rest since its last line yesterday: its first line today is a carry-on, not a start
            "carried": bool(day["before"] and (got["first"] - day["before"]).total_seconds() < REST_SEC),
            "aside": not day["background"] and marked("not_counted_dirs", folder)}


def group(rows, key):
    """jobs added up by project (or by who ran them), most time first"""
    out = {}
    for r in rows:
        g = out.setdefault(r[key], {key: r[key], "sessions": 0, "tools": 0, "rows": []})
        g["sessions"] += 1
        g["tools"] += r["tools"]
        g["rows"].append(r)
    for g in out.values():
        g["active"] = clock_time(g.pop("rows"))  # sessions side by side in one place count once
    return sorted(out.values(), key=lambda g: -g["active"])


def _today_summary(now, since, until):
    since = since or now.astimezone().replace(hour=0, minute=0, second=0, microsecond=0)
    if reading:
        reading["of"] = logs_to_read(since)
    found, eve, typed = logs_of_day(since, until)
    rows = day_rows(found, since, until)
    mine = [r for r in rows if not r["background"] and not r["aside"]]
    first = min((r["first"] for r in mine), default=None)
    evening = eve + [t for r in mine for t in r["earlier"]]  # work of the day before, in any job
    places = group(mine, "place")
    out_of_sight = {r["place"] for r in mine if marked("hidden_dirs", r["folder"])}
    for p in places:
        p["hidden"] = p["place"] in out_of_sight
    # background sessions (tools' own work) stay out of your totals and places, listed apart by who ran them
    return {"sessions": mine, "places": places, "rows": rows,
            "not_counted": group([r for r in rows if r["aside"]], "place"), "typed": sum(r["typed"] for r in mine),
            "background": group([r for r in rows if r["background"]], "background"),
            "active": sum(r["active"] for r in mine), "tools": sum(r["tools"] for r in mine),
            "since_rest": since_rest(evening + [e[1] for r in mine for e in r["events"]], now),
            "sitting": sitting(typed + [t for r in mine for t in r["person"]], now),
            "wall": clock_time(mine),  # clock time with at least one job at work; "active" adds jobs up
            "first": first,
            # the first work today goes on from last night: no long rest in between, in this job or another
            "carried": bool(evening and (first - max(evening)).total_seconds() < REST_SEC) if first else False,
            "last": max((r["last"] for r in mine), default=None),
            "done_hour": sum(1 for r in mine for e in r["ends"] if (now - e).total_seconds() <= 3600),
            "tokens": tokens_by_model(mine)}


def diary_day(start, now):
    """one day for the diary, from local midnight `start`: the numbers the character writes about"""
    end = start + timedelta(days=1)
    t = today_summary(min(now, end), since=start, until=end)
    mine = t["sessions"]
    hm = lambda d: d and d.astimezone().strftime("%H:%M")
    return {"date": start.date().isoformat(), "wall": round(t["wall"]), "first": hm(t["first"]), "last": hm(t["last"]),
            "carried": t["carried"], "sessions": len(mine), "tools": t["tools"], "done": sum(len(r["ends"]) for r in mine),
            "places": [{"place": p["place"], "active": round(p["active"])} for p in t["places"][:3]],
            "spans": [[hm(a), hm(b)] for a, b in shape([e for r in mine for e in r["events"]])["spans"]],
            **waits_and_clashes(mine)}


def waits_and_clashes(rows):
    """the longest a question from the AI waited for its answer, and files two jobs edited within CONFLICT_SEC"""
    longest, job = 0, ""
    for r in rows:
        for w in r["waits"]:
            if w > longest:
                longest, job = w, r["place"]
    by_file = {}
    for i, r in enumerate(rows):
        for t, fp in r["edits"]:
            by_file.setdefault(fp, []).append((t, i))
    clashed = []
    for fp, hits in by_file.items():
        hits.sort()
        if any(b[1] != a[1] and (b[0] - a[0]).total_seconds() <= CONFLICT_SEC for a, b in zip(hits, hits[1:])):
            clashed.append(fp)
    return {"wait_max": round(longest), "wait_place": job, "clashes": len(clashed),
            "clash_file": Path(clashed[0]).name if clashed else ""}


_began = {}


def began(path):
    """time of a log's first line, or None. Lines are only ever added, so it is read once"""
    if path not in _began:
        first = None
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                first = next((ts for ts in (parse_ts(d.get("timestamp")) for d in log_lines(fh)) if ts), None)
        except OSError:
            return None
        if not first:
            return None  # nothing in it yet
        _began[path] = first.timestamp()
    return _began[path]


def oldest_log():
    """when the oldest log still on disk began: past days do not go back further"""
    return min((t for f in PROJECTS.glob("*/*.jsonl") if not any(k in f.parent.name for k in SKIP_DIRS) for t in [began(f)] if t), default=None)


def tokens_by_model(rows):
    """today's tokens per model: {model: {"input", "cache", "output", "messages"}}, busiest first"""
    out = {}
    for r in rows:
        for _, model, fresh, cache, output in r["usage"]:
            t = out.setdefault(model, {"input": 0, "cache": 0, "output": 0, "messages": 0})
            t["input"] += fresh
            t["cache"] += cache
            t["output"] += output
            t["messages"] += 1
    return dict(sorted(out.items(), key=lambda kv: -(kv[1]["input"] + kv[1]["cache"] + kv[1]["output"])))


if __name__ == "__main__":
    if not PROJECTS.is_dir():
        sys.exit(f"no Claude Code logs at {PROJECTS}")
    now = datetime.now(timezone.utc)
    jobs, closed, clashes = collect(now)
    for j in sorted(jobs, key=lambda j: j["age"]):
        extra = f"  · stuck: {j['stuck']['tool'] or 'waiting for a reply'} for {ago(j['stuck']['sec'])}" if j["stuck"] else ""
        print(f"{j['state']:<9} {j['name']}  · {j['label'] or '-'}  · {ago(j['age'])}{extra}")
    if not jobs:
        print("no open sessions")
