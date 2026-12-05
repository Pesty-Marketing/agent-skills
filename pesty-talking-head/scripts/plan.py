"""Step 4: write the planning table, one row per spoken sentence, for a human to fill or approve.

    python3 plan.py <project-dir>          -> <proj>/plan.md   (refuses to overwrite; delete it first)

Columns: # | time | line | layout | scene | what to show | headline | image
The 'hint' marks lines that usually want a particular scene (numbers -> Stat, steps -> List/Pipeline...).
It is only a hint. The agent fills layout/scene/what-to-show; the human approves before any build.
"""
import json, os, re, sys

HINTS = [
    (r'\$\s?\d|\d+(\.\d+)?\s*(%|percent|x\b|k\b|times)|\b(?!(19|20)\d\d\b)\d{2,}\b', 'Stat/Bars (a number is said)'),
    (r'\b(step|steps|first,|second,|third,|number (one|two|three)|three things|two things|the next step)\b', 'List or Pipeline (a sequence)'),
    (r'\b(review|reviews|rating|stars|google business|gbp|profile|maps)\b', 'ProfileCard or Screen'),
    (r'\b(website|page|google|search|ads?|email|text|app|screen)\b', 'Screen (show the real thing)'),
    (r'\b(month|week|day|days|monday|tuesday|wednesday|thursday|friday|calendar|schedule)\b', 'Calendar'),
    (r'\b(year|years|q[1-4]|by (?:january|june|december)|roadmap|plan)\b', 'Roadmap'),
    (r'\b(customers?|people|callers?|homeowners?|out of|in \d+)\b', 'People'),
    (r'\b(say|ask|tell|script|subject line)\b', 'ScriptBox (the exact words)'),
    (r'\b(like a|it\'s like|think of|imagine)\b', 'Metaphor'),
]


def sentences(words):
    out, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r'[.?!]["\')]?$', w[0]) or len(cur) >= 40:
            out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def mmss(t):
    return f'{int(t // 60)}:{t % 60:04.1f}'


def main(proj):
    P = os.path.abspath(proj); out = os.path.join(P, 'plan.md')
    if os.path.exists(out): sys.exit(f'{out} exists; delete it to regenerate (it may hold approved choices)')
    T = json.load(open(os.path.join(P, 'build', 'trim.json')))
    rows = sentences(T['words'])
    lines = [f'# Edit plan: {os.path.basename(P)}', '',
             f'Edited length {mmss(T["total"])} (times below are on the edited timeline, the same clock as `w(/.../)`).', '',
             'Fill **layout** (full · stage-right · stage-left · pip · off, add `dark` for the dark background),',
             '**scene** (one of the 12 in references/scenes.md, or `-` for none), **what to show** (the object, number or words on screen),',
             '**headline** (6-7 words, key phrase in *asterisks* = red underline) and **image** (file in media/ or a description of what to find).',
             'Rules of thumb: plain camera (full) on hooks, transitions and asides; a new element every 2-4 s; plain camera at least every 20-40 s.', '',
             '| # | time | line | hint | layout | scene | what to show | headline | image |', '|---|---|---|---|---|---|---|---|---|']
    for i, s in enumerate(rows, 1):
        text = ' '.join(w[0] for w in s).replace('|', '/')
        hint = next((h for rx, h in HINTS if re.search(rx, text, re.I)), '')
        lines.append(f'| {i} | {mmss(s[0][1])} | {text} | {hint} |  |  |  |  |  |')
    lines += ['', '## Chapters', '', '| time | title |', '|---|---|', '| 0:00 |  |', '', '## Notes for the editor', '']
    open(out, 'w').write('\n'.join(lines) + '\n')
    print(f'{len(rows)} lines -> {out}')


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
