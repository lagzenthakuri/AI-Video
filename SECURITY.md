# Security policy

## How the studio is meant to run

AI-Video Studio is a **local** tool. Keep these in mind:

- The server listens only on `127.0.0.1`. Do not expose it to a network or the internet: there is no
  login, and anyone who can reach it can start jobs.
- Each job runs Claude Code unattended with the tools listed in `studio/config.json` (Bash included, so
  it can render). A job can run shell commands on your machine. Only give it scripts and briefs you trust.
- Adding a format from GitHub clones that repo and lets Claude read and follow its README. Only add
  repos you trust.
- Never put API keys or secrets in a brief, a project folder or `config.json`.

## Supported versions

Only the latest commit on `main` gets security fixes.

## Reporting a vulnerability

Please **don't** open a public issue for security problems.

Report it privately through GitHub: go to the **Security** tab of this repo and click
**Report a vulnerability**. Include what you found, how to reproduce it and what it could lead to.

You should get a reply within 7 days. Once it is fixed, you will be credited in the release notes
unless you would rather stay anonymous.
