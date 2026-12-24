"""A chat answer types out after a short wait, and is whole at once for people who asked for less motion"""
from tests import Case
from tests.chrome_page import read_page


class Chat(Case):
    def check(self, page):
        said = read_page(self, page).split("END")[0].strip()
        self.assertEqual(said, "CHAT-OK", "\n" + said)

    def test_types_out(self):
        self.check("chat.html")

    def test_less_motion(self):
        self.check("chat.html?reduce")
