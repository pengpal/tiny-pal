"""Mac notifications while no tiny-pal page is open.

An open page shows its own pop-ups (web/voice.js). Once it is closed nobody would hear about a waiting job, so the
server watches too and sends the same news itself, when pop-ups are on in the page's settings.
macOS only for now. Such a notification cannot open the job when clicked.
"""
import subprocess
import sys
import threading
import time
import traceback

EVERY = 5       # seconds between looks
AWAY_SEC = 75   # no page has asked for this long = none is open (Chrome slows a hidden tab down to once a minute)

_last_page = float("-inf")


def page_seen():
    """a page asked for the jobs: it tells the person itself"""
    global _last_page
    _last_page = time.monotonic()


def show(title, body):
    if sys.platform != "darwin":
        return
    script = ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run"]
    subprocess.run(["osascript", *script, title[:80], body[:200]], check=False)


def topics(status):
    """what needs a person now: {id: (title, body)}. An id that was not there at the last look is news"""
    out = {}
    for p in status["people"]:
        key, body = p["key"], p["project"]
        if p["state"] == "waiting":
            out[key, "waiting"] = (f"{p['name']} {'รอกดอนุญาต' if p['waiting_for'] == 'approval' else 'รอตอบ'}", body)
        if p["failed"]:
            out[key, "failed"] = (f"{p['name']} หยุดกลางทาง {p['failed']}", body)
        if p["stuck"]:
            out[key, "stuck"] = (f"{p['name']} ติดอยู่นาน", p["stuck"])
        if p["context_full"]:
            out[key, "full"] = (f"{p['name']} ความจำใกล้เต็ม {p['compact_pct']}%", body)
    for c in status["conflicts"]:
        out[c["path"], "conflict"] = (f"แก้ {c['file']} ชนกัน", " กับ ".join(c["names"]))
    return out


class Watch:
    """news waits until it is clear that no page is there to tell it"""

    def __init__(self):
        self.known = None    # topics at the last look; None = first look, all of it is old news
        self.pending = {}    # id -> when it was first seen

    def look(self, status, now, last_page):
        """the notifications to send now"""
        current = topics(status)
        if self.known is not None:
            for k in current.keys() - self.known:
                self.pending[k] = now
        self.known = set(current)
        # over already, or a page has been here since and told it
        self.pending = {k: t for k, t in self.pending.items() if k in current and last_page <= t}
        if now - last_page < AWAY_SEC:
            return []
        send = [current[k] for k in self.pending]
        self.pending = {}
        return send


def start(status, wanted):
    """watch in the background: `status` gives the jobs, `wanted` whether pop-ups are on"""
    if sys.platform != "darwin":
        return

    def loop():
        watch = Watch()
        while True:
            try:
                if wanted():
                    for title, body in watch.look(status(), time.monotonic(), _last_page):
                        show(title, body)
                else:
                    watch = Watch()  # turned on later: only what happens from then on is news
            except Exception:
                traceback.print_exc()
            time.sleep(EVERY)

    threading.Thread(target=loop, daemon=True, name="notifier").start()
