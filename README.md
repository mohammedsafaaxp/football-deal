# صفقة الكرة

لعبة كرة قدم بالعربي: افتح المغلفات، كوّن تشكيلتك، والعب المباراة ضد الكمبيوتر أو صديق على نفس الجهاز.

- **الموقع:** ملفاته بمجلد `docs/`، وينشره GitHub Pages مباشرة. أي تعديل على `main` ينتشر وحده.
- **تجربة محلية:** `cd docs && python3 -m http.server`
- **الاختبارات:** `npm test`
- **تحديث اللاعبين الحاليين:** `node data/fetch-players.js`، من https://api.msmc.cc/fc26/ . تقييمات المعتزلين تقديرية، وقائمتهم بـ `data/build-csv.js`.
- **تحديث الصور:** `python3 data/fetch-photos.py` ثم `python3 data/build-atlas.py`. الصور من ويكيميديا كومنز، وأسماء المصورين والتراخيص تظهر بصفحة التراخيص بالموقع.
- **النشر على Cloudflare:** Workers & Pages ← Create ← Import a repository، واختار هذا المستودع. الاسم `football-deal-players` وأمر النشر `npx wrangler deploy`. بعدها كل تعديل على `main` ينتشر وحده.
- **الغرف الأونلاين:** تشتغل على Cloudflare بس، وتختفي وحدها على GitHub Pages.

لعبة غير رسمية، وما إلها علاقة بـ EA أو أي نادي.
