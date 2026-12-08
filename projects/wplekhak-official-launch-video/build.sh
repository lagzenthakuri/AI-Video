#!/bin/sh
# One command: «WPLekhak — official launch video» (Tablet Sketch Explainer, 1080×1920, 60 s, 24 fps).
#   sh build.sh      fonts + glyph skeletons (if missing), voice (if missing) + speech check, subtitle cues + .srt,
#                    events, picture, narration + foley + score mix, master (−14 LUFS), poster
set -e
LIB=${LIB:-/home/lagzen/lemo-opuscar}
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar library folder"; exit 1; }
PY="$LIB/.venv/bin/python"
NAME=wplekhak-official-launch-video-reel
SIZE=1080x1920
WORKERS=${WORKERS:-2}
cd "$LIB"
"$PY" core/audio/sampler.py --need "$HERE/mix.py"
# fonts (OFL): Caveat Bold / Medium static instances
if [ ! -f "$HERE/fonts/Caveat-Bold.ttf" ]; then
  T=$(mktemp -d); G=https://github.com/google/fonts/raw/main/ofl; mkdir -p "$HERE/fonts"
  curl -sfL -o "$T/Caveat.ttf" "$G/caveat/Caveat%5Bwght%5D.ttf"
  "$PY" -m fontTools.varLib.instancer "$T/Caveat.ttf" wght=700 -o "$HERE/fonts/Caveat-Bold.ttf" -q
  "$PY" -m fontTools.varLib.instancer "$T/Caveat.ttf" wght=500 -o "$HERE/fonts/Caveat-Medium.ttf" -q
  curl -sfL -o "$HERE/fonts/OFL-caveat.txt" "$G/caveat/OFL.txt"; rm -rf "$T"
fi
[ -f "$HERE/glyphs.json" ] || "$PY" "$HERE/tools/skeleton.py"
# voice: Kokoro af_bella; every line must pass the speech-to-text check
[ -f "$HERE/voice/v15.wav" ] || "$PY" core/tts/tts.py "$HERE/voice/lines.json" "$HERE/voice"
"$PY" core/tts/asr_check.py "$HERE/voice/lines.json" "$HERE/voice" --lang en
"$PY" "$HERE/tools/cues.py"
node core/render/events.mjs "$HERE" --size $SIZE
WORKERS=$WORKERS sh "$HERE/tools/render_slices.sh"
"$PY" "$HERE/mix.py"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/$NAME.mp4" 24 1
# poster: the end card, no stylus, no subtitle
mkdir -p "$HERE/out/stills"
node core/render/still.mjs "$HERE" 58.5 --size $SIZE --q clean=1 --out "$HERE/out/stills" > /dev/null
ffmpeg -v error -y -i "$HERE/out/stills/t_58.5.jpg" -q:v 3 "$HERE/poster.jpg"
echo "done: $HERE/$NAME.mp4"
