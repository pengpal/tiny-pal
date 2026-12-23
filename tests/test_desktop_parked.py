"""desktop_open_sessions(): open sessions in the Claude desktop app's files, archived ones left out."""
import json

import agent_log
from tests import Case


class DesktopParked(Case):
    def test_archived_ones_left_out(self):
        d = self.tmp / "desktop" / "claude-code-sessions" / "acct" / "org"
        d.mkdir(parents=True)
        rec = lambda cli, archived: json.dumps({"sessionId": "local_x", "cliSessionId": cli, "isArchived": archived})
        (d / "local_a.json").write_text(rec("aaaa", False))
        (d / "local_b.json").write_text(rec("bbbb", True))
        (d / "local_c.json").write_text("not json")
        (d / "local_d.json").write_text(json.dumps({"cliSessionId": "dddd"}))  # no isArchived: unknown, left out
        (d / "other.json").write_text(rec("eeee", False))
        got = agent_log.desktop_open_sessions()
        assert got == {"aaaa"}, got
        agent_log.DESKTOP = self.tmp / "missing"
        assert agent_log.desktop_open_sessions() == set()
