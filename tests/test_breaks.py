"""The break reminder follows the time picked in the settings, and the time to stop is said while a person still writes"""
from tests import Case
from tests.chrome_page import read_page


class Breaks(Case):
    def test_page(self):
        for lang in ("en", "th"):
            said = read_page(self, f"breaks.html?{lang}").split("END")[0].strip()
            self.assertEqual(said, "BREAKS-OK", "\n" + said)
