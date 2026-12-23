<div align="center">

# tiny-pal

**All your Claude Code jobs on one page. Know the moment one needs you.**

[![License: MIT](https://img.shields.io/badge/license-MIT-00B8D4)](LICENSE) ![Python 3.9 or newer](https://img.shields.io/badge/python-3.9%2B-00B8D4) ![No packages to install](https://img.shields.io/badge/dependencies-none-00B8D4)

[Install](#install) · [How to read it](#how-to-read-it) · [Settings](#settings) · [Updates](#updates) · [Uninstall](#uninstall) · [Privacy](#privacy) · [ภาษาไทย](README.th.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/main.webp">
  <img src="docs/teaser.webp" alt="A short clip: the character is blue while several jobs run, turns orange when one needs you, yellow when it is done and purple when nothing is running. Then the full page and the five characters" width="100%">
</picture>

</div>

<br>

You open a few Claude Code jobs, go do something else, and come back to find that one stopped long ago to ask you a question. P.A.L. (Personal Agent Lookout) watches them all and calls you when one needs you.

It reads the files Claude Code already keeps on your machine. It adds no hooks and doesn't change your Claude Code settings.

## Install

Paste this into Claude Code:

```text
Install tiny-pal on this machine by following https://raw.githubusercontent.com/pspapleng/tiny-pal/main/INSTALL.md
```

You need Python 3.9 or newer, and Claude Code on the same machine. The floating window needs Chrome or Edge. The same line also updates an existing install. To see the steps first, read [INSTALL.md](INSTALL.md), or [install it yourself](#install-it-yourself).

> [!NOTE]
> tiny-pal is new. So far it has been used for real only on macOS, with Claude Code in T3 Code and in the Claude desktop app. See [what has been tested](#what-has-been-tested).
>
> P.A.L. sees only Claude Code jobs that run on this machine. It doesn't show regular chats in the Claude app, Claude Code on the web (claude.ai/code), or other AI agents such as Codex or Cursor.
>
> The app speaks English and Thai. It follows your browser's language at first, and you can change it in settings.
>
> Best used on a desktop or laptop computer. The layout is made for a computer screen, not a phone.

## Features

### Shows what every job is doing

Each light circling P.A.L. is one job. Green is working, orange needs you, yellow just finished, and purple is resting. The list says what Claude is doing right now, such as the file it is editing.

### Calls you when a job needs you

P.A.L. turns orange and makes a sound when a job waits for you, is cut off by an error, runs one tool for over 10 minutes, or edits the same file as another job. It also tells you when a job finishes or is nearly out of context. You can turn on pop-ups too. When you close the page, the alerts stop.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/story-still.webp">
  <img src="docs/story.webp" alt="The character is blue while three jobs run. One job stops to ask a question, so it turns orange and shows a button. A click opens the job, and it turns blue again" width="100%">
</picture>

### Takes you to that job

One click opens it in T3 Code, the Claude desktop app or VS Code. If it can't be opened from there, P.A.L. tells you where it is.

### Floats above your other apps

Resize the window as you like. The largest size also lists your open jobs.

<img src="docs/floating.webp" alt="The floating window in three sizes: the largest one also lists the open jobs" width="100%">

### Shows the whole day on one page

Every open job, how long Claude has worked today, and a timeline for each project.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/main.webp">
  <img src="docs/main-moving.webp" alt="The main page: one job is waiting for an answer, so the character turns orange and shows a button that opens it" width="100%">
</picture>

### Answers questions about your jobs

Pick a question in the chat, such as which job to look at first or how many tokens you used today. The answers come from the data on your machine and use no tokens.

### Reminds you to take a break

After an hour of typing without a break, P.A.L. suggests a short rest. After 8 hours of AI work, it suggests stopping for the day.

## Meet the five

You get one at random the first time. Change it or give it a name in settings.

<div align="center">

<img src="docs/characters.webp" alt="The five characters: a nebula, a UFO, a moon, a star and a rock" width="100%">

**Nebby** the nebula · **Blip** the UFO · **Moonmoon** the moon · **Nova** the star · **Pebble** the space rock

</div>

## Install it yourself

```sh
git clone --filter=blob:none --sparse https://github.com/pspapleng/tiny-pal.git
cd tiny-pal
git sparse-checkout add web launchd
python3 server.py
```

This downloads only what the app needs, about 1 MB. The pictures on this page, the tests and the like stay on GitHub.

Then open http://pal.localhost:8743, or http://127.0.0.1:8743 if that doesn't load. Press Ctrl+C to stop the server.

### Start at login (macOS)

```sh
sh launchd/install.sh          # turn on; run it again if you move the folder
sh launchd/install.sh remove   # turn off
```

You don't need to keep a Terminal window open, and the server restarts by itself if it crashes.

<details>
<summary>If it doesn't start</summary>

- **Port 8743 is in use:** stop any server running in Terminal, then run the script again.
- **The page doesn't load:** if the folder is in Documents, Desktop or Downloads, macOS asks once whether python3 may open it. The server waits until you click Allow.
- **Still nothing:** look in `~/Library/Logs/tiny-pal.log`, or move the folder somewhere else, such as `~/tiny-pal`, and run the script again. macOS may stop background programs from reading Documents, Desktop, Downloads or iCloud.

</details>

## How to read it

Each orb circling the character is one job. The character takes the color of whatever needs you most.

| State | Orb | Character | What it means |
|---|---|---|---|
| Working | Green | Blue | Claude is busy |
| Needs you | Orange | Orange | Waiting for an answer or a permission click |
| Worth a look | Orange | Orange | A job was cut off by an error such as a usage limit, a tool has run for over 10 minutes, or two jobs edited the same file |
| Just finished | Yellow | Yellow | The turn ended |
| Resting | Purple | Purple | Open, with nothing to do |

- **Main page** `/` shows everything at a glance.
- **Floating window:** click the overlapping-windows icon at the top right of the main page.
- **Guide** `/guide` explains the character, sounds and limits.
- **In a terminal:** `python3 agent_log.py` prints the open jobs once.

## Settings

Sound, pop-ups, the language, the character and its name are in the page's settings. The rest is optional and goes in `config.json`.

<details>
<summary>Settings in config.json</summary>

Restart the server after changing the file. If a setting is misspelled or has the wrong kind of value, the main page says which one and tiny-pal uses the default.

```sh
cp config.example.json config.json
```

| Setting | Default | What it does |
|---|---|---|
| `workspace` | empty | The folder that holds your projects. Its first-level folders become the project names. When empty, a project is named after the folder the session runs in |
| `close_commands` | none | Your own commands or skills that close a job. It leaves the page until you type in it again. Without any, a job leaves when you close it in the app or terminal it runs in |
| `update` | `"manual"` | `"manual"` shows a button, `"auto"` installs new versions by itself, `"off"` never checks |
| `context_warn` | `80` | Warn when this percentage of the context is used |
| `context_windows` | none | Context size for the models you name, by the start of the name. tiny-pal already knows the usual sizes (1M or 200K), so set this only when one is wrong |
| `background_dirs` | `["~/.claude-mem"]` | Folders whose jobs are background work: no orb, no alerts, not counted in today's time |

An example. Keep only the lines you want to change; the rest stay at their defaults.

```json
{
  "workspace": "~/Projects",
  "close_commands": ["wrap-up"],
  "context_windows": {"claude-haiku-4": 150000},
  "update": "auto"
}
```

- Projects live in `~/Projects`, so a job in `~/Projects/bakery-site` shows up as "bakery-site".
- `/wrap-up`, a skill this person made, closes a job.
- Models whose name starts with `claude-haiku-4` count as full at 150,000 tokens. Other models keep their usual size.
- New versions install by themselves.

For models with a 1M window, tiny-pal uses `autoCompactWindow` from your Claude Code settings, or 400K if it isn't set.

</details>

## Updates

The server checks for a new [release](https://github.com/pspapleng/tiny-pal/releases) once an hour. When there is one, the page shows an update button (labelled "อัปเดต"). Click it, and the server switches to the new version and restarts.

<details>
<summary>When an update is skipped, and how to update by hand</summary>

The page tells you why it skipped an update. It happens when:

- tiny-pal wasn't installed with `git clone`
- a file in the folder has uncommitted changes, so your work is never overwritten
- the folder is on a branch other than `main`

To update by hand:

```sh
git fetch --tags
git checkout <latest tag>
```

Then restart the server. If it starts at login, use `launchctl kickstart -k gui/$(id -u)/com.tiny-pal.server`.

</details>

## Uninstall

Paste this into Claude Code:

```text
Uninstall tiny-pal from this machine by following https://raw.githubusercontent.com/pspapleng/tiny-pal/main/INSTALL.md
```

<details>
<summary>Uninstall it yourself</summary>

1. Stop the server. If it starts at login, run this in the tiny-pal folder. Do it before you delete the folder.

   ```sh
   sh launchd/install.sh remove
   ```

   If you started it in Terminal, press Ctrl+C there.

   If it runs in the background without starting at login, find it with the first command on macOS or Linux, then stop it with the number under PID:

   ```sh
   lsof -nP -iTCP:8743 -sTCP:LISTEN
   kill <PID>
   ```

   On Windows, end the `python` process that runs `server.py` in Task Manager.
2. Delete the tiny-pal folder. Your settings and the character's name are in it.
3. Delete the log if there is one: `~/Library/Logs/tiny-pal.log` or `/tmp/tiny-pal.log`

Your browser keeps the volume and pop-up settings until you clear the site data for `pal.localhost`. Claude Code and its logs stay as they are.

</details>

## Privacy

- **Read only.** tiny-pal reads files that Claude Code and the apps below already keep on your machine. It never edits or deletes them.
- **Your logs stay on your machine.** Only two things go online: the hourly check for new versions on GitHub, which you can turn off, and fonts from Google Fonts.
- **Only you can open it.** The server listens on 127.0.0.1, so other machines on your network can't reach it.

<details>
<summary>Which files it reads</summary>

| Where | What for |
|---|---|
| `~/.claude/sessions/` | Which sessions are open, and whether they are in the middle of a turn |
| `~/.claude/projects/` | What each session is doing, unanswered questions, subagents and background commands |
| T3 Code's database | Opening the right thread, and showing threads whose idle Claude process T3 has closed |
| The Claude desktop app's session list | Opening the right session, and showing sessions that are not archived after the app closes their process |

For the VS Code extension it reads nothing extra. The button opens the session's tab when only one VS Code window is open and it has that job's folder open.

</details>

## Limits

- **You answer in the job itself.** P.A.L. can't approve a permission or send a reply for you. Its button takes you to the job.
- **The page has to stay open.** Sounds and pop-ups come from the page, so closing it stops them.
- **The link to the Claude desktop app may break.** Anthropic doesn't document it, so an app update could change it.

## What has been tested

| How far | Where |
|---|---|
| **Used for real** | macOS, with Claude Code in T3 Code and in the Code tab of the Claude desktop app |
| **Automated tests only** | Windows and Linux |
| **Not tried yet** | Claude Code in the terminal, VS Code, JetBrains and other apps such as Orca · the floating window in Edge · the "waiting for permission" state with a real request · the update button with a real release |

If you use something that isn't in the first row, it may not work. Please [tell us how it went](https://github.com/pspapleng/tiny-pal/issues/new?template=tried.yml), whether it worked or not.

## Contributing

Ideas, bug reports and pull requests are welcome, in any language. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately as described in [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
