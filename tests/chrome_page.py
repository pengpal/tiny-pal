"""Open a page from this folder in Chrome without a window and read its <pre id="out">; skipped where there is no Chrome"""
import html
import os
import re
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

PLACES = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          r"C:\Program Files\Google\Chrome\Application\chrome.exe",
          r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"]


def chrome():
    named = os.environ.get("CHROME") or next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)
    return named or next((p for p in PLACES if Path(p).exists()), None)


def read_page(case, name):
    """what the page wrote, for the unittest case that asks; name may end with ?words the page reads"""
    name, _, query = name.partition("?")
    exe = chrome()
    if not exe:
        case.skipTest("no Chrome here")
    profile = tempfile.mkdtemp()
    case.addCleanup(shutil.rmtree, profile, ignore_errors=True)  # Chrome may still hold a file on Windows
    run = subprocess.Popen([exe, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}", "--use-mock-keychain",
                            "--allow-file-access-from-files", "--virtual-time-budget=60000", "--window-size=1600,1200",
                            "--dump-dom", (Path(__file__).resolve().parent / name).as_uri() + (f"?{query}" if query else "")], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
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
    case.assertTrue(out, "Chrome did not open the page")
    return html.unescape(out[1])
