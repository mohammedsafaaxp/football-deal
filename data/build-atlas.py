"""Packs data/.cache-independent photos (docs/photos-src/*.webp) into sheets of 100 and writes docs/faces.json: id -> [sheet, cell, author, licence, page]."""
import json, os
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); credit = json.load(open(R + '/data/photos.json'))
order = [p['id'] for p in json.load(open(R + '/docs/players.json')) if p['id'] in credit]; faces = {}
os.makedirs(R + '/docs/photos', exist_ok=True)
for s in range(0, len(order), 100):
    sheet = Image.new('RGB', (1800, 1800), '#8fd3ff')
    for i, id in enumerate(order[s:s+100]):
        sheet.paste(Image.open(f'{R}/data/.photos/{id}.webp').resize((180, 180)), (i % 10 * 180, i // 10 * 180)); c = credit[id]
        faces[id] = [s // 100, i, c['by'], c['license'], c['page']]
    sheet.save(f'{R}/docs/photos/{s // 100}.webp', 'WEBP', quality=74)
json.dump(faces, open(R + '/docs/faces.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(faces), 'faces')
