// One online room. It stores the game and lets only the player whose turn it is change it.
// The rules run in the players' browsers, so this suits games between friends, not competitions.
const DAY = 24 * 60 * 60 * 1000;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const valid = s => s && typeof s === 'object' && [0, 1].includes(s.turn) && typeof s.phase === 'string' && Array.isArray(s.players) && s.players.length === 2;

const view = room => { if (room.name) room.state.players[1].name = room.name; return { version: room.version, state: room.state, full: room.tokens.length === 2 }; };
// Between strangers, a player who takes too long may be replaced: then the other page plays that move.
const late = room => room.state.random && (room.state.away?.[room.state.turn] || Date.now() - (room.moved ?? 0) > 40000);

export class Room {
  constructor(ctx) { this.ctx = ctx; this.storage = ctx.storage; }
  // Tells every open page about a change, so that pages need not keep asking.
  tell(room) { const news = JSON.stringify(view(room)); for (const ws of this.ctx.getWebSockets()) try { ws.send(news); } catch {} }
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch {} }
  async alarm() { await this.storage.deleteAll(); }
  async fetch(request) {
    const url = new URL(request.url), code = url.pathname.slice(1);
    const room = await this.storage.get('room');
    const seat = room ? room.tokens.indexOf(request.headers.get('Authorization') || '-') : -1;
    const reply = (at, extra) => json({ code, ...view(room), seat: at, ...extra });
    if (request.headers.get('Upgrade') === 'websocket') {
      if (!room || !room.tokens.includes(url.searchParams.get('token') || '-')) return json({ error: 'ادخل للغرفة أول' }, 403);
      const [client, end] = Object.values(new WebSocketPair());
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); this.ctx.acceptWebSocket(end); end.send(JSON.stringify(view(room)));
      return new Response(null, { status: 101, webSocket: client });
    }
    let body = {};
    if (request.method !== 'GET') {
      const text = await request.text();
      if (text.length > 60000) return json({ error: 'البيانات كبيرة' }, 413);
      try { body = JSON.parse(text); } catch { return json({ error: 'طلب غير صالح' }, 400); }
    }
    if (url.searchParams.has('create')) {
      if (room) return json({ error: 'جرّب مرة ثانية' }, 409);
      if (!valid(body.state)) return json({ error: 'طلب غير صالح' }, 400);
      const token = crypto.randomUUID();
      await this.storage.put('room', { version: 1, state: body.state, tokens: [token] });
      await this.storage.setAlarm(Date.now() + DAY);
      return json({ code, version: 1, state: body.state, seat: 0, full: false, token }, 201);
    }
    if (!room) return json({ error: 'الغرفة مو موجودة أو انتهت' }, 404);
    if (request.method === 'POST') {
      if (seat >= 0) return reply(seat);
      if (room.tokens.length === 2) return json({ error: 'الغرفة ممتلئة' }, 409);
      const token = crypto.randomUUID();
      room.tokens.push(token); room.name = String(body.name ?? '').slice(0, 20); room.moved = Date.now(); await this.storage.put('room', room); this.tell(room);
      return reply(1, { token });
    }
    if (seat < 0) return json({ error: 'ادخل للغرفة أول' }, 403);
    if (request.method === 'GET') return reply(seat);
    if (request.method !== 'PUT') return json({ error: 'غير مسموح' }, 405);
    if (!valid(body.state)) return json({ error: 'طلب غير صالح' }, 400);
    if (seat !== (room.state.phase === 'finished' ? 0 : room.state.turn) && !(room.state.phase !== 'finished' && late(room))) return json({ error: 'مو دورك' }, 403);
    if (body.version !== room.version) return json({ error: 'تغيرت الغرفة، حدّث الصفحة' }, 409);
    room.state = body.state; room.version++; room.moved = Date.now();
    await this.storage.put('room', room); await this.storage.setAlarm(Date.now() + DAY); this.tell(room);
    return reply(seat);
  }
}
