import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { create, play, FORMATS, MODES } from '../public/engine.js';
import { botMove } from '../public/bot.js';
const all = JSON.parse(readFileSync(new URL('../public/players.json', import.meta.url))), names = all.slice(0, 200).map(p => p.name);
test('the computer finishes every format with legal moves only', () => {
  for (const format of Object.keys(FORMATS)) for (const mode of Object.keys(MODES)) for (let n = 0; n < 12; n++) {
    let s = play(create(format, mode, ['A', 'B']), { type: 'start' }, all), steps = 0;
    while (s.phase !== 'finished') { assert.ok(++steps < 2500, format + ' never ends'); s = play(s, botMove(s, names), all); }
  }
});
