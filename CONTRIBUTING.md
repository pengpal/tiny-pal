# Contributing

Bug reports, ideas and pull requests are welcome. Issues can be in any language. Code comments, commits and pull requests are in English.

The most useful help right now is trying tiny-pal where we haven't: see [What has been tested](README.md#what-has-been-tested). Tell us in [Issues](https://github.com/pspapleng/tiny-pal/issues) whether it worked or not.

## Run it

```sh
git clone https://github.com/pspapleng/tiny-pal.git
cd tiny-pal
python3 server.py
```

Open http://pal.localhost:8743. Changes in `web/` show after a refresh. Changes in a `.py` file need a server restart.

## Test it

```sh
python3 -m unittest
```

The tests use made-up logs in a temporary folder and never read yours. GitHub runs them on macOS, Windows and Linux for every push and pull request.

## Before you open a pull request

- For anything bigger than a small fix, open an issue first so we can agree on it.
- Keep it to Python's standard library and plain JavaScript. There is nothing to install and no build step.
- tiny-pal only reads files under `~/.claude/` and other apps' files. It never writes to them.
- The server stays on 127.0.0.1.
- Don't put real logs, project names or paths from your machine in code, tests or screenshots.
- Add a test when you change how logs are read or what the server answers.
- If you change `README.md`, change `README.th.md` too. If you can't write Thai, say so in the pull request.
