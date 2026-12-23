"""Every Thai text written in a page has its English beside it: data-en on the same tag, or a twin block marked lang="en\""""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web"
THAI = re.compile("[\u0e00-\u0e7f]")
SINGLE = {"meta", "link", "br", "img", "input", "path", "circle", "line", "hr"}
PAIRS = {"content": "data-en-content", "data-tip": "data-en-tip", "aria-label": "data-en-label", "data-sessions": "data-en-sessions"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.open, self.alone, self.blocks = [], [], {"th": 0, "en": 0}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag != "html" and a.get("lang") in self.blocks:
            self.blocks[a["lang"]] += 1
        self.alone += [f"{tag} {k}" for k, v in attrs if THAI.search(v or "") and k != "href" and PAIRS.get(k) not in a and not k.startswith("data-en")]
        self.alone += [f"{tag} {k}: Thai in the English" for k, v in attrs if k.startswith("data-en") and THAI.search(v or "")]
        if tag not in SINGLE:
            self.open.append((tag, a))

    def handle_endtag(self, tag):
        while self.open and self.open.pop()[0] != tag:
            pass

    def handle_data(self, text):
        if not THAI.search(text) or any(t in ("script", "style") for t, _ in self.open):
            return
        if "data-en" in self.open[-1][1] or any(t != "html" and a.get("lang") == "th" for t, a in self.open):
            return
        self.alone.append(text.strip()[:60])


class Language(unittest.TestCase):
    def test_pages(self):
        for name in ("index.html", "guide.html", "characters.html", "404.html"):
            page = Page()
            page.feed((WEB / name).read_text(encoding="utf-8"))
            self.assertEqual(page.alone, [], name)
            self.assertEqual(page.blocks["th"], page.blocks["en"], name)
