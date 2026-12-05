#!/bin/bash
# Step 3: cut the speaker out of their background (Apple Vision person segmentation, macOS only).
#   bash cutout.sh <project-dir> [fast|balanced|accurate]     (default: accurate, ~1 min per minute of video)
# Reads   build/media/head.mp4
# Writes  build/media/head-cut.webm   VP9 with alpha: the speaker on a transparent background
#         build/face.json             where the face sits in the frame (0..1), used to place the cut-out
set -euo pipefail
# Python with numpy + Pillow: $PY if set, else the python.org 3.11 install if present, else python3.
PY=${PY:-$( [ -x /Library/Frameworks/Python.framework/Versions/3.11/bin/python3 ] && echo /Library/Frameworks/Python.framework/Versions/3.11/bin/python3 || echo python3 )}
HERE=$(cd "$(dirname "$0")" && pwd)
P=$(cd "$1" && pwd); B=$P/build; Q=${2:-accurate}
[ -f "$B/media/head.mp4" ] || { echo "Run trim.py first: no build/media/head.mp4"; exit 1; }
BIN=$HOME/.cache/pesty-talking-head/matte
if [ ! -x "$BIN" ] || [ "$HERE/matte.swift" -nt "$BIN" ]; then
  mkdir -p "$(dirname "$BIN")"; echo "compiling matte.swift"; swiftc -O "$HERE/matte.swift" -o "$BIN"
fi
echo "1/3 person mask ($Q)"
"$BIN" "$B/media/head.mp4" "$B/mask.mp4" "$Q"
echo "2/3 alpha WebM"
# erosion pulls the edge in 1 px (kills the halo of old background); tmix steadies flicker; gblur feathers.
ffmpeg -v error -y -i "$B/media/head.mp4" -i "$B/mask.mp4" -filter_complex \
  "[1:v]format=gray,erosion,tmix=frames=3:weights='1 2 1',gblur=sigma=1.0[m];[0:v]format=yuva420p[c];[c][m]alphamerge,format=yuva420p[o]" \
  -map "[o]" -c:v libvpx-vp9 -pix_fmt yuva420p -deadline realtime -cpu-used 8 -row-mt 1 -b:v 5M -g 30 -auto-alt-ref 0 \
  "$B/media/head-cut.webm"
echo "3/3 face position"
ffmpeg -v error -y -i "$B/mask.mp4" -vf "fps=1/5,scale=192:108,format=gray" "$B/maskprobe_%03d.png"
"$PY" - "$B" <<'PY'
import sys, glob, json, os
from PIL import Image
B = sys.argv[1]; xs, ys = [], []
for f in sorted(glob.glob(B + '/maskprobe_*.png')):
    im = Image.open(f); w, h = im.size; px = im.load()
    rows = [y for y in range(h) if any(px[x, y] > 128 for x in range(w))]
    if not rows: continue
    top = rows[0]; band = range(top, min(h, top + max(4, int(h * 0.18))))   # head = top of the silhouette
    cols = [x for y in band for x in range(w) if px[x, y] > 128]
    xs.append(sum(cols) / len(cols) / w); ys.append((top + 0.10 * h) / h)
    os.remove(f)
if not xs: sys.exit('No person found in the mask: is the speaker in frame?')
xs.sort(); ys.sort()
face = {'x': round(xs[len(xs) // 2], 3), 'y': round(ys[len(ys) // 2], 3), 'samples': len(xs)}
json.dump(face, open(B + '/face.json', 'w')); print('face', face)
PY
rm -f "$B/mask.mp4"
