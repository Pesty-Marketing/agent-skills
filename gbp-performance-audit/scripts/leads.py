"""Steps 1-2: qualified GBP leads per profile per month (direct vs website), YoY where valid, lead mix.
Needs profiles.json (run profiles.py first). Usage: python3 leads.py <slug> [run]"""
import sys, json, re, collections
from common import load, run_dir, save, read, digits

cfg = load(sys.argv[1]); d = run_dir(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
prof = read(d, 'profiles.json')
f = json.load(open(f"{cfg['leads_dir']}/filtered.json"))
q = json.load(open(f"{cfg['leads_dir']}/qualified.json"))
rec = {x['_id']: x for x in f['calls']}; rec.update({x['_id']: x for x in f['forms']})

_owners = collections.defaultdict(set)
for L, o in prof.items():
    for p in o['phone_digits']:
        _owners[p].add(L)
shared_phones = {p: sorted(Ls) for p, Ls in _owners.items() if len(Ls) > 1}
if shared_phones:  # a number on 2+ profiles can't say which profile the caller saw: count it for neither
    print('!! numbers listed on more than one profile (not attributed):', shared_phones)
phone2loc = {p: next(iter(Ls)) for p, Ls in _owners.items() if len(Ls) == 1}
# Retired GBP trackers (config `retired_trackers`): numbers profiles used before per-profile tracking.
# Their leads can't be split by profile, so they only feed the account-level year-over-year.
retired = {digits(t['number']) for t in cfg.get('retired_trackers', [])}
acct_retired = collections.Counter()
utm2loc = {o['utm_campaign'].lower(): L for L, o in prof.items() if o['utm_campaign']}
for L in cfg['locations']:  # older tags the profile link used before (config utm_aliases)
    for a in L.get('utm_aliases', []):
        utm2loc[a.lower()] = L['name']
alias_hits = collections.Counter()


def utm_loc(u):
    """Exact tag, a configured alias, or an older shorter form of the current tag
    (gbp-springfield -> gbp-springfield-mo). Prefix matches are counted and printed."""
    if u in utm2loc:
        return utm2loc[u]
    hits = {L for cur, L in utm2loc.items() if cur.startswith(u + '-')}
    if len(hits) == 1:
        alias_hits[u] += 1
        return hits.pop()
    return None


def attribute(s):
    """-> (location, 'direct'|'website') or (None, reason)."""
    tn = digits(s.get('Tracking Number'))
    if tn in phone2loc:
        return phone2loc[tn], 'direct'
    lp = (s.get('Landing Page') or '').lower()
    m = re.search(r'utm_campaign=([a-z0-9_-]+)', lp)
    hit = utm_loc(m.group(1)) if m else None
    if hit:
        return hit, 'website'
    if m:
        return None, f'utm:{m.group(1)}'
    return None, f"tracker:{s.get('Number Name') or 'none'}"


def counted(r):
    return (r['channel'] == 'GBP / Local Pack' and not r.get('verification_problems')
            and r.get('disqualifier') != 'job_applicant')


lo, hi = cfg['months']
through = max(r['month'] for r in q)
if hi > through:
    print(f'!! config window ends {hi} but lead data ends {through}; capping the window at {through}')
    hi = through
months = []
y, m = map(int, lo.split('-'))
while f'{y}-{m:02d}' <= hi:
    months.append(f'{y}-{m:02d}'); m += 1
    if m > 12: y, m = y + 1, 1

grid = {L: collections.defaultdict(lambda: {'direct': 0, 'website': 0}) for L in prof}
first_direct = {}
first_web = {}
mix = {L: collections.Counter() for L in prof}
unassigned = collections.Counter()
for r in q:
    if not counted(r):
        continue
    L, kind = attribute(rec[r['id']])
    if L:
        ts = (rec[r['id']].get('Start Time') or rec[r['id']].get('Submission Time') or '')[:10] or r['month'] + '-01'
        first = first_direct if kind == 'direct' else first_web
        first[L] = min(first.get(L, '9999'), ts)
    if not r.get('is_qualified_new_lead'):
        continue
    if not L:
        unassigned[kind] += 1
        if digits(rec[r['id']].get('Tracking Number')) in retired:
            acct_retired[r['month']] += 1
        continue
    grid[L][r['month']][kind] += 1
    if lo <= r['month'] <= hi:
        mix[L][r.get('target_service_category') or 'Unknown'] += 1


def shift(mo, k):
    y, m = map(int, mo.split('-')); return f'{y - k}-{m:02d}'


out = {'months': months, 'data_through': max(r['month'] for r in q), 'unassigned': dict(unassigned), 'locations': {}}
def full_month_start(day):
    """Tracking start = first FULL month: a tracker added after the 3rd makes that month partial."""
    if not day:
        return None
    y, m, dd = int(day[:4]), int(day[5:7]), int(day[8:10])
    if dd <= 3:
        return f'{y}-{m:02d}'
    return f'{y + (m == 12)}-{1 if m == 12 else m + 1:02d}'


for L in prof:
    start = full_month_start(first_direct.get(L))
    matched = [mo for mo in months if start and shift(mo, 1) >= start]
    yoy = None
    web_start = full_month_start(first_web.get(L))
    if len(matched) >= 3:
        # like for like: website leads count only if website tracking existed in the prior-year month too
        web_both = bool(web_start) and shift(matched[0], 1) >= web_start
        def n(mo): return grid[L][mo]['direct'] + (grid[L][mo]['website'] if web_both else 0)
        a = sum(n(shift(mo, 1)) for mo in matched)
        b = sum(n(mo) for mo in matched)
        yoy = {'months': [matched[0], matched[-1]], 'prior': a, 'current': b, 'basis': 'all' if web_both else 'direct'}
    tot = sum(mix[L].values()) or 1
    out['locations'][L] = {
        'tracking_start': start, 'first_tracked_call': first_direct.get(L), 'first_website_lead': first_web.get(L),
        'monthly': {mo: grid[L][mo] for mo in months},
        'total': sum(grid[L][mo]['direct'] + grid[L][mo]['website'] for mo in months),
        'direct': sum(grid[L][mo]['direct'] for mo in months),
        'website': sum(grid[L][mo]['website'] for mo in months),
        'yoy': yoy,
        'yoy_note': None if yoy else f'tracking began {start}; fewer than 3 months to compare with a year earlier',
        'mix': [(k, round(v * 100 / tot)) for k, v in mix[L].most_common()],
    }
    o = out['locations'][L]
    print(f"{L}: {o['total']} ({o['direct']} direct, {o['website']} website) since {start}; yoy={yoy}")
    print('  ', [o['monthly'][mo]['direct'] + o['monthly'][mo]['website'] for mo in months])
    print('  mix', o['mix'][:6])
print('unassigned (not counted):', unassigned.most_common(10))
out['shared_phones'] = shared_phones
if retired:
    # Account-level direct leads: every profile's direct calls plus calls to retired GBP trackers.
    def acct(mo): return acct_retired[mo] + sum(grid[L][mo]['direct'] for L in prof)
    first = min([mo for mo in acct_retired] + [full_month_start(v) for v in first_direct.values() if v])
    matched = [mo for mo in months if shift(mo, 1) > first and acct(shift(mo, 1)) > 0]  # first month may be partial
    a_yoy = None
    if len(matched) >= 3:
        a_yoy = {'months': [matched[0], matched[-1]], 'prior': sum(acct(shift(mo, 1)) for mo in matched),
                 'current': sum(acct(mo) for mo in matched), 'basis': 'direct, all profiles'}
    out['account'] = {'retired_trackers': sorted(retired), 'first_month': first,
                      'retired_monthly': dict(sorted(acct_retired.items())), 'yoy': a_yoy}
    print('account-level direct yoy (all profiles + retired trackers):', a_yoy)
if alias_hits:
    print('older tags matched by prefix (check they are right):', dict(alias_hits))
out['utm_prefix_matches'] = dict(alias_hits)
save(d, 'leads.json', out)
