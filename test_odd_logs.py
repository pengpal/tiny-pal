"""python3 test_odd_logs.py: a log line of an unexpected shape is skipped, the job and the page stay"""
import json, tempfile
from datetime import datetime, timezone
from pathlib import Path
import agent_log as a
import server

now = datetime.now(timezone.utc)
good = {"type": "assistant", "timestamp": now.isoformat(), "cwd": "/w/shop", "message": {"id": "m", "content": [{"type": "text", "text": "Hi"}]}}
msg = lambda **m: {**good, "message": m}
use = lambda **b: msg(id="m", content=[{"type": "tool_use", "id": "t", "name": "Edit", "input": {}, **b}])
ODD = [[1, 2], 5, None, "hi", {**good, "timestamp": now.replace(tzinfo=None).isoformat()}, {**good, "timestamp": 5}, {**good, "message": "x"}, {**good, "cwd": 5},
       msg(content=[1, None]), msg(stop_reason="end_turn", content=[{"type": "text", "text": None}]), {**msg(content=[{"type": "text", "text": None}]), "type": "user"},
       use(input=[1]), use(name=None), use(id=["x"]), use(input={"file_path": 5}), msg(id=["x"], model="m", usage={"input_tokens": "5"}, content=[]),
       {"customTitle": [1]}, {"customTitle": "\ud83d"}, {"type": "system", "subtype": "compact_boundary", "compactMetadata": [1]}]
with tempfile.TemporaryDirectory() as tmp:
    a.PROJECTS = Path(tmp)
    (Path(tmp) / "shop").mkdir()
    log = Path(tmp) / "shop" / "k.jsonl"
    a.live_sessions = lambda: {"k": {"busy": True, "idle": False, "dialog": None, "name": "", "app": "cli"}}
    a.t3_open_sessions = a.desktop_open_sessions = lambda: set()
    for odd in ODD:
        log.write_text(json.dumps(odd) + "\n{broken\n" + json.dumps(good) + "\n")
        a._cache.clear(), a._day_cache.clear()
        jobs = server.status_json()["people"]
        assert [j["key"] for j in jobs] == ["k"], odd
        json.dumps([jobs, server.today_json()])
print("ok")
