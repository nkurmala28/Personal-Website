import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {countVisit, knownNumber, visitNote} from '../src/visitor-count.mjs';
import worker from '../leaderboard/worker.mjs';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const site = 'https://nikhilkurmala.com', api = 'https://api.example';
function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:'); db.exec(read('leaderboard/schema.sql'));
  const wrap = (sql, args = []) => ({ bind: (...a) => wrap(sql, a), first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => db.prepare(sql).run(...args) });
  return { SITE_ORIGIN: site, RATE_SALT: 'salt', DB: { prepare: (sql) => wrap(sql) }, db, ...extra };
}
const visit = (env, body, headers = {}) => worker.fetch(new Request(api + '/visit', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), env);
const store = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('only a new person moves the number, and it goes on from 28', async () => {
  const env = makeEnv(), n = async (b) => (await (await visit(env, b)).json()).number;
  assert.equal(await n({ first: true, today: true }), 29); assert.equal(await n({ first: true, today: true }), 30);
  assert.equal(await n({ first: false, today: true }), 30); assert.equal(await n({ first: false, today: false }), 30);
  assert.deepEqual({ ...env.db.prepare('SELECT visits, people, fresh FROM visits').get() }, { visits: 4, people: 3, fresh: 2 });
  assert.equal(await n({ first: 'yes', today: 5 }), 30, 'anything but true counts as no'); assert.equal(await n(null), 30);
});

test('other sites cannot count, and one address cannot count without end', async () => {
  const env = makeEnv();
  assert.equal((await visit(env, { first: true }, { Origin: 'https://elsewhere.example' })).status, 403);
  let last; for (let i = 0; i < 81; i++) last = await visit(env, { first: true, today: true }, { 'CF-Connecting-IP': '203.0.113.7' });
  assert.equal(last.status, 429); assert.equal(env.db.prepare('SELECT fresh FROM visits').get().fresh, 80);
  assert.doesNotMatch(JSON.stringify(env.db.prepare('SELECT * FROM limits').all()), /203\.0\.113/, 'no address is written down');
});

test('the numbers need the password, and without one the page does not exist', async () => {
  const get = (env, path, key) => worker.fetch(new Request(api + path, { headers: key ? { Authorization: 'Bearer ' + key } : {} }), env);
  const off = makeEnv(); assert.equal((await get(off, '/stats')).status, 404); assert.equal((await get(off, '/stats.json', 'undefined')).status, 404);
  const env = makeEnv({ STATS_KEY: 'right' }); await visit(env, { first: true, today: true }); await visit(env, { today: true });
  assert.equal((await get(env, '/stats.json')).status, 401); assert.equal((await get(env, '/stats.json', 'wrong')).status, 401);
  const page = await get(env, '/stats'); assert.equal(page.status, 200); assert.match(page.headers.get('X-Robots-Tag'), /noindex/);
  const s = await (await get(env, '/stats.json', 'right')).json();
  assert.equal(s.total.visits, 2); assert.equal(s.total.people, 1); assert.equal(s.days[0].people, 2);
});

test('the browser says who is new only once, and counts a tab once', async () => {
  const local = store(), session = store(), sent = []; let number = 29;
  const send = async (url, o) => { sent.push([url, JSON.parse(o.body)]); return { ok: true, json: async () => ({ number }) }; };
  const go = (session, now) => countVisit({ endpoint: api + '/', local, session, now, send }), d1 = Date.UTC(2026, 0, 5, 12), d2 = d1 + 864e5;
  assert.equal(await go(session, d1), 29); assert.equal(await go(session, d1), null, 'the same tab again'); assert.equal(sent.length, 1);
  number = 31; assert.equal(await go(store(), d1), 31); assert.equal(await go(store(), d2), null, 'nothing new to engrave');
  assert.deepEqual(sent.map((x) => x[1]), [{ first: true, today: true }, { first: false, today: false }, { first: false, today: true }]);
  assert.equal(sent[0][0], api + '/visit'); assert.equal(knownNumber(local, 28), 31); assert.equal(knownNumber(store(), 28), 28); assert.equal(knownNumber(null, 28), 28);
  assert.deepEqual(visitNote('2026-01-05', '2026-01-05'), { first: false, today: false });
});

test('a server that is away, slow or talking nonsense changes nothing', async () => {
  for (const send of [async () => { throw new Error('away'); }, async () => ({ ok: false }), async () => ({ ok: true, json: async () => ({ number: '<b>' }) }), async () => ({ ok: true, json: async () => ({ number: -4 }) })]) {
    const local = store(), session = store();
    assert.equal(await countVisit({ endpoint: api, local, session, send }), null); assert.equal(local.m.size + session.m.size, 0);
  }
  assert.equal(await countVisit({ endpoint: '', local: store(), session: store(), send: () => assert.fail('switched off') }), null);
  assert.equal(await countVisit({ endpoint: api, local: null, session: null, send: () => assert.fail('a browser without memory is not counted') }), null);
});

test('the counter waits for the watch and leaves automated browsers out', () => {
  const source = read('src/main.js');
  assert.match(source, /if \(!COUNTER \|\| navigator\.webdriver \|\| location\.hostname !== 'nikhilkurmala\.com'\) return;/);
  assert.match(source, /warmScene\(\); tallyVisit\(\)\.catch/);
});
