"""Tests, standard library only. From the project folder: python3 -m unittest

No test reads your own logs or settings: Case points every path the code reads or writes at an empty folder first.
"""
import copy
import tempfile
import unittest
from pathlib import Path

import agent_log
import days
import server
import updater


class Case(unittest.TestCase):
    """gives each test an empty home in self.tmp, and puts the modules back the way they were afterwards"""

    def setUp(self):
        for module in (agent_log, days, server, updater):
            before = dict(vars(module))
            self.addCleanup(vars(module).update, before)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.tmp = Path(folder.name).resolve()
        agent_log.CONFIG = copy.deepcopy(agent_log.DEFAULT_CONFIG)
        agent_log.WORKSPACE, agent_log.BACKGROUND_DIRS = None, []
        agent_log.CLOSE_COMMANDS = agent_log.CLOSE_TAGS = ()
        agent_log._cache, agent_log._day_cache, agent_log._began = {}, {}, {}
        agent_log.CONFIG_FILE = self.tmp / "config.json"
        agent_log.PROJECTS = self.tmp / "projects"
        agent_log.LIVE_DIR = self.tmp / "sessions"
        agent_log.CLAUDE_SETTINGS = self.tmp / "settings.json"
        agent_log.T3_DB = self.tmp / "t3.sqlite"
        agent_log.DESKTOP = server.DESKTOP = self.tmp / "desktop"
        server.T3 = self.tmp / "t3"
        server.IDE_DIR = self.tmp / "ide"
        server.PAL = self.tmp / "pal.json"
        server.DIARY = self.tmp / "diary.json"
        days.DAYS, days._kept = self.tmp / "days.json", None
        agent_log.PROJECTS.mkdir()
        server.IDE_DIR.mkdir()
