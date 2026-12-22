"""python3 test_project.py: a job belongs to the project it was opened in, even when it stops in another folder,
while relative paths of edited files still follow the folder it is in"""
import json, tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
import agent_log as a

root = Path(tempfile.mkdtemp()); a.PROJECTS = root; a.WORKSPACE = Path("/w"); a.BACKGROUND_DIRS = []
now = datetime.now().astimezone().replace(hour=12, minute=0, second=0, microsecond=0).astimezone(timezone.utc)


def write(name, cwds):
    d = root / "-w"; d.mkdir(exist_ok=True)
    out = []
    for i, cwd in enumerate(cwds):
        ts = (now - timedelta(minutes=20 - i)).isoformat().replace("+00:00", ".000Z")
        out.append({"type": "assistant", "timestamp": ts, "cwd": cwd, "message": {"id": f"{name}{i}", "role": "assistant",
                    "content": [{"type": "tool_use", "id": f"{name}{i}", "name": "Edit", "input": {"file_path": "a.md"}}]}})
    (d / f"{name}.jsonl").write_text("\n".join(json.dumps(l) for l in out) + "\n")


write("one", ["/w/shop", "/w/shop/web", "/else/Notes"])   # opened in shop, stops in a notes folder outside
write("two", ["/w/notes", "/else/Notes"])                 # the notes project itself, stops in the same folder
write("three", ["/w/shop", "/w/blog"])                    # stops in another project
t = a.today_summary(now)
assert sorted(p["place"] for p in t["places"]) == ["notes", "shop"], t["places"]
assert {s["key"]: s["place"] for s in t["sessions"]} == {"one": "shop", "two": "notes", "three": "shop"}
info = a._read_session(root / "-w" / "one.jsonl")
assert a.project_of(info["home"]) == "shop" and info["cwd"] == "/else/Notes"
assert "/else/Notes/a.md" in info["edits"], info["edits"]
print("ok")
