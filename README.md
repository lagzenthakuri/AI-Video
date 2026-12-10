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

**Add any format from GitHub.** Paste a public repo link. A repo laid out like lemo-opuscar (`styles/<name>/STYLE.md`) adds each of its styles; a Claude-skills repo (`skills/<name>/SKILL.md`) adds each skill as its own format; any other video repo or template (Remotion, HyperFrames, …) becomes one format, and Claude reads its README to learn how to use it.

![Add a format from GitHub](docs/screenshots/4-add-github.png)

**Mix several formats in one video.** Press **+ Mix** on any format cards you like (up to 6), then **Make a video with these** in the bar at the bottom. Claude reads the script, writes `FORMAT_PLAN.md` (which format serves each scene and why), and cuts them into one film with a shared palette, voice and music. The clone form can use your mix as its look too.

**Import a zip.** The Add-format window also takes a `.zip`: a skill or prompt pack, a style library or a template. A pack with a `prompts/` folder becomes one format per prompt file; add a `studio.json` to name them yourself (see `studio/formats/<pack>/studio.json` for an example). Packs that generate with **Higgsfield** (such as finn-happywan: Nano Banana images + HappyWan video) show a credit field. The job gets the Higgsfield connector only when that field is above 0, quotes every generation first, keeps a ledger in `GENERATIONS.md` and never spends past the limit. At 0 it builds those scenes itself and leaves ready-to-run prompts.

**Write in the style of scripts you like.** In the Generate form, paste up to 5 links under *Script references* and describe your own topic in the script box. The studio downloads and transcribes each reference (faster-whisper in `studio/.venv`; the model is set by `whisperModel` in config). Claude writes `SCRIPT_STYLE.md` (hook formula, beats, words per second, tone, devices, call to action) and then `SCRIPT.md`, an original script about your topic in that style. It never reuses a reference's sentences. Then it makes the video from that script. Reels whose script is only on-screen text are read from their frames.

**Script writer tab.** Writes a script only, with no video. Paste 1 to 5 reference links (any separator works), optionally say what your video is about, then choose a language and length (default: same as the references). Claude writes `SCRIPT_STYLE.md` and `SCRIPT.md`: three alternative hooks, a timed table of voice-over, on-screen text and visual idea, a post caption and hashtags, why it works, and what to check. It also writes `SCRIPT.txt`, the voice-over alone. With no topic it writes a new episode of the references' concept and suggests three more. Revise it in the page, or press **Make a video from this script** to carry it into any format or mix.

**Clone any video.** Press **⧉ Clone a video**, then paste a link (TikTok, Reels, Shorts, YouTube, X, Vimeo or any other site [yt-dlp](https://github.com/yt-dlp/yt-dlp) supports) or drop in a file, and say what your version is about. `studio/tools/reference-prep.sh` breaks the reference down into `projects/<slug>/reference/`: the video, a shot list from ffmpeg scene detection (`SHOTS.md`, `shots.json`), a keyframe for each shot, labelled contact sheets, a frame every second, audio, the platform's captions and the loudness. If faster-whisper is installed it also writes a word-timed transcript. Claude then writes `REFERENCE_ANALYSIS.md` (hook, beats, pacing, caption style, music hits) and `CLONE_PLAN.md` (each reference shot mapped to the new one). It rebuilds the video beat for beat about your subject, in the reference's own look or in any format from the gallery, and compares its frames with the reference's. It copies the format, not the content: the reference's footage, music, voice and faces stay out unless you tick *the reference footage is mine*. The breakdown script also runs on its own: `studio/tools/reference-prep.sh <url-or-file> <out-dir>`.

**Choose the voice.** Both forms have a voice picker with a ▶ Preview button that speaks a sample in the job's language. ElevenLabs voices are used when `studio/.env` holds `ElevenLabs_API=<key>`; with the `eleven_v4` model and a language code every stock voice can speak Nepali, Hindi, English and 90+ other languages. You can also paste a voice ID from your ElevenLabs account. The free Microsoft edge-tts voices (Nepali Sagar and Hemkala, among others) are always available. Jobs make the narration with `studio/tools/eleven-tts.py`, which writes the audio, word timings (`vo_words.json`) for word-anchored captions, and an `.srt`. The key is read by the tool and never goes into a prompt or log.

## Setup

Requirements:
- Node.js 20 or later (the studio has no npm dependencies)
- [Claude Code](https://docs.claude.com/en/docs/claude-code) (`claude`), signed in
- the lemo-opuscar library cloned to `~/lemo-opuscar` with its own setup done (Python venv, Playwright Chrome, ffmpeg)
- git
- for cloning: `yt-dlp` and `ffmpeg` on the PATH (for transcripts: `python3 -m venv studio/.venv && studio/.venv/bin/pip install faster-whisper`)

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
- **Pick a cost tier per job.** *Economy* (Sonnet, low effort, stops at $3), *Balanced* (Sonnet, medium effort, stops at $6; the default) or *Best* (Opus, high effort, no cap). Economy and Balanced also summarise the job's context once it reaches 150k / 200k tokens. Most of a job's cost comes from re-reading its growing context on every call, so jobs also get lean working rules (read files in ranges, keep command output short, look at a few frames at a time) and start with no MCP servers or claude.ai connectors. The spend cap is checked between calls, so a run can go slightly over it; a capped job can be continued. Tiers are editable in `studio/config.json` (`tiers`, `defaultTier`, `leanMcp`).
- **Rendering uses a lot of memory.** On a machine with 8 GB of RAM, close other heavy apps while a job renders.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

AI-Video Studio is released under the [MIT License](LICENSE). Some example-project code is adapted from [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (MIT), and the fonts, voices and music used by the examples keep their own licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and each project's `CREDITS`.

This project is independent: it is not made or endorsed by Anthropic or by LemoLab (lemo-opuscar). "Claude" and "Claude Code" are Anthropic's trademarks.
