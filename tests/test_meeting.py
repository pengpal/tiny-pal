"""The first visit: a character is chosen on a screen over the whole page, and heard, before the jobs show"""
from tests import Case
from tests.chrome_page import read_page


class Page(Case):
    def test_page(self):
        for lang in ("en", "th", "en-calm"):
            said = read_page(self, f"meeting.html?{lang}").split("END")[0].strip()
            self.assertEqual(said, "MEETING-OK", "\n" + said)
