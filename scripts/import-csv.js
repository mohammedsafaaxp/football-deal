// node scripts/import-csv.js players.csv  ->  public/players.json
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(Boolean));
}

// Accepted column names, compared without case, spaces or punctuation.
const NAMES = {
  id: ['id', 'playerid', 'sofifaid', 'eaid'], name: ['shortname', 'commonname', 'name', 'playername', 'player', 'longname', 'fullname'],
  rating: ['overall', 'ovr', 'overallrating', 'rating'], positions: ['playerpositions', 'positions', 'position', 'pos'],
  altPositions: ['alternativepositions', 'alternatepositions', 'altpositions'],
  club: ['clubname', 'club', 'team', 'teamname'], league: ['leaguename', 'league'], nation: ['nationalityname', 'nationality', 'nation', 'country'],
  age: ['age'], height: ['heightcm', 'height'], foot: ['preferredfoot', 'foot'], weakFoot: ['weakfoot'], skillMoves: ['skillmoves'],
  pace: ['pace', 'pac'], shooting: ['shooting', 'sho'], passing: ['passing', 'pas'], dribbling: ['dribbling', 'dri'], defending: ['defending', 'def'], physical: ['physical', 'physic', 'physicality', 'phy'],
};
const STATS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

export function convert(text) {
  const [header, ...rows] = parseCsv(text);
  const keys = header.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const at = Object.fromEntries(Object.entries(NAMES).map(([k, names]) => [k, names.map(n => keys.indexOf(n)).find(i => i >= 0) ?? -1]));
  const missing = ['name', 'rating', 'positions'].filter(k => at[k] < 0);
  if (missing.length) throw Error('Missing columns: ' + missing.join(', ') + '. Found: ' + header.join(', '));
  const used = new Set(); let skipped = 0; const players = [];
  rows.forEach((row, n) => {
    const get = k => (row[at[k]] ?? '').trim();
    const number = k => get(k) !== '' && Number.isFinite(parseFloat(get(k))) ? Math.round(parseFloat(get(k))) : null;
    const rating = number('rating');
    if (!get('name') || rating === null) { skipped++; return; }
    let id = (get('id') || 'p' + (n + 1)).replace(/[^\w-]/g, '-');
    while (used.has(id)) id += '-' + (n + 1);
    used.add(id);
    const positions = [...new Set((get('positions') + ',' + get('altPositions')).split(/[,;|/\s]+/).map(p => p.replace(/[^A-Za-z]/g, '').toUpperCase()).filter(Boolean))];
    players.push({ id, name: get('name'), rating, positions, club: get('club'), league: get('league'), nation: get('nation'), age: number('age'),
      height: get('height'), foot: get('foot'), weakFoot: number('weakFoot'), skillMoves: number('skillMoves'), stats: Object.fromEntries(STATS.map(k => [k, number(k)])) });
  });
  return { players, skipped, absent: Object.keys(at).filter(k => at[k] < 0) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { console.error('Usage: npm run import -- players.csv'); process.exit(2); }
  const { players, skipped, absent } = convert(readFileSync(process.argv[2], 'utf8'));
  writeFileSync(new URL('../public/players.json', import.meta.url), JSON.stringify(players));
  console.log(`${players.length} players, ${skipped} rows skipped, columns not found: ${absent.join(', ') || 'none'}`);
}
