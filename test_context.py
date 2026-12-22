"""python3 test_context.py: checks the model window and auto-compact window rules"""
import json, tempfile
from pathlib import Path
import agent_log as a

def settings(d):
    f = Path(tempfile.mkdtemp()) / "settings.json"; f.write_text(json.dumps(d)); a.CLAUDE_SETTINGS = f

settings({})
assert a.model_window("claude-opus-5-5") == 1_000_000
assert a.model_window("claude-haiku-5-5") == 1_000_000
assert a.model_window("claude-fable-5-2") == 1_000_000
assert a.model_window("claude-haiku-4-5") == 200_000
assert a.compact_window("claude-opus-5-5") == 400_000           # unset = auto
assert a.compact_window("claude-haiku-4-5") == 200_000
i = a.context_info({"tokens": 88_000, "model": "claude-opus-5-5"})
assert (i["context"], i["compact_pct"]) == (9, 22), i
settings({"autoCompactWindow": 500_000})
assert a.compact_window("claude-opus-5-5") == 500_000           # top-level
assert a.compact_window("claude-haiku-4-5") == 200_000          # capped at window
settings({"autoCompactWindow": 500_000, "modelSettings": {"claude-opus-5-5": {"autoCompactWindow": 1_000_000}}})
assert a.compact_window("claude-opus-5-5") == 1_000_000         # per model wins
settings({"modelSettings": {"claude-opus-5-5": {"autoCompactWindow": "auto"}}})
assert a.compact_window("claude-opus-5-5") == 400_000
assert a.context_info({"tokens": 0, "model": ""})["context"] == 0
print("ok")
