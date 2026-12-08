# AI-Video

```
AI-Video/
  studio/      the web app: pick a format, paste a script, generate the video
  projects/    one folder per video (source, build.sh, the .mp4 files)
  archive/     old projects, one .tar.gz each (see archive/ARCHIVE.md)
```

## Studio

```sh
sh studio/start.sh          # or: node studio/server.mjs   → http://127.0.0.1:4777
```

- **Formats:** every style in the lemo-opuscar library (`~/lemo-opuscar`), plus any GitHub repo you add with
  **+ Add format from GitHub**. A repo with `styles/<name>/STYLE.md` adds each style; any other repo is one format
  that Claude learns from its README. Added repos are cloned into `studio/formats/`.
- **Generate:** choose a format, write the title and script, tick 16:9 and/or 9:16, set length/language/voice, press
  **Generate video**. The studio creates `projects/<title>/` with `BRIEF.md` and runs Claude Code there unattended
  (`claude -p`). Progress, cost and the finished videos show in the **Projects** tab.
- **Revise:** on a finished project, write what should change and press **Revise video**; Claude continues the same session.
- Settings in `studio/config.json`: port, library path, model, and the tools a job may use. Jobs are allowed to run
  commands (Bash) inside their project folder so they can render; the server only listens on 127.0.0.1.

## Rebuild a project by hand

```sh
sh projects/teardown-launch/build.sh
```

## Restore an archived project

```sh
tar -xzf archive/<name>.tar.gz -C .
```
