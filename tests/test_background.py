"""Checks which sessions count as background"""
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
