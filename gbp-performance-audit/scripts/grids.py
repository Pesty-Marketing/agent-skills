"""Step 4: latest Local Viking scan per keyword per profile, plus top-3 competitors at the grid center.
LV's /geogrids endpoint can't filter by config, so this pages newest-first until it has passed
the configs' last run. Usage: python3 grids.py <slug> [run]"""
import sys
from common import load, run_dir, save, lv_get

cfg = load(sys.argv[1]); d = run_dir(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
want = {L['lv_config']: L['name'] for L in cfg['locations']}
confs, p = {}, 1
while True:  # config list -> last run dates + active keywords
    page = lv_get('/geogrid_configs', page=p)
    page = page if isinstance(page, list) else page.get('data', [])
    if not page: break
    confs.update({c['id']: c for c in page if c['id'] in want})
    p += 1
missing = set(want) - set(confs)
if missing: sys.exit(f'Local Viking configs not found: {sorted(missing)}')
for cid, c in confs.items():
    if c.get('period') != 'weekly':
        print(f"  !! {want[cid]}: config {cid} runs '{c.get('period')}', not weekly; check it is the standard grid")
oldest = min(c['last_geogrid_created_at'] for c in confs.values())[:10]
hits, p = {}, 1
while p < 120:
    g = lv_get('/geogrids', page=p)
    if not g: break
    hits.update({x['id']: x for x in g if x.get('geogrid_config_id') in want})
    if sorted(x['created_at'] for x in g)[len(g) // 2][:10] < oldest: break
    p += 1

def top3(ranks):
    cells = [v for row in ranks for v in row]
    return round(sum(1 for v in cells if isinstance(v, int) and v <= 3) * 100 / len(cells))

out = {}
for cid, L in want.items():
    active = {t['text'] for t in confs[cid]['search_terms'] if t['active']}
    latest = {}
    for x in hits.values():
        if x['geogrid_config_id'] == cid and (x['search_term'] not in latest or x['created_at'] > latest[x['search_term']]['created_at']):
            latest[x['search_term']] = x
    rows = []
    for term, x in sorted(latest.items()):
        full = lv_get(f"/geogrids/{x['id']}")
        n = len(full['ranks']) // 2
        size = len(full['ranks'])
        comps, leaders = [], []
        for c in full.get('competitors') or []:
            g = c.get('geogrid', {})
            leaders.append({'name': c['name'], 'solv': g.get('solv') or 0, 'reviews': c.get('reviews_count'),
                            'place_id': c.get('place_id'), 'maps_url': c.get('maps_url'), 'address': c.get('address')})
            r = c.get('geogrid', {}).get('ranks')
            center = r[n][n] if r else 'X'
            if isinstance(center, int) and center <= 3:
                comps.append({'name': c['name'], 'center_rank': center, 'reviews': c.get('reviews_count'),
                              'rating': c.get('rating'), 'place_id': c.get('place_id'), 'maps_url': c.get('maps_url'),
                              'address': c.get('address')})
        rows.append({'term': term, 'active_now': term in active, 'id': x['id'], 'date': x['created_at'][:10],
                     'spacing': f"{x['grid_point_distance']:g} {x['grid_distance_measure']}", 'size': size,
                     'center': [full['grid_center_lat'], full['grid_center_lng']],
                     'top3_pct': top3(full['ranks']), 'avg_rank': x['agr'], 'solv': x['solv'],
                     'center_rank': full['ranks'][n][n], 'url': x['public_url'],
                     'center_top3': sorted(comps, key=lambda c: c['center_rank']),
                     'grid_leaders': sorted([c for c in leaders if c['place_id'] != full.get('business_place_id')],
                                            key=lambda c: -c['solv'])[:3]})
        print(f"{L:10} {term:28} {x['created_at'][:10]} {size}x{size} {rows[-1]['spacing']:>6} top3 {rows[-1]['top3_pct']:>3}% avg {x['agr']} center {rows[-1]['center_rank']}"
              + ('' if term in active else '  (keyword now paused)'))
    spacings = {r['spacing'] for r in rows}
    std = all(r['spacing'] == '1 miles' and r['size'] == 13 for r in rows)
    cc = confs[cid]
    off = [r for r in rows if abs(r['center'][0] - cc['grid_center_lat']) > 0.005 or abs(r['center'][1] - cc['grid_center_lng']) > 0.005]
    if off: print(f'  !! {L}: {len(off)} scans centered away from the current config center (old settings)')
    out[L] = {'config': cid, 'standard': std, 'spacings': sorted(spacings), 'active_terms': sorted(active),
              'missing_active_terms': sorted(active - set(latest)), 'scans': rows}
    if not std:
        sizes = sorted({f"{r['size']}x{r['size']} at {r['spacing']}" for r in rows})
        print(f"  !! {L}: latest scans are {', '.join(sizes)}, not the 13x13 / 1 mi standard; "
              f"next scheduled scan {cc.get('scheduled_at') or 'unknown'}")
    out[L]['next_scan'] = cc.get('scheduled_at')
    if out[L]['missing_active_terms']: print(f"  !! {L}: no scan yet for {out[L]['missing_active_terms']}")
save(d, 'grids.json', out)
