// One online room. It stores the game and lets only the player whose turn it is change it.
// The rules run in the players' browsers, so this suits games between friends, not competitions.
const DAY = 24 * 60 * 60 * 1000;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const valid = s => s && typeof s === 'object' && [0, 1].includes(s.turn) && typeof s.phase === 'string' && Array.isArray(s.players) && s.players.length === 2;

export class Room {
  constructor(ctx) { this.storage = ctx.storage; }
  async alarm() { await this.storage.deleteAll(); }
  async fetch(request) {
    const url = new URL(request.url), code = url.pathname.slice(1);
    const room = await this.storage.get('room');
    const seat = room ? room.tokens.indexOf(request.headers.get('Authorization') || '-') : -1;
    const reply = (at, extra) => { if (room.name) room.state.players[1].name = room.name; return json({ code, version: room.version, state: room.state, seat: at, full: room.tokens.length === 2, ...extra }); };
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
      room.tokens.push(token); room.name = String(body.name ?? '').slice(0, 20); await this.storage.put('room', room);
      return reply(1, { token });
    }
    if (seat < 0) return json({ error: 'ادخل للغرفة أول' }, 403);
    if (request.method === 'GET') return reply(seat);
    if (request.method !== 'PUT') return json({ error: 'غير مسموح' }, 405);
    if (!valid(body.state)) return json({ error: 'طلب غير صالح' }, 400);
    if (seat !== (room.state.phase === 'finished' ? 0 : room.state.turn)) return json({ error: 'مو دورك' }, 403);
    if (body.version !== room.version) return json({ error: 'تغيرت الغرفة، حدّث الصفحة' }, 409);
    room.state = body.state; room.version++;
    await this.storage.put('room', room); await this.storage.setAlarm(Date.now() + DAY);
    return reply(seat);
  }
}
