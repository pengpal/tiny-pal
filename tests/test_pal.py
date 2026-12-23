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

        # nothing odd gets in
        assert s.pal_save({"character": "../x", "other": 1}) == {"character": "rock", "name": "", "met": True}
        s.PAL.write_text("broken")
        assert s.pal_json() == {}, "a broken file counts as nothing kept"
