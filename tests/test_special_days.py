"""Special days and the days around them: when they come, after a waiting job, in the words of each character"""
from tests import Case
from tests.chrome_page import read_page


class Page(Case):
    def test_page(self):
        for lang in ("en", "th"):
            said = read_page(self, f"special-days.html?{lang}").split("END")[0].strip()
            self.assertEqual(said, "DAYS-OK", "\n" + said)
