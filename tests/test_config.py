"""Default settings fit everyone: no personal command closes a job. The example in both READMEs and the guide is valid and the same."""
import json
import re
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
        self.assertLessEqual(set(found[0]), set(a.DEFAULT_CONFIG) | {"context_windows"})


if __name__ == "__main__":
    unittest.main()
