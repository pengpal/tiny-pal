"""Waits say how far they are, and a server that does not answer once is not called gone"""
from tests import Case
from tests.chrome_page import read_page


class Away(Case):
    def test_page(self):
        said = read_page(self, "away.html").split("END")[0].strip()
        self.assertEqual(said, "AWAY-OK", "\n" + said)
