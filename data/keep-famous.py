"""Keeps only famous players with a free photo: every retired star, every player with a name in public/arabic.js,
then the ones whose Wikipedia article is read the most (weighed with their rating).
Run after fetch-players.js, build-csv.js and fetch-photos.py. Rewrites public/players.json and public/faces.json."""
import json, math, os, re, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CACHE = ROOT + '/data/.cache'
KEEP = next((int(a) for a in sys.argv[1:] if a.isdigit()), 300)
UA = {'User-Agent': 'football-game-photo-import/1.0 (python-urllib)'}
load = lambda p, d=None: json.load(open(p)) if os.path.exists(p) else d
def get(**q):
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode(dict(q, action='query', format='json', formatversion='2'))
    for i in range(15):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): raise
            time.sleep(min(120, int(e.headers.get('retry-after') or 5) + 1))
    raise SystemExit('rate limited, run it again later')
pages = load(CACHE + '/photo-pages.json'); faces = load(ROOT + '/public/faces.json'); saved = CACHE + '/views.json'; views = load(saved, {})
todo = sorted({pages[i]['title'] for i in faces} - set(views))
for i in range(0, len(todo), 50):
    part = todo[i:i+50]; more = {}; seen = {}
    while True:
        r = get(titles='|'.join(part), prop='pageviews', pvipdays='60', **more)
        for x in r['query']['pages']:
            if 'pageviews' in x: seen[x['title']] = sum(v or 0 for v in x['pageviews'].values())
        if 'continue' not in r: break
        more = r['continue']; time.sleep(1)
    views.update(seen); json.dump(views, open(saved, 'w')); print(len(views), flush=True); time.sleep(1)
players = load(ROOT + '/public/players.json'); arabic = set(re.findall(r'[`|]([^=|`]+)=', open(ROOT + '/public/arabic.js').read()))
fame = lambda p: (p['league'] == 'Icons' or p['name'] in arabic) * 100 + math.log(views.get(pages[p['id']]['title'], 0) + 1) + .15 * p['rating']
known = sorted((p for p in players if p['id'] in faces), key=fame, reverse=True)
json.dump([[p['name'], p['rating'], p['positions'][0], p['league'], fame(p)] for p in known], open(CACHE + '/ranked.json', 'w'), ensure_ascii=False)
if '--dry' in sys.argv: raise SystemExit('ranked')
keep = known[:KEEP]
# enough choice for every place in the team: at least 16 players each
for place in ('GK', 'RB', 'CB', 'LB', 'CM', 'RW', 'ST', 'LW'):
    has = [p for p in keep if place in p['positions']]; keep += [p for p in known if place in p['positions'] and p not in keep][:max(0, 16 - len(has))]
ids = {p['id'] for p in keep}
json.dump([p for p in players if p['id'] in ids], open(ROOT + '/public/players.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({i: f for i, f in faces.items() if i in ids}, open(ROOT + '/public/faces.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('kept', len(ids))
