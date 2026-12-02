"""Shared helpers for the GBP Performance Audit scripts."""
import json, os, sys, time
from pathlib import Path
import requests, yaml

# Client configs (clients/<slug>.yaml) and runs (runs/<slug>-YYYY-MM/) live outside the skill,
# in a private workspace, so no client data ships with the scripts.
ROOT = Path(os.environ.get('GBP_AUDIT_HOME', '~/Projects/Pesty/gbp-performance-audit')).expanduser()
HERE = Path(__file__).resolve().parent


def load(slug):
    cfg = yaml.safe_load(open(ROOT / 'clients' / f'{slug}.yaml'))
    cfg['leads_dir'] = os.path.expanduser(cfg['leads_dir'])
    return cfg


def run_dir(slug, run=None):
    if run is None:
        runs = sorted(p for p in (ROOT / 'runs').glob(f'{slug}-*') if p.is_dir())
        if not runs:
            sys.exit(f'no run dir for {slug}; create runs/{slug}-YYYY-MM/')
        return runs[-1]
    return ROOT / 'runs' / run


def save(d, name, obj):
    (d / name).write_text(json.dumps(obj, indent=1, default=str))
    print('wrote', d / name)


def read(d, name):
    return json.loads((d / name).read_text())


def gbp_headers():
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request
    t = json.loads((Path.home() / '.google_token_pesty_gbp.json').read_text())
    c = Credentials(token=None, refresh_token=t['refresh_token'], token_uri=t['token_uri'],
                    client_id=t['client_id'], client_secret=t['client_secret'])
    c.refresh(Request())
    return {'Authorization': f'Bearer {c.token}'}


LV = 'https://api.localviking.com'


def lv_get(path, **params):
    key = open(os.path.expanduser('~/.localviking_api_key')).read().strip()
    h = {'Authorization': f'Token {key}', 'Accept': 'application/json'}
    for a in range(4):
        try:
            r = requests.get(LV + path, headers=h, params=params, timeout=60)
        except (requests.Timeout, requests.ConnectionError):
            if a == 3: raise
            time.sleep(3 * (a + 1)); continue
        if r.status_code in (429, 502, 503, 504):
            time.sleep(3 * (a + 1)); continue
        r.raise_for_status(); return r.json()
    r.raise_for_status()


def dfs_auth():
    return tuple(open(os.path.expanduser('~/.dataforseo_api_key')).read().strip().split(':', 1))


def digits(p):
    d = ''.join(ch for ch in (p or '') if ch.isdigit())
    return d[-10:]
