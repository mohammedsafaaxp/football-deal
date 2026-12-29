import test from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../scripts/import-csv.js';
import worker from '../src/worker.js';

// Invented players, used only by the tests.
export const CSV = `player_id,short_name,overall,player_positions,club_name,league_name,nationality_name,pace,defending
1,"Tést, Ömer",88,"ST, LW",Club A,League One,Iraq,91,40
2,Second Player,85,CB,Club B,League Two,Spain,60,89
2,<b>Third</b>,70,ST,Club A,League One,Iraq,,30
4,No Rating,,GK,Club A,League One,Iraq,50,20
`;
const { players, skipped } = convert(CSV);
const env = { ASSETS: { fetch: async () => Response.json(players) } };
const call = async (path, init) => { const r = await worker.fetch(new Request('https://x.test' + path, init), env); return [r.status, await r.json()]; };

test('import keeps quoted cells, unique ids and skips rows without a rating', () => {
  assert.equal(players[0].name, 'Tést, Ömer');
  assert.deepEqual(players[0].positions, ['ST', 'LW']);
  assert.equal(new Set(players.map(p => p.id)).size, 3);
  assert.equal(skipped, 1);
  assert.equal(players[2].stats.pace, null);
  assert.throws(() => convert('a,b\n1,2'), /Missing columns/);
});
test('search', async () => {
  const names = async q => (await call('/api/players?' + q))[1].players.map(p => p.id);
  assert.deepEqual(await names('q=omer'), ['1']);
  assert.deepEqual(await names('position=st&nation=iraq'), ['1', players[2].id]);
  assert.deepEqual((await names('sort=defending'))[0], '2');
  assert.equal((await call('/api/players?limit=2&page=2'))[1].players.length, 1);
  assert.equal((await call('/api/players?limit=abc&page=-4&min=x'))[1].total, 3);
});
test('detail, filters and errors', async () => {
  assert.equal((await call('/api/players/1'))[1].rating, 88);
  assert.equal((await call('/api/players/none'))[0], 404);
  assert.equal((await call('/api/players', { method: 'POST' }))[0], 405);
  assert.deepEqual((await call('/api/filters'))[1].leagues, ['League One', 'League Two']);
});
