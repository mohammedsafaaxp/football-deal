import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { create, play, MODES, POSITIONS } from '../public/engine.js';
const all = JSON.parse(readFileSync(new URL('../public/players.json', import.meta.url)));
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function game(format, mode, seed) {
  const rnd = rng(seed), r = n => Math.floor(rnd() * n);
  let s = play(create(format, mode, ['A', 'B']), { type: 'start' }, all, rnd), steps = 0;
  while (s.phase !== 'finished') {
    assert.ok(++steps < 2000, 'endless game');
    const me = s.players[s.turn], foe = s.players[1 - s.turn]; let a;
    if (s.phase === 'pick') { assert.equal(s.boxes.length, format === 'teams' ? 6 : 5); let i; do i = r(s.boxes.length); while (i === s.declined); a = { type: 'open', index: i }; }
    else if (s.phase === 'decide') a = { type: rnd() < .5 ? 'deal' : 'reject' };
    else if (s.phase === 'auction') a = !me.balance && !foe.balance ? { type: 'free' } : s.price && (rnd() < .4 || me.balance <= s.price) ? { type: 'withdraw' } : { type: 'bid', amount: s.price + 1 + r(Math.min(20, me.balance - s.price)) };
    else if (s.phase === 'shield') a = rnd() < .2 ? { type: 'skip' } : { type: 'protect', index: [...Array(11).keys()].find(i => !me.shielded.includes(i)) };
    else if (s.phase === 'steal') a = { type: 'steal', index: [...Array(11).keys()].find(i => !foe.shielded.includes(i)), give: [...Array(11).keys()].findLast(i => !me.shielded.includes(i)) };
    else if (s.phase === 'kickoff') a = { type: 'kickoff' };
    else a = { type: 'guess', text: rnd() < .2 ? s.secret.name : 'nobody' };
    s = play(s, a, all, rnd);
    assert.ok(s.players.every(p => p.balance >= 0 && p.cards.length <= 3));
  }
  return s;
}
test('every format and round type ends with two full, distinct line-ups', () => {
  for (const format of ['boxes', 'trap', 'teams', 'auction']) for (const mode of Object.keys(MODES)) for (let seed = 0; seed < 25; seed++) {
    const s = game(format, mode, seed), ids = s.players.flatMap(p => p.lineup.map(x => x.id));
    assert.equal(new Set(ids).size, 22); assert.ok(s.match.goals.length === 2);
  }
});
test('guessing ends after five rounds', () => { for (const mode of Object.keys(MODES)) for (let i = 0; i < 25; i++) { const s = game('guess', mode, i); assert.ok(s.round === 5 && s.players[0].score + s.players[1].score <= 5); } });
test('the stronger team usually wins', () => {
  const line = r => ({ lineup: POSITIONS.map(([p], i) => ({ id: r + '-' + i, name: 'x', rating: r, positions: [p] })), cards: [], shielded: [] });
  let wins = 0; for (let i = 0; i < 400; i++) wins += play({ ...create('boxes', 'mixed', ['A', 'B']), phase: 'kickoff', players: [line(91), line(80)] }, { type: 'kickoff' }, all, rng(i)).match.winner === 0;
  assert.ok(wins > 280 && wins < 395, String(wins));
});
test('illegal moves are refused', () => {
  const s = play(create('auction', 'mixed', ['A', 'B']), { type: 'start' }, all);
  for (const a of [{ type: 'bid', amount: 0 }, { type: 'bid', amount: 101 }, { type: 'bid', amount: 1.5 }, { type: 'withdraw' }, { type: 'free' }, { type: 'open', index: 0 }]) assert.throws(() => play(s, a, all));
});
test('Arabic names work in guesses and search', async () => {
  const { search } = await import('../public/search.js');
  assert.equal(search(all, new URLSearchParams({ q: 'محمد صلاح' })).players[0].name, 'Mohamed Salah');
  const s = play(create('guess', 'mixed', ['A', 'B']), { type: 'start' }, all); s.secret = all.find(p => p.name === 'Mohamed Salah');
  assert.equal(play(s, { type: 'guess', text: 'صلاح' }, all).players[0].score, 1);
  assert.equal(play(s, { type: 'guess', text: 'ميسي' }, all).players[0].score, 0);
});
