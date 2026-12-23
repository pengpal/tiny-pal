# Security

## Report a problem

Please report it privately with [Report a vulnerability](https://github.com/pspapleng/tiny-pal/security/advisories/new), not in a public issue. Say what someone could do with it and how to reproduce it. Leave out real log text.

Fixes go into the newest release. Older releases are not patched.

## What tiny-pal protects

Claude Code logs hold private text, so:

- The server listens on 127.0.0.1 and answers only to its own host names, which stops other websites from reading it through your browser.
- Actions such as opening a job or updating need a header that other websites cannot send.
- Files under `~/.claude/` are opened for reading only.
- Nothing from the logs leaves the machine. The two outside requests are the hourly release check on GitHub and the fonts from Google Fonts.

Any program already running on your machine can reach the server. That is not something tiny-pal can prevent.
