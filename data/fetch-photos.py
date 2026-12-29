"""Finds a free Wikipedia photo for each player and records its address, author and licence.
A photo is used only when the article is about a footballer whose birth year fits the player's age.
The site shows the photos straight from Wikimedia, so nothing is downloaded. Output: public/faces.json."""
import json, re, sys, time, urllib.parse, urllib.request, urllib.error, os, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'football-game-photo-import/1.0 (python-urllib)'}
CACHE = os.path.join(ROOT, 'data/.cache'); os.makedirs(CACHE, exist_ok=True)
def get(url, tries=12):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): raise
            wait = min(120, int(e.headers.get('retry-after') or 0) + 1 or 5 * (i + 1)); print('told to wait', wait, flush=True); time.sleep(wait)
    raise RuntimeError('rate limited: ' + url)
def api(host, **q):
    q.update(action='query', format='json', formatversion='2'); return json.loads(get(f'https://{host}/w/api.php?' + urllib.parse.urlencode(q)))
LOWEST = int(sys.argv[1]) if len(sys.argv) > 1 else 78  # python3 data/fetch-photos.py 60
players = [p for p in json.load(open(ROOT + '/public/players.json')) if p['rating'] >= LOWEST]
def fits(p, page):
    d = page.get('description') or ''
    if not re.search('football|soccer', d, re.I) or 'women' in d.lower() or not page.get('pageimage') or not page.get('thumbnail'): return False
    y = re.search(r'(?:born|b\.)\s*(\d{4})|\((\d{4})\s*[–-]', d) or re.search(r'born (\d{4})()', page['title'])
    if p.get('age'): return bool(y) and int(y[1] or 0) in (2025 - p['age'], 2024 - p['age'])
    return not y or int(y[1] or y[2]) < 1992  # retired
state = CACHE + '/photo-pages.json'; found = json.load(open(state)) if os.path.exists(state) else {}
props = dict(prop='pageimages|description', piprop='thumbnail|name', pithumbsize='330', pilicense='free')
born = lambda p, back: f" (footballer, born {2025 - p['age'] - back})" if p.get('age') else ' (soccer)'
# Article titles for players whose name in the game is short or shared.
TITLES = dict(x.split('=') for x in '''Dida=Dida (footballer, born 1973)|Luis Díaz=Luis Díaz (footballer, born 1997)|Vivian=Dani Vivian|Álex Remiro=Álex Remiro|Amir Rrahmani=Amir Rrahmani|Ayoze=Ayoze Pérez|Balde=Alejandro Balde|Palhinha=João Palhinha|Álex Berenguer=Álex Berenguer|André-Franck Zambo Anguissa=André-Frank Zambo Anguissa|Brahim=Brahim Díaz|Éderson=Éderson (footballer, born 1999)|Fabinho=Fabinho (footballer, born 1993)|Ibañez=Roger Ibañez|Jonathan Burkardt=Jonathan Burkardt|Kim Min Jae=Kim Min-jae (footballer)|Nacho Fernández=Nacho (footballer, born 1990)|Oyarzabal=Mikel Oyarzabal|Pablo Barrios=Pablo Barrios (footballer, born 2003)|Parejo=Dani Parejo|Robin Koch=Robin Koch|Salem Al Dawsari=Salem Al-Dawsari|David Soria=David Soria (footballer, born 1993)|Gayà=José Gayà|Isi=Isi Palazón|Koke=Koke (footballer, born 1992)|Miguel Gutiérrez=Miguel Gutiérrez (footballer, born 2001)|Raíllo=Antonio Raíllo|Alexsandro=Alexsandro Ribeiro|Álvaro García=Álvaro García (footballer, born 1992)|Curtis Jones=Curtis Jones (footballer)|Diego Llorente=Diego Llorente|Douglas Luiz=Douglas Luiz|Fermín=Fermín López|Florentino=Florentino Luís|Javi Galán=Javi Galán|Julian Quiñones=Julián Quiñones|Ruiz de Galarreta=Iñigo Ruiz de Galarreta|Valentin Castellanos=Valentín Castellanos|Andrei Rațiu=Andrei Rațiu|Arnau Martínez=Arnau Martínez|Catena=Alejandro Catena|Fran García=Fran García (footballer, born 1999)|Guruzeta=Gorka Guruzeta|Kouadio Manu Koné=Manu Koné|Lee Kang In=Lee Kang-in|Luis Milla=Luis Milla (footballer, born 1994)|Moleiro=Alberto Moleiro|Nico González=Nico González (footballer, born 1998)|Nico Gonzalez=Nico González (footballer, born 2002)|Nicolás Domínguez=Nicolás Domínguez (footballer, born 1998)|Sergio Gómez=Sergio Gómez (footballer, born 2000)|Sergio Herrera=Sergio Herrera (footballer, born 1993)|André=André Trindade|Cucho=Cucho Hernández|De Frutos=Jorge de Frutos|Diego López=Diego López (footballer, born 2002)|Dodô=Dodô (footballer, born 1998)|Hugo Duro=Hugo Duro|Jamie Gittens=Jamie Gittens|Jauregizar=Mikel Jauregizar|João Gomes=João Gomes (footballer, born 2001)|Julian Chabot=Jeff Chabot|Lucas Torró=Lucas Torró|Marc Roca=Marc Roca|Natan=Natan (footballer, born 2001)|Óscar Valentín=Óscar Valentín|Puado=Javi Puado|Rubén García=Rubén García (footballer, born 1993)|Samú Costa=Samú Costa|Santi Comesaña=Santi Comesaña|Zubeldia=Igor Zubeldia|Salem Al Dawsari=Salem Al-Dawsari'''.split('|'))
ENDINGS = [lambda p: '', lambda p: ' (footballer)', lambda p: born(p, 0), lambda p: born(p, 1)]
step = CACHE + f'/photo-step-{LOWEST}.json'; done = json.load(open(step)) if os.path.exists(step) else 0
title = lambda p, ending: TITLES.get(p['name']) or p['name'] + ending(p)
for n, ending in enumerate(ENDINGS):
    if n < done: continue
    todo = [p for p in players if p['id'] not in found]
    for i in range(0, len(todo), 50):
        part = todo[i:i+50]; q = api('en.wikipedia.org', titles='|'.join(title(p, ending) for p in part), redirects='1', pilimit='50', **props)['query']
        alias = {a['from']: a['to'] for k in ('normalized', 'redirects') for a in q.get(k, [])}; pages = {x['title']: x for x in q['pages']}
        for p in part:
            t = title(p, ending)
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
files = sorted({f['file'] for f in found.values()}); saved = CACHE + '/photo-credits.json'; credit = json.load(open(saved)) if os.path.exists(saved) else {}
files = [f for f in files if f.replace('_', ' ') not in credit]
strip = lambda s: re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', s or '')).strip()
for i in range(0, len(files), 50):
    q = api('commons.wikimedia.org', titles='|'.join('File:' + f for f in files[i:i+50]), prop='imageinfo', iiprop='extmetadata|url', iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl')['query']
    back = {a['to']: a['from'] for a in q.get('normalized', [])}
    for x in q['pages']:
        m = x.get('imageinfo', [{}])[0].get('extmetadata', {})
        if m.get('LicenseShortName'): credit[back.get(x['title'], x['title'])[5:].replace('_', ' ')] = {'by': strip(m.get('Artist', {}).get('value'))[:120], 'license': m['LicenseShortName']['value'], 'page': x['imageinfo'][0]['descriptionurl']}
    json.dump(credit, open(saved, 'w')); time.sleep(.3)
out = {}
for p in players:
    f = found.get(p['id']); c = f and credit.get(f['file'].replace('_', ' '))
    if not c: continue
    out[p['id']] = [f['url'], c['by'], c['license'], c['page']]
json.dump(out, open(ROOT + '/public/faces.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('DONE', len(out), 'of', len(players), flush=True)
