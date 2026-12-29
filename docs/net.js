// Online rooms. On Cloudflare the Worker keeps the room. Anywhere else free public message servers (MQTT) keep it:
// each player writes the game there after a move, encrypted with the room code, so the players need not be on the page
// at the same time and phones need no direct connection. Several servers are used at once in case one is down.
import { connect } from './mqtt.js?v=7d09c140';
const forced = document.querySelector('meta[name=rooms]')?.content === 'server';
const SERVERS = window.ROOM_SERVERS ?? [{ url: 'wss://public.cloud.shiftr.io', user: 'public' }, { url: 'wss://broker.emqx.io:8084/mqtt' }, { url: 'wss://broker.hivemq.com:8884/mqtt' }];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', OFFLINE = 'ماكو اتصال بالأونلاين. تأكد من الإنترنت وجرّب مرة ثانية.';
const fail = (message, status) => Object.assign(Error(message), status ? { status } : {});
const sleep = ms => new Promise(done => setTimeout(done, ms));
const valid = g => g && Number.isInteger(g.version) && g.state && [0, 1].includes(g.state.turn) && typeof g.state.phase === 'string' && Array.isArray(g.state.players) && g.state.players.length === 2;
let current = null;

const PLAYING = code => 'fd:playing:' + code;
// True when another tab of this browser already plays in the room: this tab is then the other player.
export async function elsewhere(code) {
  if (sessionStorage.getItem(PLAYING(code)) || !navigator.locks) return false;
  return (await navigator.locks.query()).held.some(l => l.name === PLAYING(code));
}
function claim(code) { sessionStorage.setItem(PLAYING(code), 1); navigator.locks?.request(PLAYING(code), { ifAvailable: true }, l => l && new Promise(() => {})); }

async function enter(code) {
  if (current?.code === code) return current;
  current?.leave();
  const hash = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const base = 'football-deal/' + hex(await hash('room ' + code)).slice(0, 32), key = await crypto.subtle.importKey('raw', await hash('key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const seal = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(o)))); return new Uint8Array([...iv, ...b]); };
  const unseal = async b => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))));
  const saved = 'fd:copy:' + code, r = { code, game: null, guest: null, left: false, links: [] };
  const old = JSON.parse(sessionStorage.getItem(saved) ?? localStorage.getItem(saved)); if (valid(old?.game)) Object.assign(r, { game: old.game, guest: old.guest });
  const keep = () => { const copy = JSON.stringify({ game: r.game, guest: r.guest }); sessionStorage.setItem(saved, copy); localStorage.setItem(saved, copy); };
  // The room as it should be: the newest game, and the first friend who asked to join.
  const share = async link => { if (link.up && r.game) { const v = r.game.version, b = await seal(r.game); if (v === r.game.version && link.up) { link.socket.publish(base + '/game', b); link.game = v; } } if (link.up && r.guest) { link.socket.publish(base + '/guest', await seal(r.guest)); link.guest = r.guest.id; } };
  r.spread = () => { keep(); return Promise.all(r.links.map(share)); };
  r.open = () => r.links.some(l => l.up);
  const dial = link => {
    if (r.left) return; clearTimeout(link.again); let mine;
    mine = link.socket = connect(link.at, [base + '/game', base + '/guest'], {
      ready: async () => { link.up = true; link.game = 0; link.guest = null; link.tries = 0; await sleep(1500); link.read = true; if (link.up && link.socket === mine && ((r.game?.version ?? 0) > link.game || r.guest && r.guest.id !== link.guest)) share(link); },
      message: async (topic, bytes) => {
        if (!bytes.length) return; let m; try { m = await unseal(bytes); } catch { return; }
        if (topic.endsWith('/game') && valid(m)) {
          link.game = Math.max(link.game ?? 0, m.version);
          if (m.version > (r.game?.version ?? 0) || m.version === r.game.version && m.at < r.game.at) { r.game = m; keep(); } else if (link.read && m.version < r.game.version) share(link);
        } else if (topic.endsWith('/guest') && typeof m?.id === 'string') { link.guest = m.id; if (!r.guest || m.at < r.guest.at) { r.guest = m; keep(); } }
      },
      closed: () => { if (link.socket !== mine) return; link.up = link.read = false; link.tries = (link.tries ?? 0) + 1; if (!r.left) link.again = setTimeout(dial, Math.min(20000, 1000 * 2 ** link.tries), link); }
    });
  };
  r.wake = () => r.links.forEach(l => { const s = l.socket; l.socket = null; l.up = l.read = false; l.tries = 0; s?.end(); dial(l); });
  r.leave = () => { r.left = true; if (r.game?.state.phase === 'finished' || r.game?.state.random && !r.guest) r.links.forEach(l => { if (l.up) for (const t of ['/game', '/guest']) l.socket.publish(base + t, []); }); r.links.forEach(l => { clearTimeout(l.again); l.socket?.end(); }); };
  r.links = SERVERS.map(at => ({ at })); r.links.forEach(dial); return current = r;
}
let hidden = 0; // phones drop the connections of a page in the background
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hidden = Date.now(); else if (current && Date.now() - hidden > 5000) current.wake(); });
addEventListener('online', () => current?.wake());

const until = async (test, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (test()) return true; return !!test(); };
async function relay(method, code, body, token) {
  if (!code) {
    code = [...crypto.getRandomValues(new Uint8Array(10))].map(n => LETTERS[n % 32]).join(''); claim(code);
    const r = await enter(code); r.game = { version: 1, state: body.state, at: Date.now() }; r.spread(); return view(r, 0, 'host');
  }
  const r = await enter(code);
  if (method === 'POST') {
    if (!await until(() => r.game, 20000)) throw fail(r.open() ? 'ما لقينا الغرفة. خلي صاحبك يفتح صفحة اللعبة، أو يدز رابط جديد.' : OFFLINE);
    if (!r.guest) await until(() => r.guest, 1200);
    if (r.guest) throw fail('الغرفة ممتلئة. خلي صاحبك يسوي غرفة جديدة.', 409);
    r.guest = { id: crypto.randomUUID(), at: Date.now(), name: String(body.name).slice(0, 20) }; claim(code); await r.spread(); return view(r, 1, r.guest.id);
  }
  claim(code); const seat = token === 'host' ? 0 : 1;
  if (!r.game && !await until(() => r.game, 15000)) throw fail(r.open() ? 'الغرفة مو موجودة أو انتهت.' : OFFLINE);
  if (seat && r.guest && r.guest.id !== token) throw fail('الغرفة ممتلئة. خلي صاحبك يسوي غرفة جديدة.', 409);
  if (method === 'PUT') {
    if (body.version !== r.game.version || (r.game.state.phase === 'finished' ? 0 : r.game.state.turn) !== seat && !(body.cover && r.game.state.random && r.game.state.phase !== 'finished')) throw fail('تغيرت المباراة. جرّب مرة ثانية.');
    r.game = { version: r.game.version + 1, state: body.state, at: Date.now() }; r.spread();
  }
  return view(r, seat, token);
}
function view(r, seat, token) {
  const state = structuredClone(r.game.state); if (r.guest?.name) state.players[1].name = r.guest.name;
  return { code: r.code, version: r.game.version, state, seat, token, full: !!r.guest, linked: r.open() };
}
// The Worker reports changes over one open connection; asking is only for when that is down.
let live = null;
function listen(code, token) {
  if (live?.code === code && live.ws.readyState < 2) return;
  if (live?.code === code && Date.now() - live.at < 3000) return;
  if (live?.code !== code) live?.ws.close();
  const l = live = { code, at: Date.now(), news: null, ws: new WebSocket(location.origin.replace('http', 'ws') + '/api/rooms/' + code + '?token=' + token) }; let heard = Date.now();
  l.ws.onmessage = e => { heard = Date.now(); if (e.data !== 'pong') l.news = JSON.parse(e.data); };
  const beat = setInterval(() => { if (l.ws.readyState > 1 || live !== l) return clearInterval(beat); if (Date.now() - heard > 50000) l.ws.close(); else if (l.ws.readyState === 1) l.ws.send('ping'); }, 20000);
}
async function worker(method, code, body, token) {
  if (method === 'GET' && token) { listen(code, token); if (live.news && live.ws.readyState === 1) return { code, token, linked: true, seat: live.seat, ...structuredClone(live.news) }; }
  let r, data;
  try {
    r = await fetch('/api/rooms' + (code ? '/' + code : ''), { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body && JSON.stringify(body) });
    data = await r.json();
  } catch { throw fail('ما قدرنا نوصل للغرفة. جرّب مرة ثانية.'); }
  if (!r.ok) throw fail(data.error, r.status);
  claim(data.code); if (live?.code === data.code) { live.seat = data.seat; if (live.news && live.news.version < data.version) live.news = { version: data.version, state: structuredClone(data.state), full: data.full }; }
  return { linked: true, ...data };
}
// The site's own server is used only when it really answers for rooms (the files may be hosted without it).
let own;
const hasServer = () => own ??= forced ? Promise.resolve(true) : !location.hostname.endsWith('.workers.dev') ? Promise.resolve(false)
  : fetch('/api/rooms').then(r => r.json()).then(d => 'error' in d, () => false);
export async function call(method, code, body, token) {
  return ((code ? code.length === 6 : await hasServer()) ? worker : relay)(method, code, body, token);
}

/* ---------- a stranger to play with ---------- */
// Calls make() for the page that must create the room and join(code) for the other. Both return false when it fell through.
export async function seek({ make, join, signal }) {
  const id = crypto.randomUUID();
  return (await hasServer() ? seekWorker : seekRelay)(id, make, join, signal);
}
async function seekWorker(id, make, join, signal) {
  const ask = async more => { try { return await (await fetch('/api/lobby', { method: 'POST', body: JSON.stringify({ id, ...more }) })).json(); } catch { return {}; } };
  signal.addEventListener('abort', () => ask({ stop: true }));
  while (!signal.aborted) {
    const d = await ask(); if (signal.aborted) return false;
    if (d.host) { const room = await make(); await ask({ code: room.code }); if (await room.joined()) return true; await ask({ stop: true }); }
    else if (d.code) { if (await join(d.code)) return true; await ask({ stop: true }); }
    await sleep(2000);
  }
  return false;
}
async function seekRelay(id, make, join, signal) {
  const topic = 'football-deal/world-1', links = SERVERS.map(at => ({ at })); let offer = null, other = null, busy = false;
  const say = m => { const b = new TextEncoder().encode(JSON.stringify(m)); links.forEach(l => l.up && l.socket.publish(topic, b, false)); };
  const dial = l => { if (signal.aborted) return; l.socket = connect(l.at, [topic], { ready: () => { l.up = true; }, closed: () => { l.up = false; if (!links.done) l.again = setTimeout(dial, 3000, l); },
    message: (_, b) => { let m; try { m = JSON.parse(new TextDecoder().decode(b.slice(0, 500))); } catch { return; }
      if (busy || typeof m?.id !== 'string' || m.id === id) return;
      if (m.to === id && /^[A-HJ-NP-Z2-9]{10}$/.test(m.code)) offer = m.code; else if (!m.to && m.id > id) other = m.id; } }); };
  links.forEach(dial);
  try {
    while (!signal.aborted) {
      if (offer) { const code = offer; busy = true; if (await join(code)) return true; busy = false; offer = null; }
      else if (other) {
        const to = other; busy = true; const room = await make(); if (signal.aborted) return false;
        const again = setInterval(say, 1200, { id, to, code: room.code }); say({ id, to, code: room.code });
        const ok = await room.joined(); clearInterval(again); if (ok) return true; busy = false; other = null;
      } else say({ id });
      for (let i = 0; i < 15 && !offer && !other && !signal.aborted; i++) await sleep(100);
    }
    return false;
  } finally { links.done = true; links.forEach(l => { clearTimeout(l.again); l.socket?.end(); }); }
}
