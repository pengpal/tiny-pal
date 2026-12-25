"""A fork or resume that copies an earlier log is not counted twice,
sessions side by side count once in clock time, and work that ran past midnight is marked carried"""
import json
import os
import sys
import time
import unittest
from datetime import datetime, timedelta, timezone

import agent_log as a
from tests import Case

# noon today, not the clock: "two hours ago" must still be today when this runs after midnight
now = datetime.now().astimezone().replace(hour=12, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
midnight = now.astimezone().replace(hour=0, minute=0, second=0, microsecond=0)
noon = midnight.replace(hour=12)
start = now - timedelta(minutes=30)


def line(t, kind, tools=0, n=0):
    ts = t.isoformat().replace("+00:00", ".000Z")
    if kind == "user":
        msg = {"role": "user", "content": f"step {n}"}
    else:
        msg = {"id": f"msg_{n}", "role": "assistant", "content": [{"type": "tool_use", "id": f"tu_{n}_{i}", "name": "Bash", "input": {}} for i in range(tools)]}
    return {"type": kind, "timestamp": ts, "uuid": os.urandom(8).hex(), "cwd": "/w/app", "message": msg}


def write(name, lines):
    d = a.PROJECTS / "-w-app"; d.mkdir(exist_ok=True)
    (d / f"{name}.jsonl").write_text("\n".join(json.dumps(l) for l in lines) + "\n")
    time.sleep(0.05)  # the copy is created after the original


class Today(Case):
    def test_copied_log_counts_once(self):
        # original: 10 minutes of work, 5 tool calls
        orig = [line(start + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 1, m) for m in range(11)]
        write("aaaaaaaa-0000-0000-0000-000000000001", orig)
        # fork: copies every line with new uuids, then 2 more minutes with 1 tool call
        copy = [{**l, "uuid": os.urandom(8).hex()} for l in orig]
        more = [line(start + timedelta(minutes=11), "user", 0, 11), line(start + timedelta(minutes=12), "assistant", 1, 12)]
        write("aaaaaaaa-0000-0000-0000-000000000002", copy + more)
        t = a.today_summary(now)
        assert t["tools"] == 6, t["tools"]                       # 5 + 1, not 5 + 6
        assert round(t["wall"] / 60) == 12, t["wall"]
        assert len(t["sessions"]) == 2

        # a second session side by side over the same 12 minutes adds nothing to clock time
        write("bbbbbbbb-0000-0000-0000-000000000003", [line(start + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 0, 100 + m) for m in range(13)])
        t = a.today_summary(now)
        assert round(t["wall"] / 60) == 12, t["wall"]
        assert round(t["places"][0]["active"] / 60) == 12, t["places"]   # one place: side by side counts once there too
        assert t["carried"] is False

    def test_work_across_midnight(self):
        # a job at work across midnight: today's first line is its carry-on, not a fresh start
        write("cccccccc-0000-0000-0000-000000000004", [line(midnight + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 1, 200 + m) for m in range(-3, 4)])
        assert a.today_summary(now)["carried"] is True

    def test_long_break_before_midnight(self):
        # a long break before midnight is not carried
        write("dddddddd-0000-0000-0000-000000000005", [line(midnight - timedelta(hours=3), "user", 0, 300)] +
              [line(midnight + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 1, 300 + m) for m in range(20, 24)])
        assert a.today_summary(now)["carried"] is False

    def test_short_break_over_midnight(self):
        # another job was at work 13 minutes before midnight: the day did not start at 00:00, it goes on
        write("dddddddd-0000-0000-0000-000000000006", [line(midnight - timedelta(minutes=13), "assistant", 1, 800)])
        t0 = (midnight - timedelta(minutes=13)).timestamp()
        os.utime(a.PROJECTS / "-w-app" / "dddddddd-0000-0000-0000-000000000006.jsonl", (t0, t0))
        write("dddddddd-0000-0000-0000-000000000007", [line(midnight + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 1, 810 + m) for m in range(4)])
        t = a.today_summary(now)
        assert t["carried"] is True and len(t["sessions"]) == 1, t["carried"]

    @unittest.skipIf(sys.platform == "win32", "Windows cannot set back the time a file was created")
    def test_diary_reads_one_day(self):
        # the diary reads one past day: yesterday's lines only, not today's
        write("eeeeeeee-0000-0000-0000-000000000006", [line(midnight - timedelta(hours=3, minutes=-m), "user" if m % 2 == 0 else "assistant", 1, 400 + m) for m in range(10)] +
              [line(midnight + timedelta(minutes=30 + m), "user" if m % 2 == 0 else "assistant", 1, 500 + m) for m in range(4)])
        f = a.PROJECTS / "-w-app" / "eeeeeeee-0000-0000-0000-000000000006.jsonl"
        t0 = (midnight - timedelta(hours=2)).timestamp()
        os.utime(f, (t0, t0))  # on macOS an earlier mtime moves the birth time back too: a log begun yesterday
        y = a.diary_day(midnight - timedelta(days=1), now)
        assert y["sessions"] == 1 and y["tools"] == 5 and round(y["wall"] / 60) == 9, y
        assert y["spans"] and not y["carried"]

    def test_waits_and_clashes(self):
        # a question the AI asked waits 40 minutes for its answer; two jobs edit one file 10 minutes apart
        # a fixed hour of today, so the 51 minutes below never cross midnight however late the test runs
        base = noon - timedelta(hours=2)
        ask = line(base, "assistant", 0, 600); ask["message"]["content"] = [{"type": "tool_use", "id": "q1", "name": "AskUserQuestion", "input": {}}]
        ans = line(base + timedelta(minutes=40), "user", 0, 601); ans["message"]["content"] = [{"type": "tool_result", "tool_use_id": "q1", "content": "ok"}]
        def edit_line(t, n):
            l = line(t, "assistant", 0, n); l["message"]["content"] = [{"type": "tool_use", "id": f"e{n}", "name": "Edit", "input": {"file_path": "/w/app/main.py"}}]
            return l
        write("ffffffff-0000-0000-0000-000000000007", [ask, ans, edit_line(base + timedelta(minutes=41), 602)])
        write("ffffffff-0000-0000-0000-000000000008", [edit_line(base + timedelta(minutes=51), 603)])
        w = a.waits_and_clashes(a.today_summary(noon)["sessions"])
        assert w["wait_max"] == 2400 and w["clashes"] == 1 and w["clash_file"] == "main.py", w

    def test_since_last_rest(self):
        # break counter: work since the last rest of 2 hours, across midnight, sessions that ended last evening included
        def stretch(name, begin, minutes, n):
            write(name, [line(begin + timedelta(minutes=m), "user" if m % 2 == 0 else "assistant", 0, n + m) for m in range(minutes + 1)])
        stretch("99999999-0000-0000-0000-000000000001", midnight - timedelta(hours=9), 60, 1000)   # before a long rest: not counted
        stretch("99999999-0000-0000-0000-000000000002", midnight - timedelta(hours=2), 60, 2000)   # ended last evening
        for i, end in ((1, midnight - timedelta(hours=8)), (2, midnight - timedelta(hours=1))):
            os.utime(a.PROJECTS / "-w-app" / f"99999999-0000-0000-0000-00000000000{i}.jsonl", (end.timestamp(),) * 2)
        stretch("99999999-0000-0000-0000-000000000003", midnight - timedelta(minutes=30), 60, 3000)  # ran across midnight
        s = a.today_summary(midnight + timedelta(hours=1))
        assert round(s["since_rest"]["active"] / 60) == 120 and s["since_rest"]["start"] == midnight - timedelta(hours=2), s["since_rest"]
        assert round(s["wall"] / 60) == 30, s["wall"]                                 # today itself still starts at midnight
        at = lambda minutes: round(a.today_summary(midnight + timedelta(minutes=30 + minutes))["since_rest"]["active"] / 60)
        assert (at(119), at(121)) == (120, 0), (at(119), at(121))   # resting 2 hours: starts over

    def test_short_breaks(self):
        # short breaks: how long a person keeps typing; the AI working alone and automatic messages do not count
        typed = [line(noon - timedelta(minutes=m), "user", 0, 5000 + m) for m in (120, 75, 66, 57, 48, 39, 30, 21, 12, 3)]  # 45 minutes away, then typing
        auto = line(noon - timedelta(minutes=84), "user", 0, 6000); auto["origin"] = {"kind": "task-notification"}
        write("88888888-0000-0000-0000-000000000001", sorted(typed + [auto] + [line(noon - timedelta(minutes=m), "assistant", 1, 7000 + m) for m in range(121)], key=lambda l: l["timestamp"]))
        s = a.today_summary(noon)["sitting"]
        assert s["sec"] == 72 * 60 and s["start"] == noon - timedelta(minutes=75), s
        assert a.today_summary(noon + timedelta(minutes=8))["sitting"]["sec"] == 0   # nothing typed for 11 minutes: a break
