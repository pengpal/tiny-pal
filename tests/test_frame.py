"""Every character stays inside its frame, and the frame clears the bubble in any window size

Runs tests/frame.html in Chrome without a window; skipped where there is no Chrome.
"""
import html
import os
import re
import shutil
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path

PAGE = Path(__file__).resolve().parent / "frame.html"
PLACES = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          r"C:\Program Files\Google\Chrome\Application\chrome.exe",
          r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"]


def chrome():
    named = os.environ.get("CHROME") or next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)
    return named or next((p for p in PLACES if Path(p).exists()), None)


class Frame(unittest.TestCase):
    def test_characters_fit(self):
        exe = chrome()
        if not exe:
            self.skipTest("no Chrome here")
        profile = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, profile, ignore_errors=True)  # Chrome may still hold a file on Windows
        run = subprocess.Popen([exe, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}", "--use-mock-keychain",
                                "--allow-file-access-from-files", "--virtual-time-budget=8000", "--window-size=1600,1200",
                                "--dump-dom", PAGE.as_uri()], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        # with a new profile Chrome prints the page and then stays open: read to the end of the page, then close it
        late = threading.Timer(90, run.kill)
        late.start()
        page = b""
        for line in run.stdout:
            page += line
            if b"</html>" in line:
                break
        late.cancel()
        run.kill()
        run.wait()
        run.stdout.close()
        out = re.search(r'<pre id="out">(.*?)</pre>', page.decode("utf-8", "replace"), re.S)
        self.assertTrue(out, "Chrome did not open the page")
        said = html.unescape(out[1]).split("FRAME-END")[0].strip()
        self.assertEqual(said, "FRAME-OK", "\n" + said)
