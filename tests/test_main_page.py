"""The panels of the main page: when a list fades, signs on one line, the rows of the timeline and of Latest;
and the first visit's styles stay off the rest of the page"""
import re
from pathlib import Path

from tests import Case
from tests.chrome_page import read_page


class MainPage(Case):
    def test_page(self):
        said = read_page(self, "main-page.html").split("END")[0].strip()
        self.assertEqual(said, "MAIN-OK", "\n" + said)

    def test_first_visit_styles_stay_there(self):
        """meet.css is loaded with the main page, so a bare name such as .start would style the page's own parts"""
        web = Path(__file__).resolve().parent.parent / "web"
        read = lambda name: re.sub(r"/\*.*?\*/", "", (web / name).read_text(encoding="utf-8"), flags=re.S)
        moves = lambda css: re.findall(r"@keyframes\s+([\w-]+)", css)
        meet = read("meet.css")
        shared = set(moves(meet)) & set(moves(read("tiny-pal.css")) + moves(read("index.html")))
        self.assertFalse(shared, "the later @keyframes of the same name wins on the whole page")
        rules = re.sub(r"@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}", "", meet)
        lists = [m.strip() for m in re.findall(r"([^{};]+)\{", rules) if not m.strip().startswith("@")]
        self.assertGreater(len(lists), 50)
        for selector in (s.strip() for names in lists for s in re.split(r",(?![^(]*\))", names)):
            self.assertRegex(re.sub(r":not\([^)]*\)", "", selector), r"\.(meet|first-visit|arriving|opening)\b", selector)
