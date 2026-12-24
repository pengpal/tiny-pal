"""The chat, a job card and the settings panel never lie half under each other"""
from tests import Case
from tests.chrome_page import read_page


class Room(Case):
    def test_page(self):
        said = read_page(self, "room.html").split("END")[0].strip()
        self.assertEqual(said, "ROOM-OK", "\n" + said)
