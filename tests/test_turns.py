"""With several jobs waiting, the character takes turns between them and the other work

Runs tests/turns.html in Chrome without a window; skipped where there is no Chrome.
"""
import unittest

from tests.chrome_page import read_page


class Turns(unittest.TestCase):
    def test_turns(self):
        said = read_page(self, "turns.html").split("END")[0].strip()
        self.assertEqual(said, "TURNS-OK", "\n" + said)
