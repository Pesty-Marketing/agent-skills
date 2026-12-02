"""Step 5: review totals + recency for each profile and its grid-center top-3 competitors (DataForSEO).
Usage: python3 reviews.py <slug> post|get [run]   (post queues tasks, get collects; ~1 min apart)"""
import sys, time, datetime, requests, re
from common import load, run_dir, save, read, dfs_auth

slug, mode = sys.argv[1], sys.argv[2]
cfg = load(slug); d = run_dir(slug, sys.argv[3] if len(sys.argv) > 3 else None)
A = dfs_auth()
if mode == 'post':
    prof, grids = read(d, 'profiles.json'), read(d, 'grids.json')
    tasks, seen = [], set()
    for L in cfg['locations']:
        n = L['name']
        own = {'place_id': prof[n]['place_id'], 'name': prof[n]['title'], 'us': True}
        comps = {}
        for s in grids[n]['scans']:
            if not s['active_now']: continue
            # competitor set = top 3 at the grid center + top 3 by share of the whole grid (SoLV)
            for c in s['center_top3']:
                comps.setdefault(c['place_id'], {'place_id': c['place_id'], 'name': c['name'], 'best': c['center_rank'], 'address': c.get('address')})
            for i, c in enumerate(s.get('grid_leaders', [])):
                comps.setdefault(c['place_id'], {'place_id': c['place_id'], 'name': c['name'], 'best': 1.5 + i, 'address': c.get('address')})
        comps = [c for c in comps.values() if c['place_id'] != prof[n]['place_id']]
        comps = sorted(comps, key=lambda c: c['best'])[:6]
        # two branches of one chain read as one row; tell them apart by street
        names = [c['name'] for c in comps]
        for c in comps:
            if names.count(c['name']) > 1 and c.get('address'):
                c['name'] = f"{c['name']} ({c['address'].split(',')[0].strip()})"
        for b in [own] + comps:
            if not b['place_id'] or (n, b['place_id']) in seen: continue
            seen.add((n, b['place_id']))
            tasks.append({'place_id': b['place_id'], 'location_name': L['review_location'], 'language_name': 'English',
                          'depth': 150, 'sort_by': 'newest', 'tag': f"{n}|{b['name']}|{'us' if b.get('us') else 'comp'}|{b['place_id'][-8:]}"})
    bal = requests.get('https://api.dataforseo.com/v3/appendix/user_data', auth=A).json()['tasks'][0]['result'][0]['money']['balance']
    print('DataForSEO balance', bal, '| tasks', len(tasks))
    r = requests.post('https://api.dataforseo.com/v3/business_data/google/reviews/task_post', auth=A, json=tasks).json()
    ids = {t['data']['tag']: t['id'] for t in r['tasks'] if t['status_code'] == 20100}
    for t in r['tasks']:
        if t['status_code'] != 20100: print('  !!', t['data'].get('tag'), t['status_code'], t['status_message'])
    save(d, 'reviews_tasks.json', ids)
else:
    ids = read(d, 'reviews_tasks.json'); raw = {}
    for _ in range(40):
        for tag, tid in ids.items():
            if tag in raw: continue
            t = requests.get(f'https://api.dataforseo.com/v3/business_data/google/reviews/task_get/{tid}', auth=A).json()['tasks'][0]
            if t['status_code'] == 20000 and t.get('result'): raw[tag] = t['result'][0]
            elif t['status_code'] not in (20000, 40601, 40602): raw[tag] = {'error': t['status_message']}
        if len(raw) == len(ids): break
        time.sleep(15)
    today = datetime.datetime.utcnow()
    out = {}
    for tag, res in raw.items():
        loc, name, kind = tag.split('|')[:3]
        if 'error' in res:
            print('  !!', tag, res['error']); continue
        dates = []
        for it in res.get('items') or []:
            ts = it.get('timestamp')
            if ts: dates.append(datetime.datetime.strptime(ts[:19], '%Y-%m-%d %H:%M:%S'))
        def since(days):
            n = sum(1 for x in dates if (today - x).days <= days)
            capped = len(dates) >= 150 and n == len(dates)
            return f'{n}+' if capped else n
        row = {'name': name, 'us': kind == 'us', 'total': res.get('reviews_count') or 0, 'rating': (res.get('rating') or {}).get('value'),
               'd30': since(30), 'd90': since(90), 'd365': since(365)}
        out.setdefault(loc, []).append(row)
    for loc in out:
        out[loc].sort(key=lambda r: -(r['total'] or 0))
        print(f'\n{loc}'); [print(f"  {'>>' if r['us'] else '  '} {r['name'][:40]:40} {str(r['total']):>6} | 30d {r['d30']} | 90d {r['d90']} | 1y {r['d365']}") for r in out[loc]]
    save(d, 'reviews.json', {'pulled': today.strftime('%Y-%m-%d'), 'locations': out})
