"""The server keeps one character, name and "met" for every browser on this machine"""
import server as s
from tests import Case


class Pal(Case):
    def test_keep(self):
        assert s.pal_json() == {}, "nothing kept yet"

        # two pages opened at the same time: the first one decides
        assert s.pal_save({"first": True, "character": "moon", "met": False}) == {"character": "moon"}
        assert s.pal_save({"first": True, "character": "star", "name": "Mochi"}) == {"character": "moon", "name": "Mochi"}

        # picked again, renamed, introduced
        assert s.pal_save({"character": "rock"})["character"] == "rock"
        assert s.pal_save({"name": "<b>Bean</b>\n"})["name"] == "bBean/b"
        assert s.pal_save({"name": ""})["name"] == "", "a name can be taken away again"
        assert s.pal_save({"met": True})["met"] is True
        assert s.pal_json() == {"character": "rock", "name": "", "met": True}, "kept on disk"

        # the language, once somebody picks one
        assert "lang" not in s.pal_json(), "until then the page follows the browser"
        assert s.pal_save({"lang": "en"})["lang"] == "en"

        # the speaker button
        assert "sound" not in s.pal_json(), "until then every browser keeps its own"
        assert s.pal_save({"sound": False})["sound"] is False

        # nothing odd gets in
        assert s.pal_save({"character": "../x", "other": 1, "lang": "xx", "sound": "yes"}) == {"character": "rock", "name": "", "met": True, "lang": "en", "sound": False}
        s.PAL.write_text("broken")
        assert s.pal_json() == {}, "a broken file counts as nothing kept"
