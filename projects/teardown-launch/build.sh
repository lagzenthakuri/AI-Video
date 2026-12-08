#!/bin/sh
# Rebuild "One Link" (Teardown AI launch film, mid-century cartoon) from source: sh build.sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-$HOME/lemo-opuscar}; export LIB
sh "$HERE/tools/fonts.sh"
cd "$LIB"; PY=$LIB/.venv/bin/python
echo "1/6 voice";        $PY core/tts/tts.py "$HERE/lines.json" "$HERE/voices"
echo "2/6 whisper";      $PY core/tts/asr_check.py "$HERE/lines.json" "$HERE/voices" || true   # V4 is spelled "Tairdown" on purpose
echo "3/6 events";       node core/render/events.mjs "$HERE"
echo "4/6 score + mix";  $PY "$HERE/audio.py"
echo "5/6 16:9";         node core/render/video.mjs "$HERE" --fps 24 --workers 6 --out "$HERE/out/video.mp4"
                         sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/mix.wav" "$HERE/teardown-one-link.mp4" 24 4
echo "6/6 9:16";         node core/render/video.mjs "$HERE" --size 1080x1920 --fps 24 --workers 6 --out "$HERE/out/video_v.mp4"
                         sh core/render/mux.sh "$HERE/out/video_v.mp4" "$HERE/mix.wav" "$HERE/teardown-one-link-reel.mp4" 24 4
node "$HERE/tools/cues.mjs" > "$HERE/out/cues.json" && $PY core/render/srt.py "$HERE/out/cues.json" "$HERE/subtitles_en.srt"
node core/render/still.mjs "$HERE" 57.5 --q nosubs=1 --out "$HERE/out" --prefix poster_ && cp "$HERE/out/poster_57.5.jpg" "$HERE/poster.jpg"
node core/render/still.mjs "$HERE" 57.5 --q nosubs=1 --size 1080x1920 --out "$HERE/out" --prefix poster_reel_ && cp "$HERE/out/poster_reel_57.5.jpg" "$HERE/poster_reel.jpg"
echo done
