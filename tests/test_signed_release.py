"""An update is installed only when its tag is signed by a key the installed version already knows"""
import os
import subprocess
from pathlib import Path

import updater
from tests import Case


class SignedRelease(Case):
    def setUp(self):
        super().setUp()
        env = {"GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
        before = {k: os.environ.get(k) for k in env}
        os.environ.update(env)
        self.addCleanup(lambda: [os.environ.pop(k) if v is None else os.environ.update({k: v}) for k, v in before.items()])
        self.origin, self.here = self.tmp / "origin", self.tmp / "here"
        self.origin.mkdir()
        self.git("init", "-q", "-b", "main")
        for name in ("ours", "theirs"):
            # through git, which finds the ssh-keygen that Git for Windows brings along
            self.git("-c", f"alias.key=!ssh-keygen -q -t ed25519 -N '' -C test -f ../{name}", "key")
        self.signers("ours")
        self.commit("one")
        self.sign("v1.0.0")
        self.old = self.git("rev-parse", "HEAD")
        subprocess.run(["git", "clone", "-q", str(self.origin), str(self.here)], check=True, capture_output=True)
        self.git("checkout", "-q", "v1.0.0", cwd=self.here)
        self.new = self.commit("two")
        updater.ROOT, updater.SIGNERS = self.here, self.here / "release-signers"
        updater.state = dict(updater.state, step=None, failed=None)
        self.restarts = []
        updater.restart = lambda: None
        real = updater.threading
        updater.threading = type("T", (), {"Timer": lambda *a: type("S", (), {"start": lambda s: self.restarts.append(1)})(), "Lock": real.Lock})

    def git(self, *args, cwd=None):
        r = subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "gpg.format=ssh", *args],
                           cwd=cwd or self.origin, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.strip()

    def signers(self, name):
        key = (self.tmp / f"{name}.pub").read_text(encoding="utf-8")
        (self.origin / "release-signers").write_text(f'release namespaces="git" {key}', encoding="utf-8")

    def commit(self, text):
        (self.origin / "file").write_text(text, encoding="utf-8")
        self.git("add", ".")
        self.git("commit", "-q", "-m", text)
        return self.git("rev-parse", "HEAD")

    def sign(self, tag, key="ours", at="HEAD"):
        self.git("-c", f"user.signingkey={(self.tmp / key).as_posix()}", "tag", "-s", tag, "-m", tag, at)

    def head(self):
        return self.git("rev-parse", "HEAD", cwd=self.here)

    def refused(self, tag, why="signature"):
        at = self.head()
        self.assertEqual((updater.apply(tag) or {}).get("why"), why)
        self.assertEqual((self.head(), self.restarts), (at, []), "nothing changed")

    def test_ours(self):
        self.sign("v1.1.0")
        self.assertIsNone(updater.apply("v1.1.0"))
        self.assertEqual((self.head(), self.restarts), (self.new, [1]))
        self.assertEqual(updater.current_tag(), "v1.1.0", "the page waits for this")

    def test_not_signed(self):
        self.git("tag", "v1.1.0")
        self.git("tag", "-a", "v1.2.0", "-m", "x")
        self.refused("v1.1.0")
        self.refused("v1.2.0")
        self.refused("v1.3.0")  # no such tag

    def test_another_key(self):
        self.sign("v1.1.0", "theirs")
        self.refused("v1.1.0")

    def test_release_brings_its_own_key(self):
        self.signers("theirs")
        self.commit("three")
        self.sign("v1.1.0", "theirs")
        self.refused("v1.1.0")

    def test_signed_tag_under_another_number(self):
        self.sign("v1.1.0")
        self.git("update-ref", "refs/tags/v9.0.0", self.git("rev-parse", "refs/tags/v1.1.0"))
        self.refused("v9.0.0")

    def test_never_back(self):
        self.sign("v1.1.0")
        self.assertIsNone(updater.apply("v1.1.0"))
        self.restarts.clear()
        updater.state["step"] = None  # as after the restart
        self.refused("v1.0.0", "none")

    def test_one_at_a_time(self):
        self.sign("v1.1.0")
        steps, real = [], updater._git

        def git(*a):
            steps.append(updater.state["step"])
            if len(steps) == 1:
                self.assertEqual(updater.apply("v1.1.0")["why"], "busy", "another page pressed it too")
                self.assertEqual(updater.state["step"], "download", "and the first goes on")
            return real(*a)
        updater._git = git
        self.assertIsNone(updater.apply("v1.1.0"))
        self.assertEqual(list(dict.fromkeys(steps)), ["download", "check"])
        self.assertEqual((updater.state["step"], self.restarts), ("restart", [1]))
        self.assertEqual(updater.apply("v1.1.0")["why"], "busy", "the restart is on its way")

    def test_failure_is_kept_for_the_page(self):
        self.refused("v1.3.0")
        self.assertEqual((updater.public()["failed"]["why"], updater.public()["step"]), ("signature", None))
        self.sign("v1.1.0")
        self.assertIsNone(updater.apply("v1.1.0"), "a new try is allowed")
        self.assertIsNone(updater.public()["failed"])

    def test_restart_that_fails(self):
        def broken():
            raise OSError("no python3")
        updater.restart = broken
        updater.state["step"] = "restart"
        updater._restart()
        self.assertEqual((updater.state["step"], updater.state["failed"]["why"]), (None, "restart"))

    def test_no_key_file(self):
        self.sign("v1.1.0")
        updater.SIGNERS = self.tmp / "nothing"
        self.refused("v1.1.0")

    def test_the_real_key_file(self):
        """a broken or missing file would stop every update"""
        text = (Path(updater.__file__).parent / "release-signers").read_text(encoding="utf-8")
        self.assertRegex(text, r'\A(\S+ namespaces="git" ssh-ed25519 [A-Za-z0-9+/=]+\n)+\Z')

    def test_cannot_check(self):
        self.sign("v1.1.0")
        real = updater._git
        updater._git = lambda *a: (0, "git version 2.30.2", "") if a == ("--version",) else real(*a)
        self.refused("v1.1.0", "old-git")
        updater._git = lambda *a: (1, "", "error: cannot run ssh-keygen: No such file or directory") if "verify-tag" in a else real(*a)
        self.refused("v1.1.0", "no-ssh")
