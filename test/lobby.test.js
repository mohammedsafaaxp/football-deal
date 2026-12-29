import test from 'node:test';
import assert from 'node:assert/strict';
import { Lobby } from '../src/lobby.js';
test('the lobby pairs two strangers and forgets those who left', async () => {
  let now = 0; const l = new Lobby(null, null, () => now), ask = async (id, more) => (await l.fetch(new Request('https://x', { method: 'POST', body: JSON.stringify({ id, ...more }) }))).json();
  const [a, b, c, d] = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd'];
  assert.deepEqual(await ask(a), { waiting: true }); assert.deepEqual(await ask(b), { code: null }); assert.deepEqual(await ask(c), { waiting: true });
  assert.deepEqual(await ask(a, { code: 'ABCDEF' }), { host: true }); assert.deepEqual(await ask(b), { code: 'ABCDEF' });
  now = 9000; assert.deepEqual(await ask(d), { waiting: true }, 'c left without a word');
  await ask(d, { stop: true }); assert.deepEqual(await ask(c), { waiting: true });
});
