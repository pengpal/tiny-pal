# Contributing

Bug reports, ideas and pull requests are welcome. Issues can be in any language. Code comments, commits and pull requests are in English.

The most useful help right now is trying tiny-pal where we haven't: see [What has been tested](README.md#what-has-been-tested). [Tell us how it went](https://github.com/pengpal/tiny-pal/issues/new?template=tried.yml), whether it worked or not.

## Run it

```sh
git clone https://github.com/pengpal/tiny-pal.git
cd tiny-pal
python3 server.py
```

Open http://pal.localhost:8743. Changes in `web/` show after a refresh. Changes in a `.py` file need a server restart.

## Test it

```sh
python3 -m unittest
```

The tests use made-up logs in a temporary folder and never read yours. GitHub runs them on Windows and Linux for every push and pull request. Before a release, the maintainers run them on their own Mac, with Python 3.9 and a current version.

## Find your way around

| Path | What it does |
|---|---|
| `agent_log.py` | Reads the logs |
| `server.py` | Serves the pages, `/api/status` (open jobs), `/api/today` (today's summary) and `/api/progress` (how far a wait is) |
| `updater.py` | Checks for new releases and installs them |
| `release-signers` | Public keys that may sign a release |
| `web/tiny-pal.js` | Orbs, cards and moods |
| `web/lang.js` | The page's language. Every line is written in Thai and English side by side: `tr("ไทย", "English")` in scripts, `data-en` or a twin `lang="en"` block in HTML |
| `web/bodies.js` | The five characters |
| `web/voice.js` | Sound, settings and the chat window |
| `web/qa.js` | Questions and answers in the chat window |
| `web/float.js` | The floating window |
| `launchd/` | Starts the server at login on macOS |
| `tests/` | The tests |

## Draw or change a character

Every character fits the same frame, so none of them ever covers the text above it. In drawing units (the SVG viewBox in `web/bodies.js`):

- The body alone is at most 100 wide and 90 tall.
- Everything together, with raised arms, jumps, things it holds and anything it wears, stays between 0 and 160 across and between 20 and the floor at 140. Feet may dip to 150. Light and sparkles may leave the frame.

The tests check this in Chrome. To see it, open `tests/frame.html`, or `tests/frame.html?look` for the frame drawn over every character.

## Release a version (maintainers)

The updater installs only signed tags, and GitHub's release button makes unsigned ones. Push the signed tag first, then pick it for the release:

```sh
git -c gpg.format=ssh -c user.signingkey=<release key> tag -s v0.1.2 -m v0.1.2
git -c gpg.ssh.allowedSignersFile=release-signers verify-tag v0.1.2
git push origin v0.1.2
gh release create v0.1.2 --verify-tag
```

To change the key, add the new one to `release-signers` in a release signed with the old one.

## Before you open a pull request

- For anything bigger than a small fix, open an issue first so we can agree on it.
- Keep it to Python's standard library and plain JavaScript. There is nothing to install and no build step.
- tiny-pal only reads files under `~/.claude/` and other apps' files. It never writes to them.
- The server stays on 127.0.0.1.
- Don't put real logs, project names or paths from your machine in code, tests or screenshots.
- Add a test when you change how logs are read or what the server answers.
- If you change words on the screen, change both languages. If you can't write Thai, put the English in both places and say so in the pull request.
- If you change `README.md`, change `README.th.md` too. If you can't write Thai, say so in the pull request.
