"""Update tiny-pal from GitHub Releases.

config.json "update", which the settings on the page also change:
    "manual" (default)  check once an hour; the page shows a button when a newer release is out
    "auto"              check once an hour; install a newer release and restart on its own
    "off"               never contact GitHub

Only published releases count: drafts and pre-releases are skipped by GitHub's "latest release" API.
The check sends one unauthenticated request to api.github.com and nothing from the logs.
An update is a git checkout of the release tag, so it needs a git clone and is skipped when
tracked files have local edits, or when the clone sits on a branch other than main (someone is working on it).

Nothing is installed unless its tag carries a signature from a key in `release-signers`. That file is read from
the version already installed, before the checkout, so a new release cannot bring its own key.
"""
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

REPO = "pengpal/tiny-pal"
LATEST = f"https://api.github.com/repos/{REPO}/releases/latest"
ROOT = Path(__file__).resolve().parent
EVERY = 3600       # seconds between checks
FIRST = 15         # first check this long after start
AUTO_WAIT = 6      # an automatic update waits this long before the restart: open pages ask every 4 seconds and can say it is coming
TAG = re.compile(r"^v?(\d+)\.(\d+)\.(\d+)$")
SIGNERS = ROOT / "release-signers"  # git's allowed signers format, public keys only
SSH_GIT = (2, 34)  # the first git that can check SSH signatures

state = {"mode": "manual", "current": None, "latest": None, "available": False,
         "url": None, "note": None, "checked": None,
         "step": None,     # an install under way: "download", "check" (who signed it) or "restart"
         "failed": None}   # why the last install did not work, until the next try or a newer release
_lock = threading.Lock()
_wake = threading.Event()  # set when the mode changes: look again now, not in an hour
# why an update was skipped or failed, in "note" and in the answer to POST /update: {"why": one of these words, "what": detail}.
# The page words them (UPDATE_WHY in web/tiny-pal.js).


def _why(why, what=""):
    return {"why": why, "what": str(what)[:120]}


def _git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
                       timeout=60, env={**os.environ, "LC_ALL": "C"})  # unsigned() reads the error text
    return r.returncode, r.stdout.strip(), r.stderr.strip()


def _version(tag):
    m = TAG.match(tag or "")
    return tuple(int(x) for x in m.groups()) if m else None


def current_tag():
    """nearest release tag at or below HEAD, or None (no tags yet, or not a git clone)"""
    try:
        code, out, _ = _git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*")
    except (OSError, subprocess.TimeoutExpired):
        return None
    return out if code == 0 and _version(out) else None


def blocker():
    """why an update cannot run here, or None"""
    if not (ROOT / ".git").exists():
        return _why("no-clone")
    try:
        _, branch, _ = _git("branch", "--show-current")
        _, dirty, _ = _git("status", "--porcelain", "--untracked-files=no")
    except (OSError, subprocess.TimeoutExpired):
        return _why("no-git")
    if branch and branch != "main":
        return _why("branch", branch)
    if dirty:
        return _why("edits")
    return None


def check():
    """ask GitHub for the latest release and fill in state"""
    req = urllib.request.Request(LATEST, headers={"Accept": "application/vnd.github+json", "User-Agent": "tiny-pal"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            rel = json.load(r)
    except Exception as e:  # offline, rate limited, no release yet (404)
        with _lock:
            state.update(note=_why("check", getattr(e, "code", None) or type(e).__name__), checked=time.time())
        return
    if state["mode"] == "off":  # turned off while GitHub was answering
        return
    latest = rel.get("tag_name")
    cur = current_tag()
    newer = _version(latest) is not None and (cur is None or _version(latest) > _version(cur))
    with _lock:
        if latest != state["latest"]:
            state["failed"] = None
        state.update(current=cur, latest=latest, available=newer, url=rel.get("html_url"),
                     note=blocker() if newer else None, checked=time.time())


def unsigned(tag):
    """(commit the tag was signed for, None), or (None, why it must not be installed)"""
    found = re.search(r"(\d+)\.(\d+)", _git("--version")[1])
    if not found or tuple(map(int, found.groups())) < SSH_GIT:
        return None, _why("old-git", found.group() if found else "")
    code, sha, _ = _git("rev-parse", "--verify", "--quiet", f"refs/tags/{tag}")
    if code:
        return None, _why("signature")
    # Only our file and SSH count: a key the person trusts for other work (gpg, another ssh program) must not pass here
    code, _, err = _git("-c", f"gpg.ssh.allowedSignersFile={SIGNERS}", "-c", "gpg.ssh.program=ssh-keygen",
                        *(x for kind in ("gpg", "gpg.openpgp", "gpg.x509") for x in ("-c", f"{kind}.program=tiny-pal-ssh-only")),
                        "verify-tag", sha)
    if code:
        return None, _why("no-ssh" if "cannot run ssh-keygen" in err else "signature")
    # The signature covers these lines. The name must match, or an old signed release could be served under a new number
    head = dict(line.split(" ", 1) for line in _git("cat-file", "tag", sha)[1].split("\n\n", 1)[0].splitlines() if " " in line)
    if head.get("tag") != tag or head.get("type") != "commit":
        return None, _why("signature")
    if _git("merge-base", "--is-ancestor", head["object"], "HEAD")[0] == 0:  # already have it: never go back to an older one
        return None, _why("none")
    return head["object"], None


def _step(step):
    with _lock:
        state["step"] = step


def apply(tag, wait=1.0):
    """check who signed the release tag, check it out, then restart. Returns why not (_why), or None when the restart is on
    its way. One at a time: two open pages, or a page and the automatic update, must not run git over each other."""
    with _lock:
        if state["step"]:
            return _why("busy")
        state.update(step="download", failed=None)
    why = _why("no-git")
    try:
        why = _apply(tag, wait)
    finally:
        if why:
            with _lock:
                state.update(step=None, failed=why)
    return why


def _apply(tag, wait):
    if _version(tag) is None:
        return _why("tag")
    why = blocker()
    if why:
        return why
    try:
        code, _, err = _git("fetch", "--quiet", "--force", "--tags", "origin")
        if code:
            return _why("fetch", err)
        _step("check")
        commit, why = unsigned(tag)
        if why:
            return why
        code, _, err = _git("checkout", "--quiet", "--detach", commit)
        if code:
            return _why("checkout", err)
    except (OSError, subprocess.TimeoutExpired) as e:
        return _why("no-git", e)
    _step("restart")
    threading.Timer(wait, _restart).start()  # let the reply reach the page first
    return None


def _restart():
    try:
        restart()
    except OSError as e:  # python3 moved or was replaced meanwhile: this process goes on with the old code
        with _lock:
            state.update(step=None, failed=_why("restart", e))


def restart():
    """start the new code in place of this process (launchd or a terminal both keep working)"""
    sys.stdout.flush()
    os.execv(sys.executable, [sys.executable, str(ROOT / "server.py"), *sys.argv[1:]])


def public():
    with _lock:
        return {k: state[k] for k in ("mode", "current", "latest", "available", "url", "note", "step", "failed")}


def set_mode(mode):
    """manual, auto or off, also while running"""
    with _lock:
        if mode == state["mode"]:
            return
        state["mode"] = mode
        if mode == "off":
            state.update(latest=None, available=False, url=None, note=None, failed=None)
    _wake.set()


def start(mode, before=lambda: None):
    """check in the background; `before` runs ahead of each check, so a mode changed in config.json counts"""
    state["mode"] = mode if mode in ("manual", "auto", "off") else "manual"
    state["current"] = current_tag()

    def loop():
        _wake.wait(FIRST)
        while True:
            _wake.clear()
            before()
            if state["mode"] != "off":
                check()
            with _lock:
                go = state["mode"] == "auto" and state["available"] and not state["note"]
                tag = state["latest"]
            if go:
                apply(tag, AUTO_WAIT)  # what went wrong is in state["failed"]
            _wake.wait(EVERY)

    threading.Thread(target=loop, daemon=True, name="updater").start()
