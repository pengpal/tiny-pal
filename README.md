<div align="center">

<img src="web/favicon.svg" alt="" width="112">

# tiny-pal

All your Claude Code jobs on one page. Know the moment one needs you.

`Python 3.9+` `No packages to install` `MIT`

[Install](#install) · [How to use it](#how-to-use-it) · [Settings](#settings) · [Updates](#updates) · [Uninstall](#uninstall) · [Privacy](#privacy) · [ภาษาไทย](README.th.md)

</div>

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/main.webp">
  <img src="docs/teaser.webp" alt="A short clip: the character is blue while several jobs run, turns orange when one needs you, yellow when it is done and purple when nothing is running. Then the full page and the five characters" width="100%">
</picture>
</p>

You start a few Claude Code jobs, switch to something else, and come back to find that one stopped long ago to ask you a question. tiny-pal puts all your jobs on one page and alerts you when one stops to wait. The character on the page is P.A.L., short for Personal Agent Lookout.

It reads the files Claude Code already keeps on your machine. It adds no hooks and doesn't change your Claude Code settings.

## Install

Paste this into Claude Code:

```text
Install tiny-pal on this machine by following https://raw.githubusercontent.com/pengpal/tiny-pal/main/INSTALL.md
```

You need Python 3.9 or newer, and Chrome or Edge for the floating window. Paste the same line again to update. [INSTALL.md](INSTALL.md) shows what Claude will do.

<details>
<summary>Install it yourself</summary>

```sh
git clone --filter=blob:none --sparse https://github.com/pengpal/tiny-pal.git
cd tiny-pal
git sparse-checkout add web launchd
git checkout -q $(git tag --sort=-v:refname --list 'v*' | head -1)
python3 server.py
```

This gives you the latest release and downloads only what the app needs, about 1 MB. The pictures on this page, the tests and the like stay on GitHub.

Then open http://pal.localhost:8743, or http://127.0.0.1:8743 if that doesn't load. Press Ctrl+C to stop the server.

**Start at login (macOS)**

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

</details>

> [!NOTE]
> So far tiny-pal has been used for real only on macOS, with T3 Code and the Claude desktop app. [See what has been tested](#what-has-been-tested).
>
> It sees only Claude Code jobs on this machine, not regular Claude chats, Claude Code on the web or other AI agents.

## Features

### All your jobs on one page

See at a glance which jobs are working, waiting or done.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/main.webp">
  <img src="docs/play.webp" alt="A short clip of the main page: the character projects the file Claude is reading, a click on a light opens that job's card, the timeline slides open to show every project, the chat answers which job to look at first, and the character talks when tapped" width="100%">
</picture>

Click a light to see what that job is doing.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/light-still.webp">
  <img src="docs/light.webp" alt="A click on one of the lights around the character opens a card with that job's name, what it is doing and how full its context is" width="100%">
</picture>

The timeline shows which projects Claude worked on today, and when. If there are many, press the button to see them all. Click a project's name to see each job, and use the arrows beside Today to look at past days.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/timeline-still.webp">
  <img src="docs/timeline.webp" alt="Today's timeline slides open to show every project, and a click on a bar opens the card of that job" width="100%">
</picture>

Want less on the page? The first button at the top right hides the panels, and leaves the character and one line with your open jobs.

### Alerts when a job stops to wait

You hear a sound and the character turns orange. One click takes you to the job.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/story-still.webp">
  <img src="docs/story.webp" alt="The character is blue while three jobs run. One job stops to ask a question, so it turns orange and shows a button. A click opens the job, and it turns blue again" width="100%">
</picture>

### A floating window

Keep it in a corner of your screen, on top of your other apps.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/float-still.webp">
  <img src="docs/float.webp" alt="A click on the button at the top right moves the character into a small floating window at the corner. It turns orange when a job needs a reply, then a click on Bring back returns it to the page" width="100%">
</picture>

You can resize it. Make it large and it also lists your open jobs.

<img src="docs/floating.webp" alt="The floating window in three sizes: the largest one also lists the open jobs" width="100%">

### Answers about your jobs

Ask which job to look at first. The answers come from your machine and use no tokens.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/chat-still.webp">
  <img src="docs/chat.webp" alt="The chat opens beside the character. A click on "Where should I look first?" brings the answer: the job that has waited 3 minutes for a reply" width="100%">
</picture>

### A character that reacts

It shows the file Claude is reading, celebrates when a job is done, and talks when you tap it.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/character-still.webp">
  <img src="docs/character.webp" alt="The character projects a screen with the file being read, turns yellow and holds up a star when the job is done, and talks when tapped" width="100%">
</picture>

### Also

- Tells you when a job is done or its context is nearly full
- Suggests a break after an hour of typing
- Tells you what your jobs did while you were away for 10 minutes or more (macOS)

## How to use it

1. Open http://pal.localhost:8743 and leave it open. If you close the page, the alerts stop.
2. Use Claude Code as usual. Your jobs show up by themselves.
3. To keep P.A.L. in a corner of your screen, click the overlapping-windows icon at the top right.
4. When the character turns orange, click its button to go to the job. It opens in T3 Code, the Claude desktop app or VS Code. If it can't, P.A.L. tells you where the job is.

### What the colors mean

Each light circling the character is one job. The character takes the color of the job that needs you most.

| State | Orb | Character | What it means |
|---|---|---|---|
| Working | Green | Blue | Claude is busy |
| Waiting | Orange | Orange | Waiting for an answer or a permission click |
| Needs a look | Orange | Orange | A job was cut off by an error such as a usage limit, a tool has run for over 10 minutes, or two jobs edited the same file |
| Just finished | Yellow | Yellow | The turn ended |
| Resting | Purple | Purple | Open, with nothing to do |

The [guide](http://pal.localhost:8743/guide) in the app explains the sounds and the rest of the page. To see the open jobs in a terminal instead, run `python3 agent_log.py`.

## The five characters

The first time you open the page, a light picks one for you. Keep it or choose another. You can change it or its name later in settings.

<div align="center">

<img src="docs/characters.webp" alt="The five characters: a nebula, a UFO, a moon, a star and a rock" width="100%">

**Nebby** the nebula · **Blip** the UFO · **Moonmoon** the moon · **Nova** the star · **Pebble** the space rock

</div>

## Settings

Sound (all sounds, alerts only, or muted), pop-ups, the language, the character and its name are in the page's settings. So are how often P.A.L. suggests a break, and a time to stop for the day, such as 23:00. The rest is optional and goes in `config.json`. The page is in English or Thai, starting with your browser's language.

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
| `update` | `"manual"` | `"manual"` shows a button, `"auto"` installs new versions by itself, `"off"` never checks. Also in the page's settings: change either one and the other follows, without a restart |
| `context_warn` | `80` | Warn when this percentage of the context is used |
| `context_windows` | none | Context size for the models you name, by the start of the name. tiny-pal already knows the usual sizes (1M or 200K), so set this only when one is wrong |
| `background_dirs` | `["~/.claude-mem"]` | Folders whose jobs are background work: no light, no alerts, not counted in today's time. Jobs in the system's temporary folders, such as `/tmp`, are always background work, unless your `workspace` is in there |
| `hidden_dirs` | none | Projects without a row in the timeline. They still count and still alert you. The page writes this when you press "Hide this row" |
| `not_counted_dirs` | none | Projects left out of the time, the alerts and the lights. The page writes this when you press "Don't count this project" |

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

The server checks for a new [release](https://github.com/pengpal/tiny-pal/releases) once an hour. When there is one, the page shows an Update button. Click it, and the server switches to the new version and restarts.

<details>
<summary>When an update is skipped, and how to update by hand</summary>

The page tells you why it skipped an update. It happens when:

- tiny-pal wasn't installed with `git clone`
- a file in the folder has uncommitted changes, so your work is never overwritten
- the folder is on a branch other than `main`
- the new version isn't signed with tiny-pal's release key (checked from 0.1.2 on), so a release published by someone else is not installed
- git is older than 2.34 or `ssh-keygen` is missing, so the signature can't be checked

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
Uninstall tiny-pal from this machine by following https://raw.githubusercontent.com/pengpal/tiny-pal/main/INSTALL.md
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

Your browser keeps a copy of the settings until you clear the site data for `pal.localhost`. Claude Code and its logs stay as they are.

</details>

## Privacy

- **Read only.** tiny-pal reads files that Claude Code and the apps below already keep on your machine. It never edits or deletes them.
- **Your logs stay on your machine.** Only two things go online: the hourly check for new versions on GitHub, which you can turn off, and fonts from Google Fonts.
- **Past days are kept on your machine.** `days.json` in tiny-pal's folder holds job names, project folders and times, with when you wrote, so you can look back after Claude Code deletes its logs. It never holds what was said. Delete the file to clear them.
- **It knows when you are back, not what you type.** On macOS it asks the system how many seconds ago the mouse or keyboard was last used, and nothing else. That number stays on your machine and isn't saved.
- **Only you can open it.** The server listens on 127.0.0.1, so other machines on your network can't reach it.

<details>
<summary>Which files it reads</summary>

| Where | What for |
|---|---|
| `~/.claude/sessions/` | Which sessions are open, and whether they are in the middle of a turn |
| `~/.claude/projects/` | What each session is doing, unanswered questions, subagents and background commands |
| `~/.claude/settings.json` | How full a job's context can get before Claude Code compacts it (`autoCompactWindow`), and how long logs are kept (`cleanupPeriodDays`) |
| `~/.claude/ide/` | Which VS Code windows are open, and their folders |
| T3 Code's database | Opening the right thread, and showing threads whose idle Claude process T3 has closed |
| The Claude desktop app's session list | Opening the right session, and showing sessions that are not archived after the app closes their process |

For jobs in the VS Code extension, the button opens the session's tab when only one VS Code window is open and it has that job's folder open.

</details>

## Limits

- **You answer in the job itself.** P.A.L. can't approve a permission or send a reply for you. Its button takes you to the job.
- **The page has to stay open.** Sounds and pop-ups come from the page, so closing it stops them.
- **It opens only on the computer it runs on.** You can't open the page from your phone or another computer.
- **The link to the Claude desktop app may break.** Anthropic doesn't document it, so an app update could change it.

## What has been tested

| How far | Where |
|---|---|
| **Used for real** | macOS, with Claude Code in T3 Code and in the Code tab of the Claude desktop app · the update button with a real release |
| **Automated tests only** | Windows and Linux |
| **Not tried yet** | Claude Code in the terminal, VS Code, JetBrains and other apps such as Orca · the floating window in Edge · the "waiting for permission" state with a real request |

If you use something that isn't in the first row, it may not work. Please [tell us how it went](https://github.com/pengpal/tiny-pal/issues/new?template=tried.yml), whether it worked or not.

## Contributing

Ideas, bug reports and pull requests are welcome, in any language. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately as described in [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)

<br>

<a href="https://github.com/pengpal"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/pengpal/pengpal/main/art/headers/tiny-pal-dark.svg"><img src="https://raw.githubusercontent.com/pengpal/pengpal/main/art/headers/tiny-pal-light.svg" alt="Back to pengpal's profile"></picture></a>
