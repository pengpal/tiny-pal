"""The panels of the main page: when a list fades, signs on one line, and the rows of the timeline"""
from tests import Case
from tests.chrome_page import read_page


class MainPage(Case):
    def test_page(self):
        said = read_page(self, "main-page.html").split("END")[0].strip()
        self.assertEqual(said, "MAIN-OK", "\n" + said)
