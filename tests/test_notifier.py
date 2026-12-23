"""The server sends a notification only for news that no open page could tell"""
import notifier
import server
from tests import Case

JOB = {"key": "a", "name": "Shop", "project": "shop", "state": "working", "waiting_for": None, "failed": "", "stuck": None,
       "context_full": False, "compact_pct": 0}


def status(**change):
    return {"people": [{**JOB, **change}], "conflicts": []}


NEVER = float("-inf")


class Notifier(Case):
    def test_no_page_open(self):
        w = notifier.Watch()
        assert w.look(status(state="waiting"), 1000, NEVER) == [], "what was there at the start is old news"
        assert w.look(status(), 1005, NEVER) == []
        assert w.look(status(state="waiting", waiting_for="approval"), 1010, NEVER) == [("Shop รอกดอนุญาต", "shop")]
        assert w.look(status(state="waiting", waiting_for="approval"), 1015, NEVER) == [], "told once"
        assert w.look(status(state="sleeping", failed="ชนลิมิต"), 1020, NEVER) == [("Shop หยุดกลางทาง ชนลิมิต", "shop")]

    def test_open_page_tells_it(self):
        w = notifier.Watch()
        w.look(status(), 1000, 999)
        assert w.look(status(state="waiting"), 1005, 1003) == []
        assert w.look(status(state="waiting"), 1010, 1007) == []           # the page has asked since: it told
        assert w.look(status(state="waiting"), 1200, 1007) == []           # so not again after it closes

    def test_page_closed_just_before(self):
        w = notifier.Watch()
        w.look(status(), 1000, 999)
        assert w.look(status(state="waiting"), 1005, 999) == []            # a hidden page may still come
        assert w.look(status(state="waiting"), 1080, 999) == [("Shop รอตอบ", "shop")]

    def test_answered_meanwhile(self):
        w = notifier.Watch()
        w.look(status(), 1000, 999)
        w.look(status(state="waiting"), 1005, 999)
        assert w.look(status(), 1080, 999) == []

    def test_conflict(self):
        w = notifier.Watch()
        w.look(status(), 1000, NEVER)
        clash = {**status(), "conflicts": [{"path": "/w/a.js", "file": "a.js", "names": ["Shop", "Blog"]}]}
        assert w.look(clash, 1005, NEVER) == [("แก้ a.js ชนกัน", "Shop กับ Blog")]

    def test_setting_is_kept(self):
        assert server.pal_save({"popup": True})["popup"] is True
        assert server.pal_save({"popup": "no"})["popup"] is True
        assert server.pal_save({"popup": False})["popup"] is False
