"""Checks which sessions count as background"""
import json
from datetime import datetime, timezone
from pathlib import Path

import agent_log as a
from tests import Case


class Background(Case):
    def test_who_started_it(self):
        home = Path.home()
        a.BACKGROUND_DIRS = [home / ".claude-mem"]
        assert a.background_of(str(home / ".claude-mem/observer-sessions/-1271"), "sdk-cli", "dontAsk") == "claude-mem"
        assert a.background_of(str(home / ".claude-mem/work-view"), "sdk-ts", "auto") == "claude-mem"   # folder wins
        assert a.background_of("/tmp/x", "sdk-cli", "dontAsk") == "headless"                            # T3 title job and the like
        assert a.background_of("/w/app", "cli", "dontAsk") == ""          # a person in a terminal, even in dontAsk
        assert a.background_of("/w/app", "sdk-ts", "auto") == ""          # an app on the SDK that a person drives
        assert a.background_of("/w/app", "t3-code", "auto") == ""
        assert a.background_of(str(home / ".claude-memory/x"), "cli", "auto") == ""   # a look-alike folder name
        assert a.background_of("", "", "") == ""

    def test_temporary_folders(self):
        a.TEMP_DIRS = [Path("/tmp"), Path("/private/var/folders")]
        for cwd in ("/tmp", "/tmp/tmp.AAA/repo", "/private/var/folders/ab/cd/T/tmp.BBB"):   # any depth
            assert a.background_of(cwd, "t3-code", "auto") == "temp", cwd
        assert a.background_of("/tmpfiles/x", "cli", "auto") == ""       # a look-alike folder name
        assert a.background_of("/w/tmp/x", "cli", "auto") == ""          # a project's own tmp folder
        a.WORKSPACE = Path("/tmp/work")                                  # projects kept in there stay yours
        assert a.background_of("/tmp/work/app", "cli", "auto") == ""
        assert a.background_of("/tmp/other", "cli", "auto") == "temp"

    def test_day_page(self):
        """a script's runs share one quiet line and are left out of the rows and the total"""
        a.TEMP_DIRS = [Path("/tmp")]
        now = datetime.now(timezone.utc)
        for i, cwd in enumerate(("/tmp/tmp.AAA/repo", "/tmp/tmp.BBB/repo", "/w/app")):
            folder = a.PROJECTS / f"p{i}"
            folder.mkdir()
            line = {"type": "user", "timestamp": now.isoformat(), "cwd": cwd, "entrypoint": "t3-code",
                    "permissionMode": "auto", "message": {"role": "user", "content": f"job {i}"}}
            (folder / f"s{i}.jsonl").write_text(json.dumps(line) + "\n", encoding="utf-8")
        day = a.today_summary(now)
        assert [s["place"] for s in day["sessions"]] == ["app"], day["sessions"]
        assert [(b["background"], b["sessions"]) for b in day["background"]] == [("temp", 2)], day["background"]
