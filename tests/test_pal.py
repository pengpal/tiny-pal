"""The server keeps one character, name and "met" for every browser on this machine"""
import json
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

        # the rest of the settings
        kept = s.pal_save({"volume": .5, "popups": True, "autoFloat": True, "timelineAll": True, "timelineRange": 6, "calm": True})
        assert [kept[k] for k in ("volume", "popups", "autoFloat", "timelineAll", "timelineRange", "calm")] == [.5, True, True, True, 6, True]
        assert s.pal_save({"volume": 2, "popups": 1, "autoFloat": "yes", "timelineAll": 0, "timelineRange": 5, "calm": 1}) == kept
        assert s.pal_save({"volume": True}) == kept
        assert s.pal_save({"first": True, "volume": .1, "timelineRange": 24}) == kept, "a pick stays"

        # pins: only what changed is sent, so pages do not undo each other's
        assert s.pal_save({"pins": {"a": True}})["pins"] == ["a"]
        assert s.pal_save({"first": True, "pins": {"b": True, "a": True}})["pins"] == ["a", "b"], "from two browsers, put together"
        assert s.pal_save({"pins": {"a": False, "c": True, "x" * 81: True, "d": "yes"}})["pins"] == ["b", "c"]
        assert s.pal_save({"pins": ["z"]})["pins"] == ["b", "c"]
        assert len(s.pal_save({"pins": {str(n): True for n in range(60)}})["pins"]) == 50
        s.PAL.write_text(json.dumps({k: v for k, v in s.pal_json().items() if k not in ("volume", "popups", "autoFloat", "timelineAll", "timelineRange", "calm", "pins")}))

        # nothing odd gets in
        assert s.pal_save({"character": "../x", "other": 1, "lang": "xx", "sound": "yes", "soundMode": "loud"}) == {"character": "rock", "name": "", "met": True, "lang": "en", "sound": False, "soundMode": "off", "breakEvery": 0, "stopAt": ""}
        s.PAL.write_text("broken")
        assert s.pal_json() == {}, "a broken file counts as nothing kept"

    def test_one_pop_up(self):
        s._told.clear(); s._looking.clear()
        assert s.may_tell("wait a", "one"), "the first page shows it"
        assert not s.may_tell("wait a", "two"), "the second does not"
        assert s.may_tell("wait a", "one"), "again in the same page: it happened again"
        assert s.may_tell("stuck a", "two"), "another event"
        s.looking("one")
        assert not s.may_tell("wait b", "two"), "a person is looking at the other page"
        s._looking["one"] -= s.LOOKING_SEC
        assert s.may_tell("wait b", "two")
        s._told["wait b"] = ("two", s._told["wait b"][1] - s.TOLD_SEC)
        assert s.may_tell("wait b", "one"), "long ago: the page that told it may be closed"
