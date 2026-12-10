#!/usr/bin/env bash
# Break a reference video down so Claude can clone it.
#   reference-prep.sh <url-or-file> <out-dir> [scene-threshold]
# Writes into <out-dir>:
#   reference.mp4         the video (downloaded with yt-dlp, or copied)
#   info.json             yt-dlp metadata (title, uploader, duration, description) when from a URL
#   probe.json            ffprobe streams/format
#   audio.wav             16 kHz mono, for transcription
#   captions.*.vtt        the platform's own subtitles, if any
#   transcript.txt/.json  word-timed transcript, if a local Whisper is installed
#   shots.json, SHOTS.md  shot list from ffmpeg scene detection (start, end, length, keyframe)
#   shots/shot-NNN.jpg    one frame from the middle of every shot
#   sheets/sheet-NN.jpg   contact sheets of the shots, 4x4, labelled with time
#   timeline/t-NNNN.jpg   a frame every second (every 2 s past 90 s), for pacing
set -uo pipefail
SRC="${1:?url or file}"; OUT="${2:?out dir}"; THR="${3:-0.30}"
STUDIO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$OUT"/{shots,sheets,timeline}
cd "$OUT" || exit 1
say() { printf '[prep] %s\n' "$*"; }

# ---------------------------------------------------------------- 0. cache: a link broken down before is reused instantly
KEY=""; CACHE=""
if [[ "$SRC" =~ ^https?:// ]]; then
  KEY=$(printf %s "$SRC" | sed -E 's/[?#].*//; s:/+$::' | sha1sum | cut -c1-16)
  CACHE="$STUDIO_DIR/data/ref-cache/$KEY"
  if [ -f "$CACHE/.complete" ]; then
    cp -a "$CACHE/." "$OUT/" && rm -f "$OUT/.complete" && say "Reused the earlier breakdown of this link (no download, no transcription)" && say "DONE" && exit 0
  fi
fi

# ---------------------------------------------------------------- 1. get the video
if [[ "$SRC" =~ ^https?:// ]]; then
  say "Downloading $SRC"
  yt-dlp --no-update --no-playlist --no-progress --restrict-filenames \
    -f 'bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b' --merge-output-format mp4 \
    --write-info-json -o 'reference.%(ext)s' "$SRC" \
  || { [ -n "${YTDLP_COOKIES_BROWSER:-}" ] && say "Retrying with your ${YTDLP_COOKIES_BROWSER} login cookies" && rm -f reference.* && \
       yt-dlp --no-playlist --no-progress --restrict-filenames --cookies-from-browser "$YTDLP_COOKIES_BROWSER" \
         -f 'bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b' --merge-output-format mp4 --write-info-json -o 'reference.%(ext)s' "$SRC"; } \
  || { say "ERROR: yt-dlp could not download this link. Try: yt-dlp -U (sites change often), set \"cookiesFromBrowser\" in studio/config.json for posts that need a login, or upload the file."; exit 2; }
  # captions are a bonus: original-language only, and a failure (e.g. HTTP 429) never stops the job
  yt-dlp --no-playlist --no-progress --skip-download --ignore-errors --write-subs --write-auto-subs \
    --sub-langs 'en,en-orig,ne,ne-orig,hi,hi-orig' --sub-format vtt -o 'reference.%(ext)s' "$SRC" >/dev/null 2>&1 \
    || say "Captions not available (fine: Claude transcribes the audio)"
  [ -f reference.info.json ] && mv reference.info.json info.json
  for f in reference.*.vtt; do [ -e "$f" ] && mv "$f" "captions.${f#reference.}"; done
  if [ ! -f reference.mp4 ]; then
    f=$(ls reference.* 2>/dev/null | grep -v -E '\.(json|vtt)$' | head -1)
    [ -n "$f" ] && ffmpeg -nostdin -loglevel error -y -i "$f" -c:v libx264 -crf 18 -c:a aac reference.mp4 && rm -f "$f"
  fi
else
  [ -f "$SRC" ] || { say "ERROR: no such file $SRC"; exit 2; }
  say "Using local file $SRC"
  case "${SRC,,}" in *.mp4) cp "$SRC" reference.mp4 ;; *) ffmpeg -nostdin -loglevel error -y -i "$SRC" -c:v libx264 -crf 18 -c:a aac reference.mp4 ;; esac
fi
[ -f reference.mp4 ] || { say "ERROR: no video after download"; exit 2; }

ffprobe -v error -show_format -show_streams -of json reference.mp4 > probe.json
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 reference.mp4)
WH=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 reference.mp4 | head -1 | sed "s/x$//")
FPS=$(ffprobe -v error -select_streams v:0 -show_entries stream=avg_frame_rate -of default=nw=1:nk=1 reference.mp4)
say "Video: ${WH} @ ${FPS} fps, ${DUR}s"

# ---------------------------------------------------------------- 2. audio
if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 reference.mp4 | grep -q .; then
  ffmpeg -nostdin -loglevel error -y -i reference.mp4 -vn -ac 1 -ar 16000 audio.wav && say "Audio extracted"
  # loudness, so the clone can match it
  ffmpeg -nostdin -hide_banner -i reference.mp4 -af ebur128 -f null - 2>&1 | grep -E '^\s+I:' | tail -1 | sed 's/^ */loudness /' > loudness.txt || true
else
  say "No audio track"
fi

# ---------------------------------------------------------------- 3. transcript (optional local whisper)
if [ -f audio.wav ]; then
  PY=python3; [ -x "$STUDIO_DIR/.venv/bin/python" ] && PY="$STUDIO_DIR/.venv/bin/python"   # studio/.venv has faster-whisper
  if "$PY" -c 'import faster_whisper' 2>/dev/null; then
    mkdir -p "$STUDIO_DIR/data"; exec 9>"$STUDIO_DIR/data/.whisper.lock"
    flock -n 9 || { say "Waiting for another transcription to finish (one at a time is faster on this machine)"; flock 9; }
    if [ -n "$CACHE" ] && [ -f "$CACHE/.complete" ]; then           # another job finished this same link while we waited
      cp -a "$CACHE/." "$OUT/" && rm -f "$OUT/.complete" && say "Another job just finished this link: reused its breakdown" && say "DONE" && exit 0
    fi
    say "Transcribing with faster-whisper (word timings)"
    "$PY" -I - audio.wav "${WHISPER_MODEL:-small}" <<'PY' || say "Transcription failed; Claude will do it"
import sys, json
from faster_whisper import WhisperModel
m = WhisperModel(sys.argv[2] if len(sys.argv) > 2 else "small", device="cpu", cpu_threads=4, compute_type="int8")
import wave, numpy as np                      # read the 16 kHz mono wav ourselves (avoids PyAV version clashes)
with wave.open(sys.argv[1]) as w: pcm = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
segs, info = m.transcribe(pcm, word_timestamps=True, vad_filter=True, beam_size=1, condition_on_previous_text=False)
out = {"language": info.language, "segments": []}
with open("transcript.txt", "w") as t:
    for s in segs:
        out["segments"].append({"start": s.start, "end": s.end, "text": s.text.strip(),
                                "words": [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for w in (s.words or [])]})
        t.write(f"[{s.start:7.2f} - {s.end:7.2f}] {s.text.strip()}\n")
json.dump(out, open("transcript.json", "w"), ensure_ascii=False, indent=1)
PY
  elif command -v whisper >/dev/null; then
    say "Transcribing with openai-whisper"
    whisper audio.wav --model small --word_timestamps True --output_format json --output_dir . >/dev/null 2>&1 \
      && mv audio.json transcript.json && say "Transcript written" || say "Transcription failed; Claude will do it"
  else
    say "No local Whisper installed: transcript left for Claude (captions.*.vtt used if present)"
  fi
  exec 9>&- 2>/dev/null || true
fi

# ---------------------------------------------------------------- 4. shots (scene detection)
say "Detecting shots (threshold $THR)"
ffmpeg -nostdin -hide_banner -i reference.mp4 -an -filter:v "scale=320:-2,select='gt(scene,$THR)',showinfo" -f null - 2>&1 \
  | grep -oE 'pts_time:[0-9.]+' | cut -d: -f2 > cuts.txt
python3 -I - "$DUR" cuts.txt <<'PY'
import sys, json
dur = float(sys.argv[1]); cuts = [float(x) for x in open(sys.argv[2]) if x.strip()]
b = [0.0]
for c in cuts:
    if c - b[-1] >= 0.25: b.append(c)          # ignore flashes shorter than 0.25 s
if dur - b[-1] < 0.25 and len(b) > 1: b.pop()
b.append(dur)
shots = [{"n": i + 1, "start": round(b[i], 2), "end": round(b[i + 1], 2), "len": round(b[i + 1] - b[i], 2),
          "mid": round((b[i] + b[i + 1]) / 2, 2), "frame": f"shots/shot-{i + 1:03d}.jpg"} for i in range(len(b) - 1)]
json.dump({"duration": dur, "shots": shots}, open("shots.json", "w"), indent=1)
lens = [s["len"] for s in shots]
with open("SHOTS.md", "w") as f:
    f.write(f"# Shot list\n\n{len(shots)} shots in {dur:.2f} s, average {sum(lens)/len(lens):.2f} s, shortest {min(lens):.2f} s, longest {max(lens):.2f} s.\n\n")
    f.write("| # | start | end | length | frame |\n|---|---|---|---|---|\n")
    for s in shots: f.write(f"| {s['n']} | {s['start']:.2f} | {s['end']:.2f} | {s['len']:.2f} | {s['frame']} |\n")
PY
N=0
python3 -I -c 'import json,sys;[print(s["n"],s["mid"]) for s in json.load(open("shots.json"))["shots"]]' | while read -r n t; do
  ffmpeg -nostdin -loglevel error -y -ss "$t" -i reference.mp4 -frames:v 1 -vf "scale='min(720,iw)':-2" -q:v 3 "$(printf 'shots/shot-%03d.jpg' "$n")"
done
N=$(ls shots | wc -l); say "$N shots"

# contact sheets: 16 shots a sheet, each labelled "#n  start s"
python3 -I -c 'import json;[print(s["n"],s["start"]) for s in json.load(open("shots.json"))["shots"]]' > .labels
i=0
while read -r n t; do
  ffmpeg -nostdin -loglevel error -y -i "$(printf 'shots/shot-%03d.jpg' "$n")" \
    -vf "scale=360:360:force_original_aspect_ratio=decrease,pad=360:360:(ow-iw)/2:(oh-ih)/2:color=black,drawtext=text='#$n  ${t}s':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6" \
    "$(printf '.lab-%04d.jpg' "$i")" 2>/dev/null || cp "$(printf 'shots/shot-%03d.jpg' "$n")" "$(printf '.lab-%04d.jpg' "$i")"
  i=$((i+1))
done < .labels
s=0; for ((k=0; k<i; k+=16)); do
  s=$((s+1))
  ffmpeg -nostdin -loglevel error -y -start_number "$k" -i '.lab-%04d.jpg' -frames:v 1 -vf "scale=360:360:force_original_aspect_ratio=decrease,pad=360:360:(ow-iw)/2:(oh-ih)/2,tile=4x4:padding=4:color=white" "$(printf 'sheets/sheet-%02d.jpg' "$s")"
done
rm -f .lab-*.jpg .labels cuts.txt
say "$s contact sheet(s)"

# ---------------------------------------------------------------- 5. pacing frames
if awk "BEGIN{exit !($DUR > 90)}"; then R='1/2'; else R='1'; fi
ffmpeg -nostdin -loglevel error -y -i reference.mp4 -vf "fps=$R,scale='min(480,iw)':-2" -q:v 5 timeline/t-%04d.jpg
say "$(ls timeline | wc -l) timeline frames (fps=$R)"
if [ -n "$CACHE" ] && [ -f SHOTS.md ] && [ ! -f "$CACHE/.complete" ]; then
  mkdir -p "$(dirname "$CACHE")"; T="$CACHE.tmp.$$"; cp -a . "$T" && touch "$T/.complete" && { mv -T "$T" "$CACHE" 2>/dev/null || rm -rf "$T"; }
fi
say "DONE"
