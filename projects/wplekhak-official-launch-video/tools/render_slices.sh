#!/bin/sh
# Render the picture in 10 s slices (each resumable: an existing slice is kept), then join them losslessly.
# usage: sh tools/render_slices.sh   (LIB = library root; WORKERS default 1)
set -e
LIB=${LIB:-/home/lagzen/lemo-opuscar}
HERE=$(cd "$(dirname "$0")/.." && pwd)
W=${WORKERS:-1}
mkdir -p "$HERE/out/seg"
cd "$LIB"
: > "$HERE/out/seg/list.txt"
for a in 0 10 20 30 40 50; do
  b=$((a + 10)); f="$HERE/out/seg/s$a.mp4"
  if [ ! -s "$f" ]; then
    node core/render/video.mjs "$HERE" --fps 24 --workers "$W" --size 1080x1920 --q "from=$a&to=$b" --out "$f.tmp.mp4"
    mv "$f.tmp.mp4" "$f"
  fi
  echo "file '$f'" >> "$HERE/out/seg/list.txt"
done
ffmpeg -v error -y -f concat -safe 0 -i "$HERE/out/seg/list.txt" -c copy "$HERE/out/video.mp4"
echo "video ok"
