import { search, filters } from '../public/search.js';
export { Room } from './room.js';
export { Lobby } from './lobby.js';

let cache;
async function load(env, url) {
  if (!cache) {
    const response = await env.ASSETS.fetch(new URL('/players.json', url));
    if (!response.ok) throw Error('players.json is missing');
    cache = await response.json();
  }
  return cache;
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: {
  'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*',
  'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/lobby') return request.method === 'POST' ? env.LOBBY.get(env.LOBBY.idFromName('world')).fetch(request) : json({ error: 'POST فقط' }, 405);
    const room = url.pathname.match(/^\/api\/rooms(?:\/([A-HJ-NP-Z2-9]{6}))?$/);
    if (room) {
      if (!room[1] && request.method !== 'POST') return json({ error: 'POST فقط' }, 405);
      const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = room[1] ?? [...crypto.getRandomValues(new Uint8Array(6))].map(n => letters[n % 32]).join('');
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request('https://room/' + code + (room[1] ? url.search.replace('create', '') : '?create'), request));
    }
    if (request.method !== 'GET') return json({ error: 'GET فقط' }, 405);
    try {
      const players = await load(env, url);
      if (url.pathname === '/api/players') return json(search(players, url.searchParams));
      if (url.pathname === '/api/filters') return json(filters(players));
      const id = url.pathname.match(/^\/api\/players\/([^/]+)$/)?.[1];
      const player = id && players.find(p => p.id === id);
      return player ? json(player) : json({ error: 'غير موجود' }, 404);
    } catch (error) {
      console.error(error);
      return json({ error: 'تعذر تحميل بيانات اللاعبين' }, 500);
    }
  },
};
