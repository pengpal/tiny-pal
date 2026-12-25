"""The speaker button goes round all sounds, alerts only and muted, and every browser on this machine follows"""
from tests import Case
from tests.chrome_page import read_page


class Sound(Case):
    def test_page(self):
        said = read_page(self, "sound.html").split("END")[0].strip()
        self.assertEqual(said, "SOUND-OK", "\n" + said)

    def test_what_is_played(self):
        for who in ("new", "used", "muted"):
            with self.subTest(who):
                said = read_page(self, f"sound-played.html?{who}").split("END")[0].strip()
                self.assertEqual(said, "PLAYED-OK", "\n" + said)
