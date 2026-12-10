#!/bin/sh
# Rebuilds RAHAAR from source: voice → timeline → screentone prints → fonts → events → mix → picture (16:9 + 9:16) → master → subtitles → poster.
# Needs the lemo-opuscar library (core tier + voice tier). SKIP_VOICE=1 keeps voice/wav; SKIP_PREP=1 keeps film/img.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/home/lagzen/lemo-opuscar}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar library folder"; exit 1; }
PY="$LIB/.venv/bin/python"
WORKERS=${WORKERS:-3}
mkdir -p "$HERE/out"
cd "$LIB"
if [ -z "$SKIP_VOICE" ]; then
  "$PY" core/tts/tts.py "$HERE/voice/lines.json" "$HERE/voice/wav"
  "$PY" core/tts/asr_check.py "$HERE/voice/lines.json" "$HERE/voice/wav" --lang en
fi
python3 "$HERE/tools/timeline.py"
cp "$HERE/timeline.json" "$HERE/film/timeline.json"; cp "$HERE/voice/wav/words.json" "$HERE/film/words.json"
[ -n "$SKIP_PREP" ] || PY="$PY" sh "$HERE/tools/prep_all.sh"
sh "$HERE/tools/fonts.sh" >/dev/null
node core/render/events.mjs "$HERE/film"
"$PY" "$HERE/mix.py"
node core/render/video.mjs "$HERE/film" --fps 24 --workers "$WORKERS" --out "$HERE/out/video_16x9.mp4"
node core/render/video.mjs "$HERE/film" --fps 24 --workers "$WORKERS" --size 1080x1920 --out "$HERE/out/video_9x16.mp4"
sh core/render/mux.sh "$HERE/out/video_16x9.mp4" "$HERE/out/mix.wav" "$HERE/rahaar.mp4" 24 1
sh core/render/mux.sh "$HERE/out/video_9x16.mp4" "$HERE/out/mix.wav" "$HERE/rahaar-reel.mp4" 24 1
"$PY" core/render/srt.py "$HERE/out/cues.json" "$HERE/subtitles_en.srt"
node core/render/readcheck.mjs "$HERE/film" || echo "readcheck: see above"
ffmpeg -y -loglevel error -ss 110.5 -i "$HERE/rahaar.mp4" -frames:v 1 -q:v 2 "$HERE/poster.jpg"
echo "done: rahaar.mp4, rahaar-reel.mp4, poster.jpg, subtitles_en.srt"
