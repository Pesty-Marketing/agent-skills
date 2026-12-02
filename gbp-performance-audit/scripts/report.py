#!/usr/bin/env python3
"""Step 8: build the client page (index.html) for a run.

Inputs (all in runs/<run>/): profiles.json, leads.json, grids.json, reviews.json (optional),
narrative.yaml (the analyst's verdicts and copy). Numbers come from the JSON; words come from
the narrative. Template = the first client report (Dec 2026): Pyramid structure, shared
chart scale, pesty-design tokens, UI/UX rules (>=4.5:1 text, color never the only signal).

Usage: python3 report.py <slug> [run]
"""
import sys, os, html, datetime
import yaml
from common import load, run_dir, read, HERE

cfg = load(sys.argv[1]); d = run_dir(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
LEADS, GRIDS, PROF = read(d, 'leads.json'), read(d, 'grids.json'), read(d, 'profiles.json')
REV = read(d, 'reviews.json') if (d / 'reviews.json').exists() else None
N = yaml.safe_load(open(d / 'narrative.yaml'))
CSS = (HERE / 'report.css').read_text()
LOGO = open(os.path.expanduser('~/.claude/skills/pesty-design/assets/brand/pesty-logo-white.svg')).read()
LOCS = N.get('order') or [L['name'] for L in cfg['locations']]
MONTHS = LEADS['months']
MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
MON = [MN[int(m[5:]) - 1] for m in MONTHS]
SPAN = f'{MON[0]}–{MON[-1]}'
MIXNAME = {'Specialty & Wildlife': 'Wildlife', 'General Pest Control': 'General pest', 'Rodent & Exclusion': 'Rodent & exclusion',
           'Termite Services': 'Termite', 'Commercial Service Inquiry': 'Commercial', 'Bed Bug Remediation': 'Bed bugs',
           'Mosquito Control': 'Mosquito', 'Lawn Care & Turf Management': 'Lawn care'}


def loc(L):
    return LEADS['locations'][L]


def tot(r):
    return r['direct'] + r['website']


def esc(s):
    return html.escape(str(s))


def fmt_month(m):
    return f"{MN[int(m[5:7]) - 1]} {m[:4]}" if m else 'unknown'


SCALE_TOP = max(10, -(-max(tot(loc(L)['monthly'][m]) for L in LOCS for m in MONTHS) // 20) * 20)


def pct(a, b):
    return round((b - a) / a * 100) if a else 0


def delta(a, b):
    p = pct(a, b)
    cls, arrow = ('up', '↑') if p > 0 else ('down', '↓') if p < 0 else ('flat', '→')
    return f'<span class="delta {cls}"><span aria-hidden="true">{arrow}</span> {"+" if p > 0 else ""}{p}%</span>'


def yoy_label(L):
    y = loc(L)['yoy']
    if not y:
        return None
    a, b = y['months']
    basis = 'Direct leads, ' if y.get('basis') == 'direct' else ''
    return f"{basis}{MN[int(a[5:]) - 1]}–{MN[int(b[5:]) - 1]} vs {int(a[:4]) - 1}", delta(y['prior'], y['current'])


def bar_path(x, y, w, h, r):
    if h <= 0:
        return ''
    r = min(r, h, w / 2)
    return (f'M{x:.1f},{y+h:.1f} V{y+r:.1f} Q{x:.1f},{y:.1f} {x+r:.1f},{y:.1f} '
            f'H{x+w-r:.1f} Q{x+w:.1f},{y:.1f} {x+w:.1f},{y+r:.1f} V{y+h:.1f} Z')


def first_tracked(L):
    o = loc(L)
    ds = [x for x in (o.get('first_tracked_call'), o.get('first_website_lead')) if x]
    return min(ds)[:7] if ds else None


def span(L):
    """Month range a profile's numbers cover: from its first tracked month, not the window start."""
    f = first_tracked(L)
    ms = [m for m in MONTHS if f is None or m >= f]
    return f"{MON[MONTHS.index(ms[0])]}–{MON[-1]}" if ms else SPAN


def tracked(L, m):
    f = first_tracked(L)
    return f is None or m >= f


def chart(L):
    rs = [loc(L)['monthly'][m] for m in MONTHS]
    top = SCALE_TOP
    W, H, pl, pr, pb, pt = 360, 200, 26, 4, 24, 18
    slot = (W - pl - pr) / len(rs)
    ih = H - pb - pt
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{esc(L)}: qualified leads by month, {SPAN}. '
         + ', '.join(f'{MON[i]} {tot(r)}' for i, r in enumerate(rs)) + '">']
    step = top // 3 if top % 3 == 0 else top // 2
    for g in range(0, top + 1, step):
        y = pt + ih - g / top * ih
        s.append(f'<line x1="{pl}" x2="{W-pr}" y1="{y:.1f}" y2="{y:.1f}" class="{"base" if g == 0 else "gl"}"/>'
                 f'<text x="{pl-6}" y="{y+3.5:.1f}" class="ax" text-anchor="end">{g}</text>')
    for i, r in enumerate(rs):
        w = slot * 0.62
        x = pl + i * slot + (slot - w) / 2
        hd, hw = r['direct'] / top * ih, r['website'] / top * ih
        yd = pt + ih - hd
        yw = yd - hw
        t = tot(r)
        if r['website']:
            s.append(f'<rect x="{x:.1f}" y="{yd:.1f}" width="{w:.1f}" height="{hd:.1f}" class="b-d"/>')
            s.append(f'<path d="{bar_path(x, yw, w, hw - 1.5, 3)}" class="b-w"/>')
        else:
            s.append(f'<path d="{bar_path(x, yd, w, hd, 3)}" class="b-d"/>')
        s.append(f'<rect x="{pl + i*slot:.1f}" y="{pt}" width="{slot:.1f}" height="{ih}" class="hit">'
                 f'<title>{MON[i]}: {t} leads ({r["direct"]} direct, {r["website"]} website)</title></rect>')
        if t:
            s.append(f'<text x="{x+w/2:.1f}" y="{yw-5:.1f}" class="val" text-anchor="middle">{t}</text>')
        elif not tracked(L, MONTHS[i]):
            s.append(f'<text x="{x+w/2:.1f}" y="{pt+ih-5:.1f}" class="ax" text-anchor="middle">–</text>')
        s.append(f'<text x="{x+w/2:.1f}" y="{H-7}" class="ax" text-anchor="middle">{MON[i]}</text>')
    s.append('</svg>')
    return ''.join(s)


def chart_card(L):
    o = loc(L)
    y = yoy_label(L)
    yoy = (f'<span class="yoy">{y[0]} {y[1]}</span>' if y
           else f'<span class="yoy muted">Tracking began {fmt_month(o.get("first_tracked_call") or o["tracking_start"])}</span>')
    return f"""<figure class="chart">
 <figcaption><div class="ct"><b>{esc(L)}</b><span class="big">{o['total']}</span></div>
 <div class="key"><span><i class="k-d"></i>{o['direct']} direct</span><span><i class="k-w"></i>{o['website']} website</span>{yoy}</div></figcaption>
 {chart(L)}
</figure>"""


def month_table():
    head = ''.join(f'<th>{esc(L)}</th>' for L in LOCS)
    out = [f'<table class="dt zebra"><thead><tr><th class="l">Month</th>{head}<th>Total</th></tr></thead><tbody>']
    for i, m in enumerate(MONTHS):
        cells, allm = '', 0
        for L in LOCS:
            r = loc(L)['monthly'][m]
            allm += tot(r)
            cells += (f'<td><b>{tot(r)}</b><small>{r["direct"]} · {r["website"]}</small></td>' if tracked(L, m)
                      else '<td><small>not tracked</small></td>')
        out.append(f'<tr><td class="l">{MON[i]}</td>{cells}<td><b>{allm}</b></td></tr>')
    tc = ''.join(f'<td><b>{loc(L)["total"]}</b><small>{loc(L)["direct"]} · {loc(L)["website"]}</small></td>' for L in LOCS)
    out.append(f'<tr class="total"><td class="l">{SPAN}</td>{tc}<td><b>{sum(loc(L)["total"] for L in LOCS)}</b></td></tr></tbody></table>')
    return ''.join(out)


def mix(L):
    items = [(MIXNAME.get(k, k), p) for k, p in loc(L)['mix']]
    shown = [x for x in items if x[1] >= 3][:5]
    rest = 100 - sum(p for _, p in shown)
    if rest > 0:
        shown.append(('Other', rest))
    return ''.join(f'<div class="mix-row"><span>{esc(n)}</span><span class="bar" aria-hidden="true"><i style="width:{p}%"></i></span><b>{p}%</b></div>' for n, p in shown)


def grid_rows(L, terms):
    scans = {s['term']: s for s in GRIDS[L]['scans']}
    body = ''
    for t in terms:
        s = scans.get(t)
        if not s:
            continue
        avg = '–' if s['avg_rank'] is None else f"{s['avg_rank']:.1f}"
        body += f'<tr><td class="l"><a href="{s["url"]}" target="_blank" rel="noopener">{esc(t)}</a></td><td>{s["top3_pct"]}%</td><td>{avg}</td></tr>'
    return f'<div class="tw"><table class="dt"><thead><tr><th class="l">Search</th><th>Top 3</th><th>Avg. rank</th></tr></thead><tbody>{body}</tbody></table></div>'


def grid_note(L):
    s = GRIDS[L]['scans'][0]
    pts = s['size'] * s['size']
    when = datetime.date.fromisoformat(s['date']).strftime('%b %-d, %Y')
    return f"Share of {pts} map points ({s['size']} × {s['size']} grid, {s['spacing'].replace('miles', 'miles').replace('1 miles', '1 mile')} apart) where the profile is in the top 3, {when}. Tap a search to open its map."


def reviews_panel(L):
    if not REV or L not in REV['locations']:
        return ''
    rows = ''.join(
        f'<tr class="{"us" if r["us"] else ""}"><td class="l">{esc(r["name"])}{" <span class=tag>You</span>" if r["us"] else ""}</td>'
        f'<td>{r["total"]:,}</td><td>{r["d30"]}</td><td>{r["d90"]}</td><td>{r["d365"]}</td></tr>'
        for r in REV['locations'][L])
    when = datetime.date.fromisoformat(REV['pulled']).strftime('%b %-d, %Y')
    return f"""<div class="panel wide"><h3>Reviews vs. nearby competitors</h3>
<p class="note">Companies ranking top 3 near the {esc(L)} office, as of {when}. A “+” means at least that many.</p>
<div class="tw"><table class="dt"><thead><tr><th class="l">Company</th><th>Total</th><th>30 days</th><th>90 days</th><th>1 year</th></tr></thead><tbody>{rows}</tbody></table></div></div>"""


def stat_value(spec, L):
    """Narrative stats may use tokens: {leads}, {yoy}, {top3:<term>}, {reviews}, {d30}."""
    o = loc(L)
    scans = {s['term']: s for s in GRIDS[L]['scans']}
    me = next((r for r in (REV or {}).get('locations', {}).get(L, []) if r['us']), {})
    y = yoy_label(L)
    rep = {'{leads}': str(o['total']), '{yoy}': f'{y[1]} {y[0]}' if y else f'Tracking began {fmt_month(o.get("first_tracked_call") or o["tracking_start"])}',
           '{reviews}': f"{me.get('total', 0):,}" if me else '–', '{d30}': str(me.get('d30', '–'))}
    for t, s in scans.items():
        rep['{top3:' + t + '}'] = f"{s['top3_pct']}%"
    for k, v in rep.items():
        spec = spec.replace(k, v)
    return spec


def section(i, L):
    n = N['locations'][L]
    st = ''.join(f'<div class="stat"><div class="lab">{stat_value(a, L)}</div><div class="v">{stat_value(b, L)}</div><div class="s">{stat_value(c, L)}</div></div>'
                 for a, b, c in n['stats'])
    why = ''.join(f'<li>{w}</li>' for w in n['why'])
    plan = ''.join(f'<li><b>{h}</b> {t}</li>' for h, t in n['plan'])
    flag = f'<p class="flag">{n["flag"]}</p>' if n.get('flag') else ''
    return f"""
<section id="{L.lower().replace(' ', '-').replace('.', '')}">
<div class="eyebrow">{i:02d} · {esc(L)}</div>
<h2>{n['h2']}</h2>
<div class="stats">{st}</div>
<div class="why"><h3>Why</h3><ul>{why}</ul></div>
{flag}
<div class="evidence">
 <div class="panel"><h3>Where it ranks</h3><p class="note">{grid_note(L)}</p>{grid_rows(L, n['grid_terms'])}</div>
 <div class="panel"><h3>What its leads ask for</h3><p class="note">Share of {loc(L)['total']} qualified leads, {span(L)} {MONTHS[-1][:4]}.</p>{mix(L)}</div>
</div>
{reviews_panel(L) if n.get('show_reviews', True) else ''}
<div class="plan"><div class="eyebrow light">Next steps</div><h3>What we’ll do in {esc(L)}</h3><ol>{plan}</ol></div>
</section>"""


def card(L):
    n = N['locations'][L]
    o = loc(L)
    y = yoy_label(L)
    chg = (f'{y[1]}<span class="s">{y[0]}</span>' if y else f'<span class="s">Tracking began {fmt_month(o.get("first_tracked_call") or o["tracking_start"])}</span>')
    anchor = L.lower().replace(' ', '-').replace('.', '')
    return f"""<a class="card" href="#{anchor}">
 <div class="eyebrow">{esc(L)}</div>
 <div class="row"><span class="v">{o['total']}</span><span class="unit">leads, {span(L)}</span></div>
 <div class="chg">{chg}</div>
 <h3>{n['verdict']}</h3>
 <p><b>Next:</b> {n['next']}</p>
 <span class="more">See {esc(L)} ↓</span>
</a>"""


TOTAL = sum(loc(L)['total'] for L in LOCS)
starts = ', '.join(f"{fmt_month(loc(L).get('first_tracked_call') or loc(L)['tracking_start'])} ({esc(L)})" for L in LOCS)
through = datetime.date(int(LEADS['data_through'][:4]), int(LEADS['data_through'][5:]), 1)
oos = ''.join(f"<p><b>Not included:</b> {esc(x['name'])}. {esc(x['reason'])}</p>" for x in cfg.get('out_of_scope', []))
nloc = len(LOCS)
PAGE = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Google Business Profile Review | {esc(cfg['short'])}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Epilogue:wght@600;700;800&family=Montserrat:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>{CSS}:root{{--n:{nloc}}}{'.cards,.charts{max-width:640px}' if nloc == 1 else ''}</style></head><body>
<header class="top"><div class="wrap">
<div class="logo" aria-label="Pesty Marketing">{LOGO}</div>
<div class="kicker">Google Business Profile review · {esc(cfg['short'])} · {N['date_label']}</div>
<h1>{N['h1']}</h1>
<p class="scqa">{N['scqa']}</p>
</div></header>
<main class="wrap">
<section id="summary">
<div class="eyebrow">01 · Summary</div>
<h2>{N.get('summary_h2', f'{TOTAL} qualified leads from your profiles so far this year')}</h2>
<div class="cards">{''.join(card(L) for L in LOCS)}</div>
</section>
<section id="volume">
<div class="eyebrow">02 · Lead volume</div>
<h2>{N['volume_h2']}</h2>
<p><b>Direct</b> leads called the number on the profile. <b>Website</b> leads clicked through to your website from the profile, then called or filled out a form.</p>
<div class="charts">{''.join(chart_card(L) for L in LOCS)}</div>
{'<p class="scale-note">All charts use the same scale, so bar heights compare across profiles.</p>' if nloc > 1 else ''}
<details><summary>Monthly numbers</summary><div class="inner"><p class="note">Big number = total. Small numbers = direct · website.</p><div class="tw">{month_table()}</div></div></details>
<details class="method"><summary>How we count leads</summary><div class="inner">
<p><b>Counted:</b> a new prospect asking about a service you offer, in your area, confirmed from the call recording or form.</p>
<p><b>Not counted:</b> returning customers, spam, sales calls, wrong numbers, job seekers and calls where nobody talked.</p>
<p><b>Dates:</b> data runs through the end of {through.strftime('%B %Y')}. Tracking on each profile began {starts}.{' ' + N['dates_note'] if N.get('dates_note') else ''}</p>
{oos}
</div></details>
</section>
{''.join(section(i + 3, L) for i, L in enumerate(LOCS))}
</main>
<footer><div class="wrap">{N['footer']}</div></footer>
</body></html>
"""
(d / 'index.html').write_text(PAGE)
print('wrote', d / 'index.html', len(PAGE), 'scale top', SCALE_TOP)
