#!/usr/bin/env bash
# bash tools/sfx/fetch.sh  -> tools/sfx/raw/*.wav (Kenney CC0 Foley used by mix.py). Then: cd tools/sfx && python3 mix.py
set -euo pipefail
cd "$(dirname "$0")"; T="$(mktemp -d)"; mkdir -p raw
git clone -q --depth 1 --filter=blob:none --sparse https://github.com/kapishdima/soundcn "$T/s"
git -C "$T/s" sparse-checkout set assets/kenney_casino-audio assets/kenney_rpg-audio assets/kenney_impact-sounds
for f in "$T"/s/assets/kenney_casino-audio/card-*.ogg "$T"/s/assets/kenney_impact-sounds/impactSoft_*.ogg "$T"/s/assets/kenney_rpg-audio/book*.ogg; do
  ffmpeg -loglevel error -y -i "$f" -ac 1 -ar 48000 "raw/$(basename "$f" .ogg).wav"; done
rm -rf "$T"; echo "raw sources ready; run: python3 mix.py (writes out/*.mp3, copy to public/sfx)"
