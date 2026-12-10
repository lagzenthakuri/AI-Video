# Contributing to AI-Video Studio

Thanks for wanting to help. Bug reports, new features, docs fixes and new example projects are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Check open issues and pull requests so two people don't build the same thing.

## Set up

You need Node.js 20+, git, [Claude Code](https://docs.claude.com/en/docs/claude-code) signed in, and the
[lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) library cloned to `~/lemo-opuscar` with its own setup done.

```sh
git clone https://github.com/<your-username>/AI-Video
cd AI-Video
sh studio/start.sh        # http://127.0.0.1:4777
sh studio/start.sh stop
```

The studio has no npm dependencies. Please keep it that way: use Node's built-in modules in
`studio/server.mjs` and plain HTML/CSS/JS in `studio/public/`.

## Making a change

1. Fork the repo and create a branch: `git checkout -b fix/short-description`.
2. Keep each pull request to one change. Small PRs get reviewed faster.
3. Test it by hand: start the studio, run at least one short job (or the part you changed), and check
   the project page still shows progress, cost and the log.
4. If you change setup, settings or behaviour, update `README.md`.
5. Write clear commit messages, e.g. `server: resume jobs after restart`.
6. Open a pull request and fill in the template.

## Adding an example project

- Put it in `projects/<short-name>/` with a `build.sh`, `BRIEF.md`, `TREATMENT.md` and a `CREDITS` file.
- Don't commit rendered video, audio or fonts (`.gitignore` already skips them). The build script should
  regenerate or download them.
- Use paths like `$HOME` or the `LIB` environment variable, never your own home folder.
- Only use material you have the right to share, and list every font, voice, sample and image in `CREDITS`
  with its licence.
- Don't include client brands, logos or data without the owner's permission.

## Never commit

API keys, `.env` files, `.claude/settings.local.json`, personal data, or job logs from `projects/*/.studio/`.

## Licence

By contributing, you agree that your contribution is released under the project's [MIT License](LICENSE).

## Conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
