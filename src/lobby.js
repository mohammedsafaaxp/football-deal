// Pairs people who want to play a stranger. Each waiting page asks again every two seconds; the one who waited longer
// makes the room and hands its code over here. Nothing is stored: a forgotten entry only means asking once more.
const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
export class Lobby {
  constructor(ctx, env, clock = Date.now) { this.waiting = new Map(); this.pairs = new Map(); this.clock = clock; }
  async fetch(request) {
    let q; try { q = JSON.parse((await request.text()).slice(0, 500)); } catch { q = null; }
    if (typeof q?.id !== 'string' || !/^[\w-]{8,64}$/.test(q.id)) return json({ error: 'طلب غير صالح' });
    const now = this.clock();
    for (const [id, at] of this.waiting) if (now - at.seen > 8000) this.waiting.delete(id);
    for (const [id, p] of this.pairs) if (now - p.at > 20000) this.pairs.delete(id);
    if (q.stop) { this.waiting.delete(q.id); this.pairs.delete(q.id); return json({}); }
    const pair = this.pairs.get(q.id);
    if (pair && pair.host === q.id) { if (/^[A-HJ-NP-Z2-9]{6}$/.test(q.code ?? '')) pair.code = q.code; return json({ host: true }); }
    if (pair) return json({ code: pair.code ?? null });
    for (const id of this.waiting.keys()) if (id !== q.id) {
      this.waiting.delete(id); this.waiting.delete(q.id); const p = { host: id, at: now }; this.pairs.set(id, p); this.pairs.set(q.id, p); return json({ code: null });
    }
    this.waiting.set(q.id, { seen: now }); return json({ waiting: true });
  }
}
