"""Step 2: jump-cut the pauses out, using Whisper's word timings.

    python3 trim.py <project-dir> [--keep 12.0-15.5,80-82] [--drop 40.2-47.9]

Reads   build/cfr.mp4, build/src.wav, build/whisper.json
Writes  build/media/head.mp4  the trimmed picture (30 fps, keyframe every 10 frames)
        build/voice.wav       the trimmed, loudness-normalised voice
        build/trim.json       segments, cut points, and every word re-timed to the edited timeline

--drop removes a stretch of the SOURCE (a flubbed take, a false start). --keep forces a
stretch in (a pause you want to hold). Times are source seconds, as in transcript.txt.
"""
import argparse, json, os, re, subprocess, sys

FPS, SR = 30, 48000
GAP = 0.40          # a silence longer than this between words becomes a cut
PRE, POST = 0.08, 0.16   # padding kept around each run of words
LEAD, TAIL = 0.30, 0.50  # before the first word / after the last word
# Audio relative to picture: -0.033 = voice one frame earlier. Andrew picked it blind from a
# sync ladder on 2026-11-17 for webcam/Loom footage. Re-check on a new camera (references/qa.md).
AV_OFFSET = -0.033


def duration(path, stream):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', stream, '-show_entries', 'stream=duration',
                          '-of', 'csv=p=0', path], capture_output=True, text=True, check=True).stdout.split()
    return float(out[0])


def ranges(s):
    out = []
    for part in (s or '').split(','):
        if part.strip():
            a, b = part.split('-'); out.append((float(a), float(b)))
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('--keep', default=''); ap.add_argument('--drop', default='')
    a = ap.parse_args()
    B = os.path.join(a.proj, 'build'); os.makedirs(os.path.join(B, 'media'), exist_ok=True)
    W = json.load(open(os.path.join(B, 'whisper.json')))
    drop, keep = ranges(a.drop), ranges(a.keep)
    words = []
    for s in W['segments']:
        for w in s.get('words', []):
            t = w['word'].strip()
            if not t or w['end'] <= w['start']: continue
            mid = (w['start'] + w['end']) / 2
            if any(x <= mid <= y for x, y in drop): continue
            words.append([t, w['start'], w['end']])
    if not words: sys.exit('No words left to keep')
    cfr, src = os.path.join(B, 'cfr.mp4'), os.path.join(B, 'src.wav')
    END = min(duration(cfr, 'v:0'), duration(src, 'a:0'))

    spans = [[w[1], w[2]] for w in words] + [list(k) for k in keep]
    spans.sort()
    segs = []
    for s, e in spans:
        s, e = max(0, s - PRE), min(END, e + POST)
        if segs and s <= segs[-1][1] + (GAP - PRE - POST):
            segs[-1][1] = max(segs[-1][1], e)
        else:
            segs.append([s, e])
    segs[0][0] = max(0, words[0][1] - LEAD)
    segs[-1][1] = min(END, segs[-1][1] + TAIL)
    for x, y in drop:      # a drop also cuts through a run of words that straddles it
        nxt = []
        for s, e in segs:
            if e <= x or s >= y: nxt.append([s, e])
            else:
                if s < x: nxt.append([s, x])
                if e > y: nxt.append([y, e])
        segs = nxt
    segs = [[round(s * FPS) / FPS, round(e * FPS) / FPS] for s, e in segs]
    segs = [s for s in segs if s[1] - s[0] >= 2 / FPS]
    segs[0][0] = max(segs[0][0], round(max(0, AV_OFFSET) * FPS + 0.5) / FPS)
    segs[-1][1] = min(segs[-1][1], int((END + min(0, AV_OFFSET)) * FPS) / FPS)

    def remap(t):
        acc = 0
        for s, e in segs:
            if t < s: return acc
            if t <= e: return acc + (t - s)
            acc += e - s
        return acc

    cuts, acc = [], 0
    for s, e in segs:
        acc += e - s; cuts.append(round(acc, 3))
    total = round(acc, 3)
    out_words = [[t, round(remap(s), 3), round(remap(e), 3)] for t, s, e in words]
    json.dump({'segs': segs, 'cuts': cuts[:-1], 'total': total, 'words': out_words, 'av_offset': AV_OFFSET, 'source_end': END},
              open(os.path.join(B, 'trim.json'), 'w'))
    print(f'{len(words)} words, {len(segs)} segments: {END:.1f}s -> {total:.1f}s ({100 * (1 - total / END):.0f}% cut)')

    # Long takes produce hundreds of segments; feed ffmpeg a filter script, not a command-line argument.
    vf = os.path.join(B, 'trim_v.txt'); af = os.path.join(B, 'trim_a.txt')
    with open(vf, 'w') as f:
        f.write(''.join(f'[0:v]trim=start_frame={round(s*FPS)}:end_frame={round(e*FPS)},setpts=PTS-STARTPTS[v{i}];\n' for i, (s, e) in enumerate(segs)))
        f.write(''.join(f'[v{i}]' for i in range(len(segs))) + f'concat=n={len(segs)}:v=1:a=0[out]')
    with open(af, 'w') as f:
        f.write(''.join(f'[0:a]atrim=start_sample={round((s-AV_OFFSET)*SR)}:end_sample={round((e-AV_OFFSET)*SR)},asetpts=PTS-STARTPTS,'
                        f'afade=t=in:d=0.012,afade=t=out:st={max(0, e-s-0.02):.5f}:d=0.02[a{i}];\n' for i, (s, e) in enumerate(segs)))
        f.write(''.join(f'[a{i}]' for i in range(len(segs))) + f'concat=n={len(segs)}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11[out]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', cfr, '-filter_complex_script', vf, '-map', '[out]', '-r', str(FPS),
                    '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-g', '10', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                    os.path.join(B, 'media', 'head.mp4')], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex_script', af, '-map', '[out]', '-ac', '1', '-ar', str(SR),
                    '-c:a', 'pcm_s16le', os.path.join(B, 'voice.wav')], check=True)
    vd, ad = duration(os.path.join(B, 'media', 'head.mp4'), 'v:0'), duration(os.path.join(B, 'voice.wav'), 'a:0')
    if abs(vd - ad) > 0.05 or abs(vd - total) > 0.05:
        sys.exit(f'Trim mismatch: video {vd:.3f}s, audio {ad:.3f}s, expected {total:.3f}s')
    print(f'  head.mp4 {vd:.2f}s, voice.wav {ad:.2f}s')


if __name__ == '__main__':
    main()
