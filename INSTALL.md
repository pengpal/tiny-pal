# Installing or uninstalling tiny-pal (instructions for an AI agent)

A person pasted a one-line request asking you to install or uninstall tiny-pal. To install or update, follow the steps below in order. To uninstall, go to [Uninstall](#uninstall) and skip the rest. If a step fails, stop and tell them what failed and what you saw.

tiny-pal is a small web page that runs on this machine and shows what every Claude Code session here is doing. It reads files under `~/.claude/` and never writes to them. The server listens on 127.0.0.1 only.

## Rules

- Do not edit, move or delete anything under `~/.claude/`.
- Do not install packages. tiny-pal uses Python's standard library only.
- Ask before stopping any process you did not start.

## Install or update

1. **Check where Claude Code runs.** tiny-pal needs Claude Code running on this machine. If you are running in the cloud (for example claude.ai/code), stop and tell the person tiny-pal can't see cloud sessions.

2. **Check Python 3.** Run `python3 --version` (on Windows, `python --version`). If it's missing, tell the person how to install it for their OS and stop.

3. **Pick the folder.** Ask the person where to put tiny-pal. If they don't care, use `~/tiny-pal`.
   - If the folder already has tiny-pal, this is an update. If `git status` shows local edits to tracked files, stop and ask the person first. Otherwise run `git fetch --tags --force origin` there, do the checkout below (with no tags yet: `git checkout main && git pull --ff-only`), then restart the server: `launchctl kickstart -k gui/$(id -u)/com.tiny-pal.server` if it runs under launchd (`launchctl print gui/$(id -u)/com.tiny-pal.server` succeeds), otherwise stop the old one and go to step 5.
   - Otherwise download only what the app needs (about 1 MB; the README's pictures and the tests stay on GitHub): run `git clone --filter=blob:none --sparse https://github.com/pengpal/tiny-pal.git <folder>`, then `git -C <folder> sparse-checkout add web launchd`. If git is too old for either command, delete the folder that clone just made, if any, and run `git clone https://github.com/pengpal/tiny-pal.git <folder>`.
   - Then check out the latest release, not `main`: find the newest tag with `git -C <folder> tag --sort=-v:refname --list 'v*' | head -1` and run `git -C <folder> checkout <tag>`. If there are no tags yet, stay on `main`.

4. **Check the data folders.** Confirm `~/.claude/projects/` and `~/.claude/sessions/` exist. If `sessions/` is missing, warn the person that their Claude Code version or app may not write it, and orbs may not appear.

5. **Start the server in the background**, so it keeps running after this chat ends.
   - macOS: ask the person whether tiny-pal should start by itself at login. If yes, run `sh <folder>/launchd/install.sh` (it registers a launchd agent, starts it, and restarts it if it stops; the log is `~/Library/Logs/tiny-pal.log`). If the folder is under Documents, Desktop or Downloads, tell the person first that macOS will ask once whether python3 may open that folder and they must click Allow; until they do, the server hangs. If no, or if it prints that it can't read the folder, use the Linux line.
   - Linux (not tried by the authors yet; tell the person): `cd <folder> && nohup python3 server.py > /tmp/tiny-pal.log 2>&1 &`
   - Windows: the authors have not tried tiny-pal on Windows. Tell the person, and start it only if they are happy to try it, with PowerShell: `Start-Process python -ArgumentList server.py -WorkingDirectory <folder> -WindowStyle Hidden`
   - If port 8743 is already in use, show which process holds it. If it's an older tiny-pal, ask before stopping it.

6. **Check that it works.** `curl -s http://127.0.0.1:8743/api/status` should return JSON. If not, show the last lines of `/tmp/tiny-pal.log`.

7. **Open the main page** at http://pal.localhost:8743 in the person's browser. The character introduces itself there. If `pal.localhost` does not open, use http://127.0.0.1:8743.

## Tell the person (a few lines, in their language)

- The main page: http://pal.localhost:8743, a view of every job. The float button (overlapping windows icon, top right) moves the character into a small window that stays above other apps (Chrome and Edge).
- The guide: http://pal.localhost:8743/guide shows what the colors mean and how to use the rest. It is also in the page's settings.
- How to stop the server: the PID, and the command to stop it.
- With launchd: it starts at login by itself; `sh launchd/install.sh remove` turns that off. Without it: the server does not start again after a restart, so give the one command that starts it again.
- tiny-pal checks GitHub for a new release once an hour and shows an "update" button. The page's settings can change this, and so can `"update"` in `config.json`: setting it to `"auto"` installs new releases on its own, and `"off"` stops the check.
- P.A.L. sees only Claude Code jobs that run on this machine. It doesn't show regular chats in the Claude app, Claude Code on the web (claude.ai/code), or other AI agents such as Codex or Cursor.
- Settings are optional. `config.example.json` lists them. To use them, copy it to `config.json` and restart the server.
- tiny-pal has been tested with Claude Code in T3 Code and in the Code tab of the Claude desktop app (on a Mac). The authors have not tried these, so nothing is guaranteed there: Claude Code in the terminal, Windows, Linux, VS Code, JetBrains, other apps (for example Orca), the floating window in Edge, and the "waiting for permission" state with a real request. Tell the person which of these apply to them, and invite them to try and report what works and what doesn't at https://github.com/pengpal/tiny-pal/issues/new?template=tried.yml
- How to uninstall: paste "Uninstall tiny-pal from this machine by following https://raw.githubusercontent.com/pengpal/tiny-pal/main/INSTALL.md".

## Uninstall

The rules above still apply: leave everything under `~/.claude/` alone.

1. **Find the folder.** On macOS, `launchctl print gui/$(id -u)/com.tiny-pal.server` shows it as `working directory` if tiny-pal starts at login. Otherwise look at the process listening on port 8743, then at `~/tiny-pal`. If you still can't find it, ask the person. Check that it is tiny-pal: it has `server.py`, `agent_log.py` and `launchd/install.sh`.

2. **Show what will be deleted, and ask.** List the folder's full path and the log file from step 5. The folder also holds the person's settings (`config.json`), the character's name (`pal.json`), and the summaries of past days (`days.json`), which can't be made again once Claude Code has deleted the logs. If `git status --short` shows local edits, or `git log --branches --not --remotes --oneline` shows commits that are not on GitHub, say so. Wait for a yes.

3. **Stop the server, before deleting the folder.**
   - macOS, if it starts at login: `sh <folder>/launchd/install.sh remove`. If the folder is already gone: `launchctl bootout gui/$(id -u)/com.tiny-pal.server; rm -f ~/Library/LaunchAgents/com.tiny-pal.server.plist`.
   - Otherwise stop the process on port 8743, after checking that it is `server.py` from that folder.

4. **Delete the folder** the person agreed to, and nothing around it.

5. **Delete the log**, if there is one: `~/Library/Logs/tiny-pal.log` or `/tmp/tiny-pal.log`.

6. **Check.** Nothing should be listening on port 8743. Then tell the person, in their language, what you removed, and that the browser keeps the volume and pop-up settings until they clear the site data for `pal.localhost`.
