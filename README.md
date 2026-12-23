# tiny-pal

[ภาษาไทย](README.th.md)

![The main page: one job is waiting for an answer, so the character turns orange and shows a button that opens it](docs/main.png)

P.A.L. (Personal Agent Lookout) is a small helper at the side of your screen. It tells you what every Claude Code session on your machine is doing: which jobs are waiting for an answer, which need a permission click, which just finished, and which have been stuck for a while. It appears as a hologram character on a projector base, and each job is an orb of light circling it.

The app's screens and the character's lines are in Thai for now.

## Requirements

- Python 3 (no extra packages)
- Claude Code, in use on the same machine
- Chrome or Edge if you want P.A.L. to float on top of other windows (other browsers can open the page, but can't float it)

## Let Claude install it

Paste this into Claude Code. Claude checks your machine, installs tiny-pal, starts the server, and opens the guide. The steps it follows are in [INSTALL.md](INSTALL.md).

```text
Install tiny-pal on this machine by following https://raw.githubusercontent.com/pspapleng/tiny-pal/main/INSTALL.md
```

The same line also updates an existing install.

## Install it yourself

```sh
git clone https://github.com/pspapleng/tiny-pal.git
cd tiny-pal
python3 server.py
```

Then open http://pal.localhost:8743 (or http://127.0.0.1:8743).

- **Main page** `/`: every job at a glance, with the job list, today's working time, and a timeline.
- **Floating window**: click the overlapping-windows icon at the top right of the main page. P.A.L. moves into a small window that stays on top of every app. Drag its edges to resize it.
- **Guide** `/guide`: how to read the character, sounds, notifications, and limits (in Thai).

Press Ctrl+C to stop the server.

### Start at login (macOS)

This uses macOS launchd, so you don't need to keep a Terminal window open. If the server crashes, it restarts by itself.

```sh
sh launchd/install.sh          # install; run it again if you move the folder
sh launchd/install.sh remove   # remove; go back to starting it in Terminal
```

- Stop any server running in Terminal first, or the script will report that port 8743 is in use.
- If the folder is in Documents, Desktop, or Downloads, macOS asks the first time whether python3 may access it. Click Allow. The server hangs until someone does.
- The log is at `~/Library/Logs/tiny-pal.log`.
- To update by hand, run `git pull`, then `launchctl kickstart -k gui/$(id -u)/com.tiny-pal.server` to restart the server.
- macOS may stop background programs from reading files in Documents, Desktop, Downloads, or iCloud. If the page doesn't load, check the log, or move the folder somewhere else, such as `~/tiny-pal`, and run the script again.

`python3 agent_log.py` prints the open jobs once in the terminal.

## The characters

![The five characters: a nebula, a UFO, a moon, a star and a rock](docs/characters.png)

You get one of five at random the first time, and you can change it in settings. The color tells you the state: blue is working, orange needs you, yellow just finished, purple is resting.

## What it reads

The data comes from files Claude Code already writes on your machine. tiny-pal only reads them. It never edits or deletes them, and it never sends log data anywhere.
Two things do go out to the internet: an hourly check for new versions on GitHub (you can turn it off, see [Updates](#updates)), and the web pages loading fonts from Google Fonts.

- `~/.claude/sessions/<pid>.json` shows which sessions are open and whether they are in the middle of a turn.
- `~/.claude/projects/` (the logs) shows what each session is doing, whether it has an unanswered question, whether it has subagents, and whether a command is still running in the background.
- If you have T3 Code, tiny-pal also reads its database (read-only) to match jobs to threads. The button for answering a job opens its thread, and threads whose idle Claude process T3 has closed still show as resting jobs.
- If you use the Code tab in the Claude desktop app, tiny-pal reads the app's session list (read-only). The answer button opens that session in the app, and sessions that are not archived still show as resting jobs after the app closes their Claude process.
- If you use the VS Code extension, the answer button opens that session's tab, as long as only one VS Code window is open and it has that job's folder open.

The server listens only on 127.0.0.1, so other machines on your network can't open it.

## What has been tested

Tested on a Mac with Claude Code in the terminal, in T3 Code, and in the Code tab of the Claude desktop app.

The code for these is written, but we haven't tried them for real, so we can't promise they work:

- Windows and Linux
- VS Code, including the answer button that opens a VS Code tab
- JetBrains and other apps such as Orca
- The floating window in Edge (tested in Chrome)
- The "waiting for permission" status: no real request came up during testing
- The update button: tested against a mock repo, not yet with a real GitHub release

If you use any of these, please tell us how it went in [Issues](https://github.com/pspapleng/tiny-pal/issues), whether it worked or not.

## Settings (optional)

```sh
cp config.example.json config.json
```

- `workspace`: the folder that holds your projects. If set, project names in today's summary are the first-level folders under it. If not, the name of the folder each session works in is used.
- `close_commands`: commands or skills that mean a job is closed. After one runs and the turn ends, the job leaves the screen until you type in the same thread again.
- `context_window`: context size for models that don't get 1M (default 200000). For models that do, if `autoCompactWindow` isn't set in your Claude Code settings, tiny-pal assumes compaction at 400K, Claude Code's default.
- `context_windows`: context size per model, keyed by the start of the model name, such as `{"claude-haiku-4": 200000}`. Use it when the list in the code is wrong.
- `background_dirs`: folders whose jobs count as background work (default `["~/.claude-mem"]`). They get no orb and no alerts, and don't count toward today's time. Jobs that scripts start in dontAsk mode already count as background work.
- `context_warn`: the percentage of context used at which to warn that it is nearly full.
- `update`: what to do when there is a new release. `"manual"` (default) shows a button, `"auto"` updates and restarts the server by itself, and `"off"` never checks.

## Updates

The server checks this repo's latest GitHub release once an hour. Only published releases count, not drafts or pre-releases.
When there is a new version, the P.A.L. page shows an update button (labelled "อัปเดต"). Click it and the server switches to that release's code (`git checkout <tag>`) and restarts, and the page reloads itself.

The update is skipped, with the reason shown on the page, if:

- tiny-pal wasn't installed with `git clone`
- there are uncommitted changes in the folder (your work is never overwritten)
- the folder is on a branch other than `main` (someone is developing in it)

To update in a terminal, run `git fetch --tags`, then `git checkout <latest tag>`, then restart the server. If you installed with launchd, restart it with `launchctl kickstart -k gui/$(id -u)/com.tiny-pal.server`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to run, test and change it, [SECURITY.md](SECURITY.md) for reporting a security problem privately, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## Files

- `updater.py`: checks for and installs new releases
- `server.py`: serves the web pages and data (`/api/status` for open jobs, `/api/today` for today's summary)
- `agent_log.py`: reads the logs
- `launchd/`: starts the server at login on macOS
- `tests/`: the tests, run with `python3 -m unittest`
- `web/`: the web pages
  - `tiny-pal.js`: orbs, cards, and moods
  - `bodies.js`: the five characters
  - `qa.js`: questions and answers in the chat window
  - `voice.js`: sound, settings, and the chat window
  - `float.js`: the floating window

## License

[MIT](LICENSE)
