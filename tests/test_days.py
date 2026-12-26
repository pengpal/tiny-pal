"""Past days: read once and kept after the logs are gone, the same count as today's numbers, projects hidden or left out"""
import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import agent_log as a
import days
import server
from tests import Case

DAY = date.today() - timedelta(days=3)


def line(t, kind="user", text="hello", **more):
    msg = {"role": "user", "content": text} if kind == "user" else {"id": f"m{t.timestamp()}", "role": "assistant", "content": [{"type": "tool_use", "id": "x", "name": "Bash", "input": {}}]}
    return {"type": kind, "timestamp": t.astimezone(timezone.utc).isoformat(), "cwd": "/w/app", "message": msg, **more}


class Days(Case):
    def write(self, name, lines):
        folder = a.PROJECTS / "p"
        folder.mkdir(exist_ok=True)
        f = folder / f"{name}.jsonl"
        f.write_text("\n".join(map(json.dumps, lines)) + "\n", encoding="utf-8")
        t = datetime.fromisoformat(lines[-1]["timestamp"]).timestamp()
        os.utime(f, (t, t))
        return f

    def at(self, hour, minute=0, day=DAY):
        return days.midnight(day) + timedelta(hours=hour, minutes=minute)

    def work(self, name, cwd, hour, minutes=10, **more):
        return self.write(name, [line(self.at(hour, m), "user" if m == 0 else "assistant", cwd=cwd, **more) for m in range(minutes + 1)])

    def view(self, day=DAY):
        return days.view(day, date.today())

    def test_kept_when_the_logs_are_gone(self):
        log = self.work("one", "/w/app", 9)
        seen = self.view()
        self.assertEqual((seen["wall"], seen["tools"], seen["typed"], seen["first"], seen["last"]), (600, 10, 1, "09:00", "09:10"))
        self.assertTrue(seen["oldest"])
        log.unlink()
        days._kept = None  # as after a restart
        self.assertEqual(self.view(), seen)
        self.assertNotIn("hello", days.DAYS.read_text(encoding="utf-8"))

    def test_same_count_as_today(self):
        self.work("one", "/w/app", 9, 20)
        self.work("two", "/w/app", 9, 40)
        self.work("three", "/w/site", 9, 5)
        self.work("four", "/w/site", 13, 5)
        t = a.today_summary(self.at(24), since=self.at(0), until=self.at(24))
        seen = self.view()
        self.assertEqual(seen["wall"], t["wall"])
        self.assertEqual({p["place"]: p["active"] for p in seen["places"]}, {p["place"]: p["active"] for p in t["places"]})

    def test_every_missing_day_is_kept(self):
        self.work("one", "/w/app", 9)
        days.keep_missing(pause=0)
        want = [(DAY + timedelta(days=i)).isoformat() for i in range(3)]
        got = sorted(json.loads(days.DAYS.read_text(encoding="utf-8")))
        if datetime.now().timestamp() - days.midnight(date.today()).timestamp() < days.SETTLED_SEC:
            want.pop()  # yesterday is kept a little later
        self.assertEqual(got, want)

    def test_when_a_person_wrote_is_kept(self):
        t = self.at(9)
        ask = {"id": "q", "role": "assistant", "content": [{"type": "tool_use", "id": "q1", "name": "AskUserQuestion", "input": {}}]}
        pick = [{"type": "tool_result", "tool_use_id": "q1", "content": "yes"}]
        self.write("one", [line(t - timedelta(hours=10), text="the day before"), line(t), {**line(t + timedelta(minutes=1), "assistant"), "message": ask},
                           line(t + timedelta(minutes=5), text=pick), line(t + timedelta(minutes=6), "assistant")])
        sec = round(t.timestamp())
        self.assertEqual([j["wrote"] for j in days.jobs_of(DAY)], [[sec, sec + 300]])  # typed, and an answer picked from a list

    def test_a_day_kept_before_gets_when_a_person_wrote(self):
        self.work("one", "/w/app", 9)
        self.work("two", "/w/site", 13).unlink()
        gone = {"key": "two", "name": "Gone", "active": 600}
        old = [{k: v for k, v in j.items() if k != "wrote"} for j in days._read(DAY)] + [gone]
        days.DAYS.write_text(json.dumps({DAY.isoformat(): old}), encoding="utf-8")
        days._kept = None
        days.keep_missing(pause=0)
        got = json.loads(days.DAYS.read_text(encoding="utf-8"))[DAY.isoformat()]
        self.assertEqual([j.pop("wrote") for j in got], [[round(self.at(9).timestamp())], None])
        self.assertEqual(got, old)  # the rest stays, also of the job whose log is gone
        read, days._read = days._read, lambda day: self.fail("read again")
        self.addCleanup(setattr, days, "_read", read)
        if datetime.now().timestamp() - days.midnight(date.today()).timestamp() >= days.SETTLED_SEC:
            days.keep_missing(pause=0)

    def test_no_further_back_than_claude_code_keeps_logs(self):
        today = date.today()
        self.write("one", [line(self.at(9, day=today - timedelta(days=90))), line(self.at(9))])
        self.assertEqual(days.first_day(today), today - timedelta(days=29))  # the days before have lost other logs
        a.CLAUDE_SETTINGS.write_text('{"cleanupPeriodDays": 365}', encoding="utf-8")
        self.assertEqual(days.first_day(today), today - timedelta(days=90))
        days._kept = {(today - timedelta(days=200)).isoformat(): [{}]}
        self.assertEqual(days.first_day(today), today - timedelta(days=200))

    def test_a_broken_file_is_set_aside(self):
        days.DAYS.write_text("{broken", encoding="utf-8")
        self.work("one", "/w/app", 9)
        self.assertEqual(len(self.view()["sessions"]), 1)
        self.assertEqual(days.DAYS.with_suffix(".broken").read_text(encoding="utf-8"), "{broken")

    def test_past_day_leaves_todays_reading(self):
        f = self.work("one", "/w/app", 9)
        a._day_cache[f] = "today"
        self.view()
        self.assertEqual(a._day_cache[f], "today")

    def test_marks(self):
        self.work("one", "/w/app", 9)
        self.work("two", "/w/site", 13)
        self.assertTrue(server.mark_place("app", "hide", DAY))
        seen = self.view()
        self.assertEqual(({p["place"]: p["hidden"] for p in seen["places"]}, seen["wall"]), ({"app": True, "site": False}, 1200))
        self.assertTrue(server.mark_place("site", "skip", DAY))
        seen = self.view()
        self.assertEqual((seen["wall"], [p["place"] for p in seen["not_counted"]], len(seen["sessions"])), (600, ["site"], 1))
        self.assertEqual(a.background_of("/w/site", "cli", ""), "")
        self.assertEqual(a.load_config(a.CONFIG_FILE)[0]["not_counted_dirs"], [str(Path("/w/site"))])  # there after a restart
        self.assertTrue(server.mark_place("site", "count", DAY) and server.mark_place("app", "show", DAY))
        seen = self.view()
        self.assertEqual((seen["wall"], seen["not_counted"], [p["hidden"] for p in seen["places"]]), (1200, [], [False, False]))
        self.assertFalse(server.mark_place("nothing", "hide", DAY))

    def test_marks_need_a_file_they_can_write(self):
        self.work("one", "/w/app", 9)
        a.CONFIG_FILE.write_text("{broken", encoding="utf-8")
        self.assertFalse(server.mark_place("app", "skip", DAY))
        self.assertEqual((self.view()["not_counted"], a.CONFIG_FILE.read_text(encoding="utf-8")), ([], "{broken"))

    def test_not_counted_today(self):
        now = datetime.now(timezone.utc)
        self.write("one", [line(now, cwd="/w/app")])
        self.write("two", [line(now, text="other", cwd="/w/site")])
        self.assertEqual(len(a.collect(now)[0]), 2)
        self.assertTrue(server.mark_place("site", "skip"))
        self.assertEqual({j["key"]: j["background"] for j in a.collect(now)[0]}, {"one": "", "two": "site"})  # no light, no alerts
        t = server.today_json()
        self.assertEqual(([s["key"] for s in t["sessions"]], [p["place"] for p in t["not_counted"]], t["background"]), (["one"], ["site"], []))

    def test_a_project_and_its_worktrees_are_one(self):
        a.CONFIG["not_counted_dirs"] = ["/w/app"]
        for cwd, want in (("/w/app", True), ("/x/worktrees/app/t3-1", True), ("/w/app/sub", False), ("/other/app", False)):
            self.assertEqual(a.marked("not_counted_dirs", a.folder_of(cwd)), want, cwd)
        a.WORKSPACE = Path("/w")
        self.assertTrue(a.marked("not_counted_dirs", a.folder_of("/w/app/sub")))

    def test_dates(self):
        self.assertEqual(server.past_day(DAY.isoformat()), DAY)
        for bad in ("", None, "2026-13-01", "../x", "20261224", date.today().isoformat(), "2999-01-01"):
            self.assertIsNone(server.past_day(bad), bad)

    def test_messages_a_person_wrote(self):
        t = self.at(9)
        lines = [line(t), line(t + timedelta(seconds=1), text="summary", isCompactSummary=True), line(t + timedelta(seconds=2), text="[Request interrupted by user]"),
                 line(t + timedelta(seconds=3), text="<task-notification>x"), line(t + timedelta(seconds=4), text="again")]
        self.write("one", lines)
        self.assertEqual(self.view()["typed"], 2)
        self.assertFalse(a.by_person(lines[1], lines[1]["message"], ()))  # nor does it feed the reminder to take a break
