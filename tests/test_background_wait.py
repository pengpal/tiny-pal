"""A job whose turn ended with a command still running in the background is not resting"""
import json
from datetime import datetime, timedelta, timezone

import agent_log as a
from tests import Case

now = datetime.now(timezone.utc)
START = (now - timedelta(minutes=100)).timestamp()
at = lambda minutes: (now - timedelta(minutes=minutes)).isoformat()


def ran(minutes, key="t1", task="b1", **inp):
    """a command sent to the background, then the end of the turn"""
    return [
        {"type": "assistant", "timestamp": at(minutes), "cwd": "/w/shop", "message": {"role": "assistant", "stop_reason": "tool_use",
            "content": [{"type": "tool_use", "id": key, "name": "Bash", "input": {"command": "make test", "run_in_background": True, **inp}}]}},
        {"type": "user", "timestamp": at(minutes), "toolUseResult": {"backgroundTaskId": task}, "message": {"role": "user",
            "content": [{"type": "tool_result", "tool_use_id": key, "content": "Command running in background"}]}},
        said(minutes, "Tests are running.")]


def said(minutes, text):
    return {"type": "assistant", "timestamp": at(minutes), "message": {"role": "assistant", "stop_reason": "end_turn", "content": [{"type": "text", "text": text}]}}


def notice(status, key="t1"):
    tag = f"<status>{status}</status>" if status else ""
    return f"<task-notification>\n<task-id>b1</task-id>\n<tool-use-id>{key}</tool-use-id>\n{tag}</task-notification>"


queued = lambda status: {"type": "queue-operation", "operation": "enqueue", "timestamp": at(3), "content": notice(status)}
handed = {"type": "user", "timestamp": at(3), "message": {"role": "user", "content": notice("failed")}}
stop = {"type": "assistant", "timestamp": at(3), "message": {"role": "assistant", "stop_reason": "tool_use",
        "content": [{"type": "tool_use", "id": "t9", "name": "TaskStop", "input": {"task_id": "b1"}}]}}
close = {"type": "user", "timestamp": at(4), "message": {"role": "user", "content": "<command-name>/end-session</command-name>"}}

CASES = {  # name: (log lines, expected state or None when not listed)
    "running": (ran(10), "working"),
    "finished": (ran(10) + [queued("completed")], "sleeping"),
    "handed": (ran(10) + [handed], "sleeping"),
    "progress": (ran(10) + [queued("")], "working"),  # a notice without a status is not the end
    "stopped": (ran(10) + [stop, said(3, "Stopped.")], "sleeping"),
    "one_of_two": (ran(10) + ran(9, "t2", "b2") + [queued("completed")], "working"),
    "default_limit": (ran(40), "sleeping"),
    "own_limit": (ran(40, timeout=3600000), "working"),
    "short_limit": (ran(10, timeout=60000), "sleeping"),
    "old_process": (ran(110, timeout=7200000), "sleeping"),
    "asked": (ran(10) + [said(9, "Shall I go on?")], "waiting"),
    "closed": (ran(10) + [close, said(3, "Bye.")], None),
}


class BackgroundWait(Case):
    def test_states(self):
        a.CLOSE_TAGS = ("<command-name>/end-session</command-name>",)
        folder = a.PROJECTS / "shop"
        folder.mkdir()
        for name, (lines, _) in CASES.items():
            (folder / f"{name}.jsonl").write_text("\n".join(map(json.dumps, lines)) + "\n", encoding="utf-8")
        idle = {"busy": False, "idle": True, "dialog": None, "name": "", "app": "cli", "started": START}
        a.live_sessions = lambda: {k: idle for k in CASES}
        got = {j["key"]: j for j in a.collect(now)[0]}
        for name, (_, want) in CASES.items():
            with self.subTest(name):
                self.assertEqual(got[name]["state"] if name in got else None, want)
                if name in got:
                    self.assertEqual(got[name]["in_background"], want == "working")

    def test_closed_process(self):
        """the app closed the Claude process: its commands ended with it"""
        folder = a.PROJECTS / "shop"
        folder.mkdir()
        (folder / "job.jsonl").write_text("\n".join(map(json.dumps, ran(10))) + "\n", encoding="utf-8")
        a.live_sessions = lambda: {}
        a.t3_open_sessions = lambda: {"job"}
        self.assertEqual(a.collect(now)[0][0]["state"], "sleeping")
