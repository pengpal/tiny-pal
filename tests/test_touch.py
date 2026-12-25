"""Pointing at a job, pinning it, stroking the character, and the fireworks"""
from tests import Case
from tests.chrome_page import read_page


class Page(Case):
    def test_page(self):
        for lang in ("en", "th"):
            said = read_page(self, f"touch.html?{lang}").split("END")[0].strip()
            self.assertEqual(said, "TOUCH-OK", "\n" + said)
