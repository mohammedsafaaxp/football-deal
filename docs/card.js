// Drawing of players: stickers, faces, flags.
export const safe = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const PLACE = { GK: 'حارس مرمى', RB: 'ظهير أيمن', RWB: 'ظهير جناح أيمن', CB: 'قلب دفاع', LB: 'ظهير أيسر', LWB: 'ظهير جناح أيسر', CDM: 'ارتكاز', CM: 'وسط', CAM: 'صانع ألعاب', RM: 'وسط أيمن', LM: 'وسط أيسر', RW: 'جناح أيمن', LW: 'جناح أيسر', CF: 'مهاجم متأخر', ST: 'رأس حربة' };
export const STAT = { pace: 'السرعة', shooting: 'التسديد', passing: 'التمرير', dribbling: 'المراوغة', defending: 'الدفاع', physical: 'البدنية' };
export const GK = { diving: 'الارتماء', handling: 'مسك الكرة', kicking: 'ركل الكرة', reflexes: 'ردة الفعل', positioning: 'التمركز' };
export const LEAGUES = { 'Premier League': 'الدوري الإنكليزي', LALIGA: 'الدوري الإسباني', 'Serie A': 'الدوري الإيطالي', Bundesliga: 'الدوري الألماني', 'Ligue 1': 'الدوري الفرنسي', 'Saudi Pro League': 'الدوري السعودي', MLS: 'الدوري الأمريكي', Icons: 'أساطير معتزلين' };
const ISO = 'Argentina AR,Brazil BR,France FR,Spain ES,Germany DE,Italy IT,Portugal PT,Netherlands NL,Holland NL,Belgium BE,Croatia HR,Morocco MA,Algeria DZ,Egypt EG,Tunisia TN,Senegal SN,Nigeria NG,Ghana GH,Cameroon CM,Ivory Coast CI,Côte d\'Ivoire CI,Mali ML,Guinea GN,DR Congo CD,Congo DR CD,Gabon GA,Iraq IQ,Saudi Arabia SA,Türkiye TR,Turkey TR,Uruguay UY,Colombia CO,Ecuador EC,Chile CL,Peru PE,Paraguay PY,Venezuela VE,Mexico MX,United States US,Canada CA,Jamaica JM,Japan JP,Korea Republic KR,South Korea KR,Australia AU,New Zealand NZ,Norway NO,Sweden SE,Denmark DK,Finland FI,Iceland IS,Poland PL,Czechia CZ,Czech Republic CZ,Slovakia SK,Slovenia SI,Hungary HU,Austria AT,Switzerland CH,Serbia RS,Bosnia and Herzegovina BA,Montenegro ME,Kosovo XK,Albania AL,North Macedonia MK,Greece GR,Romania RO,Bulgaria BG,Ukraine UA,Russia RU,Georgia GE,Armenia AM,Uzbekistan UZ,Israel IL,Ireland IE,Republic of Ireland IE,Burkina Faso BF,Angola AO,Mozambique MZ,Cape Verde Islands CV,Cabo Verde CV,Gambia GM,Togo TG,Benin BJ,Zambia ZM,Costa Rica CR,Panama PA,Honduras HN,Suriname SR,Jordan JO,Syria SY,Iran IR,Luxembourg LU,Libya LY,Indonesia ID,Central African Republic CF,Burundi BI,Guinea-Bissau GW,Zimbabwe ZW,Equatorial Guinea GQ,Dominican Republic DO,Malaysia MY,Estonia EE,Comoros KM,Sierra Leone SL,Tanzania TZ,Cyprus CY,South Africa ZA,Haiti HT,Niger NE,Lithuania LT,El Salvador SV,Trinidad and Tobago TT,Latvia LV,Moldova MD';
const flags = new Map(ISO.split(',').map(x => [x.slice(0, -3), String.fromCodePoint(...[...x.slice(-2)].map(c => 127397 + c.charCodeAt()))]));
for (const [n, c] of [['England', 'gbeng'], ['Scotland', 'gbsct'], ['Wales', 'gbwls']]) flags.set(n, String.fromCodePoint(0x1F3F4, ...[...c].map(x => 0xE0000 + x.charCodeAt()), 0xE007F));
export const flag = nation => flags.get(nation) ?? '';
export const statsOf = p => p.gk ? Object.entries(p.gk).map(([k, v]) => [GK[k], v]) : p.stats ? Object.entries(p.stats).map(([k, v]) => [STAT[k], v]) : [];
export const photos = {}; // id -> [sheet, cell, author, licence, page], filled at start
const KITS = [['#e4245f', '#fff'], ['#1f4fd8', '#fff'], ['#fff', '#2b0b20'], ['#2b0b20', '#ffd60a'], ['#ffd60a', '#2b0b20'], ['#0e8f8a', '#fff'], ['#7a1fa2', '#fff']];
export function face(p) {
  const f = photos[p.id];
  if (f) return `<span class="face" aria-hidden="true" style="background-image:url(photos/${Number(f[0])}.webp);background-position:${f[1] % 10 / 9 * 100}% ${Math.floor(f[1] / 10) / 9 * 100}%"></span>`;
  // No free photo: a shirt in the club's own pair of colours.
  const kits = p.league === 'Icons' ? KITS.filter(k => k[0] !== '#ffd60a') : KITS;
  const [a, b] = kits[[...String(p.club)].reduce((n, c) => (n * 31 + c.charCodeAt()) >>> 0, 7) % kits.length], mark = p.name.split(' ').map(w => [...w][0]).filter(Boolean).slice(0, 2).join('');
  return `<span class="face shirt" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M32 22 8 36l10 20 11-5v43h42V51l11 5 10-20-24-14c-4 9-32 9-36 0z" fill="${a}" stroke="#2b0b20" stroke-width="2.5" stroke-linejoin="round"/><text x="50" y="70" text-anchor="middle" font-size="24" fill="${b}">${safe(mark)}</text></svg></span>`;
}
export function sticker(p, { big = false, place = p.positions[0], tag = 'span', attrs = '' } = {}) {
  return `<${tag} class="sticker${big ? ' big' : ''}${p.league === 'Icons' ? ' legend' : ''}" ${attrs}><span class="photo">${face(p)}<b class="rate">${safe(p.rating)}</b><span class="flag">${flag(p.nation)}</span></span><span class="who"><b><bdi>${safe(p.name)}</bdi></b><small>${PLACE[place] ?? safe(place)}</small><small dir="ltr">${safe(p.club)}</small></span></${tag}>`;
}
