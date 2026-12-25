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
        for mode in ("alerts", "off", "all"):
            kept = s.pal_save({"soundMode": mode})
            assert kept["soundMode"] == mode and kept["sound"] is (mode != "off")
        s.pal_save({"soundMode": "alerts"})
        assert s.pal_save({"first": True, "soundMode": "all", "sound": True})["soundMode"] == "alerts", "a pick stays"
        assert s.pal_save({"sound": True})["soundMode"] == "all", "a tab running an older version only knows on and off"
        assert s.pal_save({"sound": False})["soundMode"] == "off"

        # the break times
        assert s.pal_save({"breakEvery": 90, "stopAt": "23:00"})["stopAt"] == "23:00"
        for odd in ({"breakEvery": 7}, {"breakEvery": True}, {"breakEvery": "30"}, {"stopAt": "25:00"}, {"stopAt": "23:00\n"}, {"stopAt": 5}):
            assert s.pal_save(odd)["breakEvery"] == 90 and s.pal_save(odd)["stopAt"] == "23:00", odd
        assert s.pal_save({"stopAt": "8h"})["stopAt"] == "8h"
        kept = s.pal_save({"breakEvery": 0, "stopAt": ""})
        assert kept["breakEvery"] == 0 and kept["stopAt"] == "", "both can be turned off"

        # nothing odd gets in
        assert s.pal_save({"character": "../x", "other": 1, "lang": "xx", "sound": "yes", "soundMode": "loud"}) == {"character": "rock", "name": "", "met": True, "lang": "en", "sound": False, "soundMode": "off", "breakEvery": 0, "stopAt": ""}
        s.PAL.write_text("broken")
        assert s.pal_json() == {}, "a broken file counts as nothing kept"
