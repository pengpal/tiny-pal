"""Every character stays inside its frame, and the frame clears the bubble in any window size

Runs tests/frame.html in Chrome without a window; skipped where there is no Chrome.
"""
import unittest

from tests.chrome_page import read_page


class Frame(unittest.TestCase):
    def test_characters_fit(self):
        said = read_page(self, "frame.html").split("FRAME-END")[0].strip()
        self.assertEqual(said, "FRAME-OK", "\n" + said)
