"""python3 test_vscode.py: the go button opens a VS Code tab only for a session the extension ran, while one VS Code window has its folder"""
import json, os, sys, tempfile
from pathlib import Path

import server, agent_log as a
root = Path(tempfile.mkdtemp()); a.PROJECTS = root / "projects"; server.IDE_DIR = root / "ide"; server.IDE_DIR.mkdir()
a.live_sessions = lambda: {}
sid = "12345678-1234-1234-1234-123456789abc"
work = root / "w" / "app"; (work / "src").mkdir(parents=True)
def log(app, cwd):
    d = a.PROJECTS / "-w-app"; d.mkdir(parents=True, exist_ok=True)
    (d / f"{sid}.jsonl").write_text(json.dumps({"type": "user", "entrypoint": app, "cwd": str(cwd)}) + "\n")
def lock(port, folders, ide="Visual Studio Code", pid=os.getpid()):
    (server.IDE_DIR / f"{port}.lock").write_text(json.dumps({"pid": pid, "ideName": ide, "workspaceFolders": [str(f) for f in folders]}))
want = f"vscode://anthropic.claude-code/open?session={sid}"
log("claude-vscode", work / "src")
assert server.vscode_link(sid) is None                      # no VS Code window
lock(1, [work]); assert server.vscode_link(sid) == want    # one window, session folder inside it
lock(2, [root / "other"]); assert server.vscode_link(sid) is None   # two windows: focus unknown
(server.IDE_DIR / "2.lock").unlink()
lock(3, [root / "other"], ide="Cursor"); assert server.vscode_link(sid) == want   # Cursor windows don't count
lock(4, [root / "x"], pid=99999999); assert server.vscode_link(sid) == want       # dead window doesn't count
log("cli", work); assert server.vscode_link(sid) is None   # a terminal session: resuming in a tab would run it twice
log("claude-vscode", root / "w" / "application"); assert server.vscode_link(sid) is None  # name prefix is not inside
assert server.vscode_link("nope") is None
print("ok")
