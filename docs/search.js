// Search logic, shared by the page and the Worker API.
import { isArabic, matchesArabic } from './arabic.js?v=7d09c140';
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/ı/g, 'i').toLowerCase().trim();

const SORTS = ['rating', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'name'];
// For a goalkeeper the source reuses the six outfield columns for diving, handling and so on, so keepers rank last there.
const value = (p, key) => key === 'rating' ? p.rating : p.gk ? -1 : p.stats?.[key] ?? -1;
const whole = (raw, fallback, min, max) => {
  if (raw === null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function search(players, params) {
  const q = fold(params.get('q')), get = k => fold(params.get(k));
  const [position, league, club, nation] = ['position', 'league', 'club', 'nation'].map(get);
  const min = whole(params.get('min'), 0, 0, 99), max = whole(params.get('max'), 99, 0, 99);
  const sort = SORTS.includes(params.get('sort')) ? params.get('sort') : 'rating';
  const limit = whole(params.get('limit'), 24, 1, 100), page = whole(params.get('page'), 1, 1, 100000);
  const found = players.filter(p => p.rating >= min && p.rating <= max
    && (!q || (isArabic(q) ? matchesArabic(p.name, params.get('q')) : fold(p.name).includes(q)))
    && (!position || p.positions.some(x => fold(x) === position))
    && (!league || fold(p.league) === league)
    && (!club || fold(p.club) === club)
    && (!nation || fold(p.nation) === nation));
  found.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name)
    : value(b, sort) - value(a, sort) || b.rating - a.rating || a.name.localeCompare(b.name));
  return { total: found.length, page, pages: Math.ceil(found.length / limit), players: found.slice((page - 1) * limit, page * limit) };
}

export function filters(players) {
  const list = pick => [...new Set(players.flatMap(pick).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { positions: list(p => p.positions), leagues: list(p => p.league), nations: list(p => p.nation), clubs: list(p => p.club) };
}
