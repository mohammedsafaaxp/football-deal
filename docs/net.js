// Online rooms. On Cloudflare the Worker keeps the room. Anywhere else the room lives in the browser of the player
// who made it, and the friend's browser talks to it directly (WebRTC; the free PeerJS server only introduces the two).
import { Room } from './room.js';
const server = document.querySelector('meta[name=rooms]')?.content === 'server' || location.hostname.endsWith('.workers.dev');
const PREFIX = 'football-deal-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', HEADERS = { 'Content-Type': 'application/json' };
const AWAY = 'ما قدرنا نوصل لصاحبك. خليه يرجع لصفحة اللعبة، وجرّب مرة ثانية.';
let script, host = null, guest = null;

const library = () => script ??= new Promise((done, fail) => {
  const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = done;
  s.onerror = () => { script = null; s.remove(); fail(Error('ما قدرنا نحمّل الأونلاين. جرّب مرة ثانية.')); }; document.head.append(s);
});
const options = () => window.PEER_OPTIONS ?? {};
const storage = code => { const key = 'fd:host:' + code; return {
  get: async () => JSON.parse(localStorage.getItem(key)) ?? undefined, put: async (_, room) => localStorage.setItem(key, JSON.stringify(room)),
  setAlarm: async () => {}, deleteAll: async () => localStorage.removeItem(key) }; };
const ask = async (room, code, { method, token, body }, create = '') => {
  const r = await room.fetch(new Request(`https://room/${code}${create}`, { method, headers: token ? { Authorization: token } : {}, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }));
  return { status: r.status, data: await r.json() };
};

function open(code) { // this browser keeps the room
  if (host?.code === code) return host;
  host?.peer?.destroy(); const h = host = { code, room: new Room({ storage: storage(code) }), peer: null, links: [], queue: Promise.resolve() };
  sessionStorage.setItem('fd:hosting:' + code, 1); navigator.locks?.request('fd:hosting:' + code, { ifAvailable: true }, () => new Promise(() => {}));
  h.ask = (q, create) => h.queue = h.queue.catch(() => {}).then(() => ask(h.room, code, q, create)); // one request at a time
  h.start = async () => {
    await library(); if (host !== h) return;
    const peer = h.peer = new Peer(PREFIX + code, options());
    const retry = () => { if (host === h && h.peer === peer) { h.peer = null; peer.destroy(); setTimeout(() => host === h && !h.peer && h.start().catch(() => {}), 3000); } };
    peer.on('connection', c => h.links.push(c) && c.on('data', async q => {
      if (!q || !['GET', 'POST', 'PUT'].includes(q.method)) return;
      try { c.send({ n: q.n, ...await h.ask(q) }); } catch { c.send({ n: q.n, status: 400, data: { error: 'طلب غير صالح' } }); }
    }));
    peer.on('disconnected', () => { if (!peer.destroyed) retry(); });
    peer.on('error', e => { if (e.type !== 'peer-unavailable') retry(); });
  };
  h.start().catch(() => {}); return h;
}
// Another tab of this browser keeps the room: then this tab is the friend's side.
const HOSTING = code => 'fd:hosting:' + code;
export async function elsewhere(code) {
  if (server || !localStorage.getItem('fd:host:' + code) || sessionStorage.getItem(HOSTING(code)) || !navigator.locks) return false;
  return (await navigator.locks.query()).held.some(l => l.name === HOSTING(code));
}
function join(code) { // this browser is the friend's
  if (guest?.code === code && !guest.dead) return guest;
  const g = guest = { code, n: 0, waiting: new Map(), dead: false };
  g.stop = () => { if (g.dead) return; g.dead = true; clearTimeout(g.again); g.peer?.destroy(); for (const w of g.waiting.values()) w.fail(Error(AWAY)); g.waiting.clear(); g.fail(Error(AWAY)); };
  g.ready = new Promise((done, fail) => { g.done = done; g.fail = fail; }); g.ready.catch(() => {});
  const dial = () => { // the friend may have left the page to send the link, so keep calling until they are back
    if (g.dead) return; clearTimeout(g.again); g.link?.close(); const link = g.link = g.peer.connect(PREFIX + code, { reliable: true });
    link.on('open', () => { clearTimeout(g.again); g.done(); });
    link.on('close', () => { if (g.link === link && link.wasOpen) g.stop(); });
    link.on('data', a => { const w = g.waiting.get(a?.n); if (w) { g.waiting.delete(a.n); w.done(a); } });
    link.on('open', () => { link.wasOpen = true; }); g.again = setTimeout(dial, 12000);
  };
  library().then(() => {
    g.peer = new Peer(options()); g.peer.on('open', dial);
    g.peer.on('error', e => { if (e.type === 'peer-unavailable') { clearTimeout(g.again); g.again = setTimeout(dial, 2000); } else if (!g.link?.open) g.stop(); });
  }).catch(e => { g.fail(e); g.dead = true; });
  return g;
}
const within = (promise, ms) => new Promise((done, fail) => { const t = setTimeout(() => fail(Error(AWAY)), ms); promise.then(done, fail).finally(() => clearTimeout(t)); });
async function overPeer(method, code, body, token) {
  if (!code) {
    code = [...crypto.getRandomValues(new Uint8Array(6))].map(n => LETTERS[n % 32]).join('');
    return open(code).ask({ method, body }, '?create');
  }
  if (localStorage.getItem('fd:host:' + code) && !await elsewhere(code)) return open(code).ask({ method, body, token });
  const g = join(code);
  try { await within(g.ready, method === 'POST' ? 180000 : 15000); } catch (e) { if (method === 'POST') g.stop(); throw e; }
  const n = ++g.n;
  return new Promise((done, fail) => {
    const late = setTimeout(() => { g.waiting.delete(n); g.stop(); fail(Error(AWAY)); }, 9000);
    g.waiting.set(n, { done: a => { clearTimeout(late); done(a); }, fail: e => { clearTimeout(late); fail(e); } });
    g.link.send({ n, method, body, token });
  });
}
// Phones freeze a page in the background and drop its connection: get back in touch when it is shown again.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const h = host; if (h?.peer && !h.links.some(c => c.open)) { h.peer.destroy(); h.peer = null; h.start().catch(() => {}); }
  if (guest && !guest.dead && !guest.link?.open && guest.peer?.disconnected) guest.stop();
});
async function overServer(method, code, body, token) {
  try {
    const r = await fetch('/api/rooms' + (code ? '/' + code : ''), { method, headers: { ...HEADERS, ...(token ? { Authorization: token } : {}) }, body: body && JSON.stringify(body) });
    return { status: r.status, data: await r.json() };
  } catch { throw Error('ما قدرنا نوصل للغرفة. جرّب مرة ثانية.'); }
}
export async function call(method, code, body, token) {
  const { status, data } = await (server ? overServer : overPeer)(method, code, body, token);
  if (status >= 400) throw Object.assign(Error(data.error), { status });
  return data;
}
