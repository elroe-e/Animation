#!/bin/sh
# One command: picture + sound → carmel-kitchen-outro.mp4, poster.jpg, logo.png
set -e
LIB=${LIB:-/root/lemo-opuscar}
HERE=$(cd "$(dirname "$0")" && pwd)
# mux.sh needs ffmpeg 7+; point FFMPEG_DIR at a folder holding a newer ffmpeg if the system one is older
[ -n "$FFMPEG_DIR" ] && PATH="$FFMPEG_DIR:$PATH"
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }
cd "$LIB"
node core/render/events.mjs "$HERE"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
"$LIB/.venv/bin/python" "$HERE/mix.py"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/carmel-kitchen-outro.mp4" 24 0
node core/render/still.mjs "$HERE" 3.9 --out "$HERE/out" --prefix poster_
cp "$HERE/out/poster_3.9.jpg" "$HERE/poster.jpg"
LIB="$LIB" node "$HERE/logo.mjs"
echo "done: $HERE/carmel-kitchen-outro.mp4"
