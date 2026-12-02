// Favourites: merge / sync / per-account device copy (dist/favorites.js) without a browser or network.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = fs.readFileSync(new URL('../dist/favorites.js', import.meta.url), 'utf8');
const server = new Map(); // `${user}|${region}` -> row
let calls = 0, fail = null;
function device(user) {
  const store = new Map();
  const ctx = {console, Date, Map, Set, Math, Promise, JSON, navigator: {onLine: true}, localStorage: {
    getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)}};
  ctx.globalThis = ctx;
  vm.runInNewContext(code, ctx);
  const f = ctx.PowderlineFavorites;
  let who = user;
  f._test.setHooks({client: () => ({rpc: async (fn, {p_items}) => { // same rules as merge_user_favorites
    calls++;
    assert.equal(fn, 'merge_user_favorites');
    if (fail) return {data: null, error: fail};
    for (const i of p_items) {
      const key = `${who}|${i.region_id}`, old = server.get(key);
      if (!old || Date.parse(i.updated_at) > Date.parse(old.updated_at)) server.set(key, {...i});
    }
    return {data: [...server].filter(([k]) => k.startsWith(`${who}|`)).map(([, v]) => ({...v})), error: null};
  }}), region: id => ({label: id}), country: () => 'JP'});
  f.setAccount(user);
  return {f, store, ctx, as(u) { who = u; f.setAccount(u); }};
}
const tick = () => new Promise(r => setTimeout(r, 5));
let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('PASS', name); };

await test('add / remove, kept across a reload of the same account', async () => {
  const a = device('u1');
  a.f.setFavorite('kiroro', true); await tick();
  a.f.setFavorite('furano', true); await tick();
  a.f.setFavorite('kiroro', false); await tick();
  assert.deepEqual([...a.f.list()], ['furano']);
  a.as(''); assert.equal(a.f.list().length, 0);
  a.as('u1'); assert.deepEqual([...a.f.list()], ['furano']);
});
await test('another device of the account gets the same list; another account does not', async () => {
  const b = device('u1'); await b.f.sync();
  assert.deepEqual([...b.f.list()], ['furano']);
  b.as('u2'); await b.f.sync();
  assert.deepEqual([...b.f.list()], []);
});
await test('offline removal wins over the older addition of another device', async () => {
  const a = device('u1'), b = device('u1'); await a.f.sync(); await b.f.sync();
  a.f.setFavorite('niseko', true); await a.f.sync();
  await b.f.sync();
  b.ctx.navigator.onLine = false;
  b.f.setFavorite('niseko', false); await tick();
  assert.equal(server.get('u1|niseko').is_favorite, true);
  b.ctx.navigator.onLine = true; await b.f.sync(); await a.f.sync();
  assert.equal(a.f.isFavorite('niseko'), false);
  assert.equal(server.get('u1|niseko').is_favorite, false);
});
await test('a change made during a running sync is not lost', async () => {
  const a = device('u3');
  a.f.setFavorite('x', true);
  a.f.setFavorite('y', true); // second change while the first request runs
  await a.f.sync();
  assert.deepEqual([...a.f.list()].sort(), ['x', 'y']);
  assert.equal(server.get('u3|y').is_favorite, true);
});
await test('server part not installed: device copy only, no repeated requests', async () => {
  const a = device('u4'); await a.f.sync();
  fail = {code: 'PGRST202', message: 'no function'};
  a.f.setFavorite('furano', true); await tick();
  const before = calls;
  a.f.setFavorite('kiroro', true); await tick(); await a.f.sync();
  assert.equal(calls, before);
  assert.deepEqual([...a.f.list()].sort(), ['furano', 'kiroro']);
  fail = null;
});
await test('network error keeps changes; logout drops synced rows and keeps unsynced ones for that account', async () => {
  const a = device('u5');
  a.f.setFavorite('furano', true); await a.f.sync();
  fail = {code: '', message: 'fetch failed'};
  a.f.setFavorite('kiroro', true); await tick();
  a.f.forget('u5');
  assert.equal(a.f.list().length, 0);
  const kept = JSON.parse(a.store.get('powderline.favorites.v1.u5')).items;
  assert.deepEqual(kept.map(r => r.region_id), ['kiroro']);
  fail = null;
  a.as('u5'); await a.f.sync();
  assert.deepEqual([...a.f.list()].sort(), ['furano', 'kiroro']);
  a.f.forget('u5');
  assert.equal(a.store.has('powderline.favorites.v1.u5'), false);
});
await test('signed out: nothing can be stored', async () => {
  const a = device('');
  assert.equal(a.f.setFavorite('furano', true), false);
  assert.equal(a.store.size, 0);
});
await test('score: weights 35/25/20/15/5, snow rewarded, rain / wind / warmth penalised, missing data last', async () => {
  const {score, byScore} = device('')['f']._test;
  const s = (next, past, rain, wind, temp) => ({next: {snow: next, rain: rain / 2}, past: {snow: past, rain: rain / 2}, wind, temp});
  assert.equal(score(s(30, 30, 0, 3, -10)), 100);
  assert.equal(score(s(0, 0, 20, 15, 5)), 0);
  assert.equal(Math.round(score(s(15, 0, 0, 5, -3)) * 10) / 10, 57.5); // 17.5 + 0 + 20 + 15 + 5
  assert.ok(score(s(10, 10, 0, 4, -5)) > score(s(10, 10, 6, 4, -5)));  // rain lowers
  assert.ok(score(s(10, 10, 0, 4, -5)) > score(s(10, 10, 0, 12, -5))); // wind lowers
  assert.ok(score(s(10, 10, 0, 4, -5)) > score(s(10, 10, 0, 4, 2)));   // above zero lowers
  assert.equal(score({...s(10, 10, 0, 4, -5), wind: null}), null);
  const rows = [{id: 'a', score: 40}, {id: 'b', score: null}, {id: 'c', score: 80}, {id: 'd', score: 40}];
  assert.deepEqual([...byScore(rows)].map(r => r.id), ['c', 'a', 'd', 'b']);
});
console.log(`${n}/${n} passed`);
