"""Downloads the photos listed in public/faces.json and keeps a small copy of each in public/photos/, so the site
does not depend on another server. Waits when Wikimedia asks it to. Can be stopped and run again."""
import io, json, os, time, urllib.error, urllib.request
from PIL import Image, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/public/photos'; os.makedirs(OUT, exist_ok=True)
faces = json.load(open(ROOT + '/public/faces.json')); UA = {'User-Agent': 'football-game-photo-import/1.0 (python-urllib)'}
def mark():
    for i, f in faces.items(): f[4:] = [1] if os.path.exists(f'{OUT}/{i}.webp') else []
    json.dump(faces, open(ROOT + '/public/faces.json', 'w'), ensure_ascii=False, separators=(',', ':'))
mark()
for i, f in faces.items():
    path = f'{OUT}/{i}.webp'
    if os.path.exists(path): continue
    for n in range(20):
        try: raw = urllib.request.urlopen(urllib.request.Request(f[0], headers=UA), timeout=30).read(); break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): print('skip', i, e.code, flush=True); raw = None; break
            wait = int(e.headers.get('retry-after') or 5) + 1; print('wait', wait, flush=True); time.sleep(wait)
    else: raw = None
    if not raw: continue
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB'); im.thumbnail((330, 440)); im.save(path, 'WEBP', quality=80); time.sleep(.5)
mark(); print('DONE', len(os.listdir(OUT)), 'of', len(faces), flush=True)
