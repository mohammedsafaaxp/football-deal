"""Finds a free Wikipedia photo for each player rated 78+ and records its author and licence.
A photo is used only when the article is about a footballer whose birth year fits the player's age.
Output: data/.photos/<id>.webp, data/photos.json (credits)."""
import json, re, sys, time, urllib.parse, urllib.request, urllib.error, os, io, unicodedata
from PIL import Image, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'football-game-photo-import/1.0 (python-urllib)'}
CACHE = os.path.join(ROOT, 'data/.cache'); os.makedirs(CACHE, exist_ok=True); os.makedirs(ROOT + '/data/.photos', exist_ok=True)
def get(url, tries=12):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): raise
            wait = min(120, int(e.headers.get('retry-after') or 0) + 1 or 5 * (i + 1)); print('told to wait', wait, flush=True); time.sleep(wait)
    raise RuntimeError('rate limited: ' + url)
def api(host, **q):
    q.update(action='query', format='json', formatversion='2'); return json.loads(get(f'https://{host}/w/api.php?' + urllib.parse.urlencode(q)))
players = [p for p in json.load(open(ROOT + '/docs/players.json')) if p['rating'] >= 78]
def fits(p, page):
    d = page.get('description') or ''
    if not re.search('football|soccer', d, re.I) or 'women' in d.lower() or not page.get('pageimage') or not page.get('thumbnail'): return False
    y = re.search(r'(?:born|b\.)\s*(\d{4})|\((\d{4})\s*[–-]', d)
    if p.get('age'): return bool(y) and int(y[1] or 0) in (2025 - p['age'], 2024 - p['age'])
    return not y or int(y[1] or y[2]) < 1992  # retired
state = CACHE + '/photo-pages.json'; found = json.load(open(state)) if os.path.exists(state) else {}
props = dict(prop='pageimages|description', piprop='thumbnail|name', pithumbsize='330', pilicense='free')
born = lambda p, back: f" (footballer, born {2025 - p['age'] - back})" if p.get('age') else ' (soccer)'
ENDINGS = [lambda p: '', lambda p: ' (footballer)', lambda p: born(p, 0), lambda p: born(p, 1)]
step = CACHE + '/photo-step.json'; done = json.load(open(step)) if os.path.exists(step) else 0
for n, ending in enumerate(ENDINGS):
    if n < done: continue
    todo = [p for p in players if p['id'] not in found]
    for i in range(0, len(todo), 50):
        part = todo[i:i+50]; q = api('en.wikipedia.org', titles='|'.join(p['name'] + ending(p) for p in part), redirects='1', pilimit='50', **props)['query']
        alias = {a['from']: a['to'] for k in ('normalized', 'redirects') for a in q.get(k, [])}; pages = {x['title']: x for x in q['pages']}
        for p in part:
            t = p['name'] + ending(p)
            for _ in range(4): t = alias.get(t, t)
            if t in pages and fits(p, pages[t]): found[p['id']] = {'title': t, 'file': pages[t]['pageimage'], 'url': pages[t]['thumbnail']['source']}
        json.dump(found, open(state, 'w')); time.sleep(1.5)
    json.dump(n + 1, open(step, 'w')); print('titles', n, len(found), '/', len(players), flush=True)
json.dump(found, open(state, 'w'))
missed = CACHE + '/photo-missed.json'; none = set(json.load(open(missed))) if os.path.exists(missed) else set()
fold = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum() or c == ' ')
for p in players:
    if p['id'] in found or p['id'] in none or p['rating'] < 84: continue
    q = api('en.wikipedia.org', generator='search', gsrsearch=f"{p['name']} footballer {p['club']} {p['nation']}", gsrlimit='5', pilimit='5', **props).get('query', {})
    for x in sorted(q.get('pages', []), key=lambda x: x['index']):
        if fits(p, x) and set(fold(x['title']).split()) & {w for w in fold(p['name']).split() if len(w) > 2}: found[p['id']] = {'title': x['title'], 'file': x['pageimage'], 'url': x['thumbnail']['source']}; break
    else: none.add(p['id'])
    json.dump(found, open(state, 'w')); json.dump(list(none), open(missed, 'w'))
    time.sleep(1.5)
json.dump(found, open(state, 'w')); json.dump(list(none), open(missed, 'w')); print('after search', len(found), flush=True)
files = sorted({f['file'] for f in found.values()}); credit = {}
strip = lambda s: re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', s or '')).strip()
for i in range(0, len(files), 50):
    q = api('commons.wikimedia.org', titles='|'.join('File:' + f for f in files[i:i+50]), prop='imageinfo', iiprop='extmetadata|url', iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl')['query']
    back = {a['to']: a['from'] for a in q.get('normalized', [])}
    for x in q['pages']:
        m = x.get('imageinfo', [{}])[0].get('extmetadata', {})
        if m.get('LicenseShortName'): credit[back.get(x['title'], x['title'])[5:].replace('_', ' ')] = {'by': strip(m.get('Artist', {}).get('value'))[:120], 'license': m['LicenseShortName']['value'], 'page': x['imageinfo'][0]['descriptionurl']}
    time.sleep(.3)
out = {}
for p in players:
    f = found.get(p['id']); c = f and credit.get(f['file'].replace('_', ' '))
    if not c: continue
    path = f"{ROOT}/data/.photos/{p['id']}.webp"
    if not os.path.exists(path):
        try: im = ImageOps.exif_transpose(Image.open(io.BytesIO(get(f['url'])))).convert('RGB')
        except Exception as e: print('skip', p['name'], e, flush=True); continue
        w, h = im.size; s = min(w, h); left = (w - s) // 2; im.crop((left, 0, left + s, s)).resize((200, 200), Image.LANCZOS).save(path, 'WEBP', quality=80); time.sleep(.4)
    out[p['id']] = {'name': p['name'], **c}
json.dump(out, open(ROOT + '/data/photos.json', 'w'), ensure_ascii=False, indent=0); print('DONE', len(out), 'of', len(players), flush=True)
