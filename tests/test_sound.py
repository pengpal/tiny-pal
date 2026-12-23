"""The speaker button turns the sound off with one press, and every browser on this machine follows"""
from tests import Case
from tests.chrome_page import read_page


class Sound(Case):
    def test_page(self):
        said = read_page(self, "sound.html").split("END")[0].strip()
        self.assertEqual(said, "SOUND-OK", "\n" + said)
