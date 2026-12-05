#!/bin/bash
# Build, mix and export. Run prep.sh, trim.py (and cutout.sh) first.
#   bash render.sh <project-dir> stills [every:3|t1,t2,...]  -> review stills in build/stills/ (no sound mix)
#   bash render.sh <project-dir> qa                           -> a still 0.9 s after every layout change (catches empty panels, covered faces)
#   bash render.sh <project-dir> sfx                          -> out/cues.csv + mix, no export (for the SFX review)
#   bash render.sh <project-dir> mp4                          -> out/<name>.mp4 + .srt + chapters.txt
set -euo pipefail
# Python with numpy + Pillow: $PY if set, else the python.org 3.11 install if present, else python3.
PY=${PY:-$( [ -x /Library/Frameworks/Python.framework/Versions/3.11/bin/python3 ] && echo /Library/Frameworks/Python.framework/Versions/3.11/bin/python3 || echo python3 )}
HERE=$(cd "$(dirname "$0")" && pwd)
P=$(cd "$1" && pwd); B=$P/build; mode=${2:-mp4}; name=$(basename "$P")
EXPORT=$HOME/.agents/skills/pesty-video/scripts/export.mjs
node "$HERE/check.mjs" "$P"
python3 "$HERE/build.py" "$P"
case $mode in
  stills) (cd "$B" && node "$EXPORT" video.html --stills "${3:-every:3}") ;;
  qa)     node "$HERE/dump.mjs" "$P"
          t=$(python3 -c "import json;print(','.join(f'{z[0]+0.9:.2f}' for z in json.load(open('$B/zones.json'))))")
          (cd "$B" && node "$EXPORT" video.html --stills "$t") ;;
  sfx)    node "$HERE/dump.mjs" "$P"; "$PY" "$HERE/sfx_mix.py" "$P" ;;
  mp4)
    node "$HERE/dump.mjs" "$P"
    "$PY" "$HERE/sfx_mix.py" "$P"
    # YouTube gets the .srt as closed captions; burned-in captions only show on full-frame zones anyway.
    (cd "$B" && node "$EXPORT" video.html --crf 18 --out "$P/out/$name.mp4")
    ffprobe -v error -show_entries stream=codec_type,width,height,duration -of compact "$P/out/$name.mp4" ;;
  *) echo "mode must be stills, qa, sfx or mp4"; exit 1 ;;
esac
