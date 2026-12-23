"""Default settings fit everyone: no personal command closes a job. The example in both READMEs and the guide is valid and the same."""
import json
import re
import tempfile
import unittest
from pathlib import Path

import agent_log as a

ROOT = Path(a.__file__).parent


class Config(unittest.TestCase):
    def test_no_close_command_by_default(self):
        self.assertEqual(a.DEFAULT_CONFIG["close_commands"], [])
        example = json.loads((ROOT / "config.example.json").read_text(encoding="utf-8"))
        self.assertEqual(example["close_commands"], [])

    def test_documented_example(self):
        found = []
        for name, pattern in (("README.md", r"```json\n(.*?)```"), ("README.th.md", r"```json\n(.*?)```"),
                              ("web/guide.html", r"<pre><code>(\{.*?\})</code></pre>")):
            text = (ROOT / name).read_text(encoding="utf-8")
            found.append(json.loads(re.search(pattern, text, re.S).group(1)))
        self.assertEqual(found[0], found[1])
        self.assertEqual(found[0], found[2])
        self.assertLessEqual(set(found[0]), set(a.DEFAULT_CONFIG))

    def test_context_size(self):
        old, a.CONFIG["context_windows"] = a.CONFIG["context_windows"], {"claude-haiku-4": 150000}
        try:
            self.assertEqual(a.model_window("claude-haiku-4-5"), 150000)     # named in the config
            self.assertEqual(a.model_window("claude-opus-4-1"), 200000)      # built-in sizes
            self.assertEqual(a.model_window("claude-sonnet-5"), 1000000)
            self.assertEqual(a.model_window(None), 200000)                   # model not known yet
        finally:
            a.CONFIG["context_windows"] = old

    def load(self, text):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "config.json"
            path.write_text(text, encoding="utf-8")
            cfg, problems = a.load_config(path)
        for p in problems:
            self.assertIn("config.json", a.problem_text(p))
        return cfg, problems

    def test_usable_file(self):
        self.assertEqual(self.load("{}"), (a.DEFAULT_CONFIG, []))
        example = (ROOT / "config.example.json").read_text(encoding="utf-8")
        self.assertEqual(self.load(example)[1], [])
        cfg, problems = self.load('\ufeff{"_note": 1, "close_commands": ["bye"], "update": "auto"}')   # Notepad's BOM
        self.assertEqual((cfg["close_commands"], cfg["update"], problems), (["bye"], "auto", []))

    def test_wrong_values_keep_the_default(self):
        for key, bad in (("workspace", 5), ("workspace", None), ("close_commands", "end-session"), ("close_commands", [1]),
                         ("context_windows", 200000), ("context_windows", {"claude": "big"}), ("context_warn", "80"),
                         ("context_warn", True), ("context_warn", 800), ("background_dirs", "~/x")):
            cfg, problems = self.load(json.dumps({key: bad, "update": "manual"}))
            self.assertEqual(cfg[key], a.DEFAULT_CONFIG[key], (key, bad))
            self.assertEqual([(p["kind"], p["key"]) for p in problems], [("wrong", key)])

    def test_misspelled_name(self):
        near = lambda name: self.load(json.dumps({name: 1}))[1][0]["near"]
        self.assertEqual(near("context_window"), "context_windows")
        self.assertEqual(near("close_command"), "close_commands")
        self.assertIsNone(near("zzz"))

    def test_no_update_check_when_unsure(self):
        for text in ('{"update": "of"}', '{"update": false}', '{"update": ["off"]}', '{"update": "off"', "[]", ""):
            cfg, problems = self.load(text)
            self.assertEqual((cfg["update"], len(problems)), ("off", 1), text)


if __name__ == "__main__":
    unittest.main()
