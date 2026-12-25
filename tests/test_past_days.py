"""Another day on the main page: which panels change, the way back, where the time went, a row for each job, and rows put away"""
from tests import Case
from tests.chrome_page import read_page


class PastDays(Case):
    def test_page(self):
        for lang in ("en", "th"):
            with self.subTest(lang):
                said = read_page(self, f"past-days.html?{lang}").split("END")[0].strip()
                self.assertEqual(said, "PAST-OK", "\n" + said)
