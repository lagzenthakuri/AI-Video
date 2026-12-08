# AI-Video Studio

A local web app for making short videos with Claude Code. Pick a visual format, paste a script, choose 16:9 and/or 9:16, and press **Generate**. Claude Code writes, voices, animates, scores and renders the film in the background. You can watch its progress, see what it costs and download the result.

![Formats gallery](docs/screenshots/1-formats.png)

## How it works

**1. Pick a format.** The gallery lists every style in the [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) library (about 99 looks: ink wash, mid-century cartoon, blueprint, CRT terminal, maps, manga…) plus any GitHub repo you add. Search or filter by category; a card marked *Needs an image generator* only works if an image generator (such as Codex CLI) is installed.

**2. Write the brief.** Give a title and your script (scenes, voice-over, on-screen text) or just a topic, then choose the sizes, length, language, voice-over and subtitles. Add notes such as brand colours or a URL that must appear.

![Generate form](docs/screenshots/2-generate.png)

**3. Watch it being made.** Each job runs Claude Code unattended in its own folder under `projects/`. The project page shows:
- the steps it has finished (brief → treatment → voice-over → animation → test frames → music → render → final files)
- what it is doing right now and the newest frame it has rendered
- tokens used and the estimated cost at API prices, updated live
- the full activity log

**4. Watch, download, revise.** Finished videos play in the page with download links. Write what should change and press **Revise video**: Claude continues the same session and rebuilds. If a job is interrupted (the machine runs out of memory, the computer restarts), **Continue job** picks it up where it stopped.

![Finished project](docs/screenshots/5-project-done.png)

**Add any format from GitHub.** Paste a public repo link. A repo laid out like lemo-opuscar (`styles/<name>/STYLE.md`) adds each of its styles; any other video repo or template (Remotion, HyperFrames, …) becomes one format, and Claude reads its README to learn how to use it.

![Add a format from GitHub](docs/screenshots/4-add-github.png)

## Setup

Requirements:
- Node.js 20 or later (the studio has no npm dependencies)
- [Claude Code](https://docs.claude.com/en/docs/claude-code) (`claude`), signed in
- the lemo-opuscar library cloned to `~/lemo-opuscar` with its own setup done (Python venv, Playwright Chrome, ffmpeg)
- git

```sh
git clone https://github.com/lemomo-ai/lemo-opuscar ~/lemo-opuscar   # then follow its setup
sh studio/start.sh          # starts in the background → http://127.0.0.1:4777
sh studio/start.sh stop     # stops the studio; running video jobs keep going
```

Settings are in `studio/config.json`:
- port and library path
- model
- the tools a job may use
- the prices used for the cost estimate

## Folder layout

```
studio/      the web app: server.mjs (plain Node), public/index.html, config.json, start.sh
projects/    one folder per video: source, build.sh, BRIEF.md, TREATMENT.md, DONE.md
docs/        screenshots for this README
archive/     old projects as .tar.gz (local only, not in git)
```

Rendered videos, audio, fonts and job logs are not committed (see `.gitignore`). Rebuild a project's video with its build script:

```sh
sh projects/teardown-launch/build.sh
```

## Safety and cost

- **Jobs run shell commands.** Each job runs Claude Code with permission to run shell commands (Bash) so it can render. It works inside its project folder, and the studio only listens on 127.0.0.1. Remove `Bash` from `allowedTools` in `studio/config.json` to stop jobs running commands, but they can't render without it.
- **Each video uses real model time.** A 60-second film typically takes 20–60 minutes and a few dollars of usage at API prices. The live cost panel shows the running total.
- **Rendering uses a lot of memory.** On a machine with 8 GB of RAM, close other heavy apps while a job renders.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

AI-Video Studio is released under the [MIT License](LICENSE). Some example-project code is adapted from [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (MIT), and the fonts, voices and music used by the examples keep their own licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and each project's `CREDITS`.

This project is independent: it is not made or endorsed by Anthropic or by LemoLab (lemo-opuscar). "Claude" and "Claude Code" are Anthropic's trademarks.
