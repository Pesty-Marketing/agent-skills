#!/bin/bash
# Step 1: normalise the raw recording and transcribe it with word timings.
#   bash prep.sh <project-dir>
# Reads   <proj>/raw.mp4 (or raw.mov)
# Writes  <proj>/build/cfr.mp4      1920x1080, 30 fps constant frame rate, no audio
#         <proj>/build/src.wav      48 kHz mono, the source sound
#         <proj>/build/whisper.json Whisper large-v3-turbo transcript with word timings
#         <proj>/transcript.txt     plain text, one Whisper segment per line with its start time
set -euo pipefail
P=$(cd "$1" && pwd); B=$P/build; mkdir -p "$B"
RAW=$(ls "$P"/raw.mp4 "$P"/raw.mov 2>/dev/null | head -1 || true)
[ -n "$RAW" ] || { echo "No raw.mp4 or raw.mov in $P"; exit 1; }
ffprobe -v error -select_streams a:0 -show_entries stream=codec_type -of csv=p=0 "$RAW" | grep -q audio || { echo "$RAW has no audio track"; exit 1; }

echo "1/3 video -> 1920x1080 30 fps"
ffmpeg -v error -y -i "$RAW" -an \
  -vf "fps=30,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1" \
  -c:v libx264 -preset fast -crf 16 -g 30 -pix_fmt yuv420p "$B/cfr.mp4"
echo "2/3 audio"
ffmpeg -v error -y -i "$RAW" -vn -ac 1 -ar 48000 -c:a pcm_s16le "$B/src.wav"
ffmpeg -v error -y -i "$B/src.wav" -ar 16000 "$B/w16.wav"

echo "3/3 Whisper (local, ~1 min per 10 min of speech)"
( cd "$B" && uvx --from mlx-whisper mlx_whisper w16.wav --model mlx-community/whisper-large-v3-turbo \
    --word-timestamps True --output-format json --output-dir . --language en >/dev/null )
mv "$B/w16.json" "$B/whisper.json"; rm -f "$B/w16.wav"
python3 - "$B/whisper.json" "$P/transcript.txt" <<'PY'
import json, sys
segs = json.load(open(sys.argv[1]))['segments']
words = sum(len(s.get('words', [])) for s in segs)
if not words: sys.exit('Whisper returned no word timings')
with open(sys.argv[2], 'w') as f:
    for s in segs: f.write(f"[{int(s['start']//60)}:{s['start']%60:05.2f}] {s['text'].strip()}\n")
print(f'{len(segs)} segments, {words} words -> transcript.txt')
PY
