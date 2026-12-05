"""Step 5: assemble <proj>/build/video.html from the trim, the skill library and the composition.

    python3 build.py <project-dir>

Needs the pesty-video skill installed (engine.js, kit.js, the page head).
"""
import json, os, shutil, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO = os.path.expanduser('~/.agents/skills/pesty-video/assets')
END_CARD = 6.0     # silent seconds after the last word, for the end card


def phrases(words, max_words=8, max_dur=3.2):
    """Group words into caption lines for the .srt (YouTube CC) and the engine's cue list."""
    out, cur = [], []
    for w in words:
        if cur and (len(cur) >= max_words or w[2] - cur[0][1] > max_dur or w[1] - cur[-1][2] > 0.6):
            out.append(cur); cur = []
        cur.append(w)
        if w[0][-1:] in '.?!': out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def main(proj):
    P = os.path.abspath(proj); B = os.path.join(P, 'build')
    if not os.path.isdir(VIDEO): sys.exit(f'pesty-video skill not found at {VIDEO}: install it with sync_skills.py')
    T = json.load(open(os.path.join(B, 'trim.json')))
    total = T['total']
    cut = os.path.exists(os.path.join(B, 'media', 'head-cut.webm'))
    face = json.load(open(os.path.join(B, 'face.json'))) if os.path.exists(os.path.join(B, 'face.json')) else {'x': 0.5, 'y': 0.4}
    lines = phrases(T['words'])
    script = {'Main': [[f'c{k+1}', ' '.join(w[0] for w in p)] for k, p in enumerate(lines)]}
    times = {f'c{k+1}': [p[0][1], p[-1][2]] for k, p in enumerate(lines)}
    scenes = [{'name': 'Main', 'desc': 'Talking head'}, {'name': 'End', 'dur': END_CARD, 'desc': 'End card'}]
    vo = {'audio': 'voiceover.wav', 'audioDuration': total, 'durs': {'Main': total, 'End': END_CARD}, 'times': times, 'method': 'whisper-words+trim'}
    meta = {'srcW': 1920, 'srcH': 1080, 'cut': cut, 'face': face, 'cuts': T['cuts'], 'words': T['words'], 'total': total, 'end': total + END_CARD}
    for f in ('engine.js', 'kit.js'):
        shutil.copy(os.path.join(VIDEO, f), B)
    # project images live in <proj>/media/ and are referenced as media/<file>
    pm = os.path.join(P, 'media')
    if os.path.isdir(pm):
        for f in os.listdir(pm):
            shutil.copy(os.path.join(pm, f), os.path.join(B, 'media', f))
    parts = [open(os.path.join(HERE, 'assets', 'core.jsx')).read()]
    if os.path.exists(os.path.join(HERE, 'assets', 'scenes.jsx')):
        parts.append(open(os.path.join(HERE, 'assets', 'scenes.jsx')).read())
    comp = open(os.path.join(P, 'composition.jsx')).read()
    page = open(os.path.join(VIDEO, 'explainer.html')).read()
    head = page[:page.index('<body>')]
    name = os.path.basename(P)
    head = head[:head.index('<title>')] + f'<title>{name}</title>' + head[head.index('</title>') + 8:]
    j = lambda x: json.dumps(x).replace('</', '<\\/')
    open(os.path.join(B, 'video.html'), 'w').write(head + f'''<body>
<div id="root"></div>
<script id="ev-scenes" type="application/json">{j(scenes)}</script>
<script id="ev-script" type="application/json">{j(script)}</script>
<script id="ev-vo" type="application/json">{j(vo)}</script>
<script id="th-meta" type="application/json">{j(meta)}</script>
<script type="text/babel" data-presets="react">
{chr(10).join(parts)}
// ===== composition: {name}/composition.jsx =====
{comp}
EV.render(Piece, {{ plan, bg: '#F4F3EF' }});
</script>
</body>
</html>
''')
    print(f'{name}: video.html ({len(lines)} caption lines, {total:.1f}s + {END_CARD}s end, cut-out: {"yes" if cut else "no"})')


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
