"""Step 3: profile identity (name, categories, linked page, phones, UTM) from the GBP API.
Usage: python3 profiles.py <slug> [run]"""
import sys, re, requests
from urllib.parse import urlparse, parse_qs
from common import load, run_dir, save, gbp_headers, digits

cfg = load(sys.argv[1]); d = run_dir(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
H = gbp_headers()
mask = 'name,title,categories,storefrontAddress,phoneNumbers,websiteUri,latlng,metadata'
out = {}
for L in cfg['locations']:
    r = requests.get(f"https://mybusinessbusinessinformation.googleapis.com/v1/locations/{L['gbp_id']}",
                     headers=H, params={'readMask': mask}).json()
    ph = r.get('phoneNumbers', {})
    phones = [p for p in [ph.get('primaryPhone')] + ph.get('additionalPhones', []) if p]
    web = r.get('websiteUri') or ''
    utm = (parse_qs(urlparse(web).query).get('utm_campaign') or [None])[0]
    cats = r.get('categories', {})
    out[L['name']] = {
        'title': r.get('title'),
        'primary_category': cats.get('primaryCategory', {}).get('displayName'),
        'additional_categories': [c.get('displayName') for c in cats.get('additionalCategories', [])],
        'website': web, 'landing_page': web.split('?')[0], 'utm_campaign': utm,
        'phones': phones, 'phone_digits': [digits(p) for p in phones],
        'address': ', '.join(r.get('storefrontAddress', {}).get('addressLines', []) + [r.get('storefrontAddress', {}).get('locality', '')]),
        'place_id': r.get('metadata', {}).get('placeId'), 'maps_uri': r.get('metadata', {}).get('mapsUri'),
        'latlng': r.get('latlng'),
    }
    o = out[L['name']]
    print(f"{L['name']}: {o['title']} | {o['primary_category']} + {o['additional_categories']}\n  link {o['landing_page']} utm={utm}\n  phones {phones}")
    if not utm:
        print('  !! no utm_campaign on the website link: website leads cannot be attributed')
save(d, 'profiles.json', out)
