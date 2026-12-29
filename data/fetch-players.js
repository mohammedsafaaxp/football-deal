// Reads club squads from the public API at https://api.msmc.cc/fc26/ (limit: 150 requests per 5 minutes).
// One request per club, 2.2 s apart; finished clubs are kept in data/.cache so a stopped run continues.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const LEAGUES = {
  'Premier League': "Arsenal|Aston Villa|AFC Bournemouth|Brentford|Brighton|Burnley|Chelsea|Crystal Palace|Everton|Fulham|Leeds United|Liverpool|Manchester City|Man Utd|Newcastle Utd|Nott'm Forest|Spurs|Sunderland|West Ham|Wolves",
  LALIGA: 'D. Alavés|Athletic Club|Atlético de Madrid|FC Barcelona|Real Betis|Celta|Elche CF|RCD Espanyol|Getafe CF|Girona FC|Levante UD|RCD Mallorca|CA Osasuna|R. Oviedo|Rayo Vallecano|Real Madrid|Real Sociedad|Sevilla FC|Valencia CF|Villarreal CF',
  'Serie A': 'Bergamo Calcio|Bologna|Cagliari|Como|Cremonese|Fiorentina|Genoa|Hellas Verona|Juventus|Latium|Lecce|Lombardia FC|Milano FC|SSC Napoli|Parma|Pisa|AS Roma|Sassuolo|Torino|Udinese',
  Bundesliga: "FC Augsburg|FC Bayern München|Borussia Dortmund|Frankfurt|SC Freiburg|Hamburger SV|Heidenheim|TSG Hoffenheim|1. FC Köln|RB Leipzig|Leverkusen|1. FSV Mainz 05|M'gladbach|FC St. Pauli|VfB Stuttgart|Union Berlin|SV Werder Bremen|VfL Wolfsburg",
  'Ligue 1': 'Angers SCO|AJ Auxerre|Stade Brestois 29|Havre AC|RC Lens|LOSC Lille|FC Lorient|OL|OM|FC Metz|AS Monaco|FC Nantes|OGC Nice|Paris FC|Paris SG|Stade Rennais FC|Strasbourg|Toulouse FC',
  'Saudi Pro League': 'Al Hilal|Al Nassr|Al Ittihad|Al Ahli|Al Qadsiah|Al Shabab|Al Ettifaq|Neom',
  MLS: 'Inter Miami CF|LAFC|LA Galaxy|Atlanta United',
};
// Clubs without a licence in the game appear there under an invented name.
const CLUB = { 'Man Utd': 'Manchester Utd', Spurs: 'Tottenham', Frankfurt: 'Eintracht Frankfurt', 'Lombardia FC': 'Inter', 'Milano FC': 'AC Milan', 'Bergamo Calcio': 'Atalanta', Latium: 'Lazio' };
const dir = new URL('.cache/', import.meta.url); mkdirSync(dir, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const num = v => v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v);
const players = new Map(), problems = [];
for (const [league, clubs] of Object.entries(LEAGUES)) for (const club of clubs.split('|')) {
  const file = new URL(encodeURIComponent(club).replaceAll("'", '_') + '.json', dir);
  if (!existsSync(file)) {
    await wait(2200);
    const r = await fetch('https://api.msmc.cc/api/fc26/team/' + encodeURIComponent(club) + '/M');
    if (r.status === 429) throw Error('Rate limit reached; run again in ' + (r.headers.get('retry-after') ?? 300) + ' s');
    const body = r.ok ? await r.json() : null;
    if (!Array.isArray(body) || !body.length) { problems.push(club + ' (' + r.status + ')'); continue; }
    writeFileSync(file, JSON.stringify(body)); console.log(club, body.length);
  }
  for (const p of JSON.parse(readFileSync(file))) {
    if (p.GENDER !== 'M' || p.Team !== club || !num(p.OVR)) { problems.push(`${club}: skipped ${p.Name}`); continue; }
    const keeper = p.Position === 'GK', g = k => num(p['GK ' + k]);
    players.set(p.ID, { id: String(p.ID), name: p.Name, rating: num(p.OVR), positions: [...new Set([p.Position, ...(p['Alternative positions'] ?? [])])],
      club: CLUB[club] ?? club, league, nation: p.Nation, age: num(p.Age), height: String(p.Height ?? '').split(' / ')[0], foot: p['Preferred foot'], weakFoot: num(p['Weak foot']), skillMoves: num(p['Skill moves']),
      stats: { pace: num(p.PAC), shooting: num(p.SHO), passing: num(p.PAS), dribbling: num(p.DRI), defending: num(p.DEF), physical: num(p.PHY) },
      ...(keeper ? { gk: { diving: g('Diving'), handling: g('Handling'), kicking: g('Kicking'), reflexes: g('Reflexes'), positioning: g('Positioning') } } : {}), styles: p['play style'] ?? [] });
  }
}
// Retired players are not in that API: they come from the hand-written list, marked as estimates.
const { convert } = await import('../scripts/import-csv.js');
const icons = convert(readFileSync(new URL('players.csv', import.meta.url), 'utf8')).players.filter(p => p.league === 'Icons')
  .map(({ id, name, rating, positions, club, league, nation }) => ({ id: 'icon-' + id, name, rating, positions, club, league, nation, estimated: true }));
const list = [...players.values(), ...icons].sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
writeFileSync(new URL('../public/players.json', import.meta.url), JSON.stringify(list));
console.log(`DONE ${players.size} current + ${icons.length} retired. Problems: ${problems.join('; ') || 'none'}`);
