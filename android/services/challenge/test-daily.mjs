// Plays the server-timed daily challenge end to end against a real SQLite database (node:sqlite) with a fake clock.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {handleLive} from './worker/live.js';
import {dailySet, pickDaily, dailyPoints, DAILY} from './worker/daily.js';
import bank from './worker/bank.json' with {type: 'json'};
const db = new DatabaseSync(':memory:');
for (const f of fs.readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) for (const st of fs.readFileSync('drizzle/' + f, 'utf8').split('--> statement-breakpoint')) if (st.trim()) db.exec(st);
const DB = {prepare(sql) { const st = db.prepare(sql.replace(/\?(\d+)/g, '?')); let args = [], numbered = /\?\d+/.test(sql);
  const order = numbered ? [...sql.matchAll(/\?(\d+)/g)].map(m => +m[1] - 1) : null;
  return {bind(...a) { args = numbered ? order.map(i => a[i]) : a; return this; }, async first() { return st.get(...args) ?? null; }, async all() { return {results: st.all(...args)}; }, async run() { const r = st.run(...args); return {meta: {changes: Number(r.changes)}}; }}; }};
let clock = Date.UTC(2026, 10, 29, 12); const realNow = Date.now; Date.now = () => clock;
const env = {DB};
const day = new Date(clock).toISOString().slice(0, 10), key = n => 'k'.repeat(30) + String(n).padStart(4, '0');
const call = async (path, b) => { const r = await handleLive(new Request('https://x' + path, {method: 'POST', body: JSON.stringify(b)}), env, new URL('https://x' + path)); return {status: r.status, ...(await r.json())}; };
// same questions for everyone, ramped difficulty, different days differ
const s1 = await dailySet(DB, day), s2 = await dailySet(DB, day), s3 = await dailySet(DB, '2026-11-30');
assert.deepEqual(s1.map(x => x.q.id), s2.map(x => x.q.id)); assert.notDeepEqual(s1.map(x => x.q.id), s3.map(x => x.q.id)); assert.equal(new Set(s1.map(x => x.q.id)).size, 10);
// no question repeats on any day until every question in the bank has been used
{ const history = new Map(), seen = new Set(); const days = Math.floor(bank.length / 10);
  for (let i = 0; i < days; i++) { const d = new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString().slice(0, 10), items = pickDaily(d, history);
    assert.equal(items.length, 10); for (const it of items) { assert.ok(!seen.has(it.id), 'repeat on day ' + i); seen.add(it.id); history.set(it.id, d); }
    const cats = {}; for (const it of items) { const c = bank.find(q => q.id === it.id).category; cats[c] = (cats[c] || 0) + 1; if (i < days - 5) assert.ok(cats[c] <= 2, 'category spread'); } }
  const next = pickDaily('2099-01-01', history); assert.ok(next.every(it => history.has(it.id) || !seen.has(it.id)), 'after the bank is used up the oldest questions return first');
  assert.ok(seen.size >= bank.length - 9); }
assert.equal(dailyPoints(true, 0, 1), 200); assert.equal(dailyPoints(true, 30000, 1), 100); assert.equal(dailyPoints(true, 6000, 3), 100 + 80 + 40);
async function play(k, name, pickFn, delays) {
  let r = await call('/v2/daily/start', {key: key(k), name, avatar: 'b-cap', day}); assert.equal(r.status, 200, JSON.stringify(r)); let fin = null, reveals = [];
  for (let i = 0; i < 10; i++) {
    assert.equal(r.q.index, i); assert.ok(!('correct' in r.q)); assert.equal(r.q.left, DAILY.MS); assert.equal(r.q.read, DAILY.READ);
    const early = await call('/v2/daily/answer', {key: key(k), day, index: i, option: 0}); assert.equal(early.status, 425, 'no answers while reading');
    clock += DAILY.READ + delays[i]; const set = (await dailySet(DB, day))[i], right = set.order.indexOf(set.q.correct);
    const a = await call('/v2/daily/answer', {key: key(k), day, index: i, option: pickFn(i, right)}); assert.equal(a.status, 200, JSON.stringify(a)); reveals.push(a.reveal);
    const dup = await call('/v2/daily/answer', {key: key(k), day, index: i, option: right}); assert.equal(dup.status, 409, 'one answer per question');
    if (a.final) { fin = a.final; break; }
    clock += 4000; r = await call('/v2/daily/start', {key: key(k), day});
  }
  return {fin, reveals};
}
const A = await play(1, 'أبو فهد', (i, right) => right, Array(10).fill(2000));
assert.equal(A.fin.correct, 10); assert.equal(A.fin.score, A.reveals.reduce((n, r) => n + r.gain, 0)); assert.equal(A.reveals[0].gain, 193); assert.equal(A.reveals[2].bonus, 40); assert.equal(A.reveals[5].bonus, 60);
assert.equal(A.fin.stars, 30); assert.equal(A.fin.rank, 1); assert.equal(A.fin.review.length, 10);
const B = await play(2, 'نورة', (i, right) => i % 2 ? (right + 1) % 4 : right, Array(10).fill(9000));
assert.equal(B.reveals[0].stars, 2);
assert.equal(B.fin.correct, 5); assert.equal(B.fin.rank, 2); assert.equal(B.fin.total, 2); assert.equal(B.fin.top[0].name, 'أبو فهد'); assert.equal(B.fin.above.name, 'أبو فهد');
assert.equal(B.reveals[0].counts.reduce((a, b) => a + b), 2, 'answer distribution across players');
// late answers score nothing; closing the app keeps the clock running
let r = await call('/v2/daily/start', {key: key(3), name: 'سارة', avatar: 'g-teal', day}); clock += 40000;
r = await call('/v2/daily/start', {key: key(3), day}); assert.equal(r.q.left, 0, 'the timer keeps running while the app is closed');
let a = await call('/v2/daily/answer', {key: key(3), day, index: 0, option: (await dailySet(DB, day))[0].order.indexOf((await dailySet(DB, day))[0].q.correct)}); assert.equal(a.reveal.gain, 0); assert.ok(a.reveal.late);
// finished players cannot replay; re-opening shows the result
r = await call('/v2/daily/start', {key: key(1), day}); assert.equal(r.done, true); assert.equal(r.final.score, A.fin.score);
assert.equal((await call('/v2/daily/answer', {key: key(1), day, index: 9, option: 0})).status, 409);
assert.equal((await call('/v2/daily/start', {key: key(1), day: '2020-01-01'})).status, 400);
const bd = await call('/v2/daily/board', {key: key(2), day}); assert.equal(bd.top.length, 3); assert.equal(bd.rank, 2);
// player card: the first name sticks, only the picture changes, and the new picture shows in today's ranking; Israel shows as Palestine
const callCC = async (path, b, country) => { const req = new Request('https://x' + path, {method: 'POST', body: JSON.stringify(b)}); Object.defineProperty(req, 'cf', {value: {country}}); const r = await handleLive(req, env, new URL('https://x' + path)); return {status: r.status, ...(await r.json())}; };
let pc = await callCC('/v2/profile', {key: key(2), name: 'سارة', avatar: 'g-teal'}, 'IL'); assert.equal(pc.name, 'سارة'); assert.equal(pc.cc, 'PS');
pc = await callCC('/v2/profile', {key: key(2), name: 'اسم ثاني', avatar: 'e-kufi'}, 'SA'); assert.equal(pc.name, 'سارة', 'name is locked'); assert.equal(pc.avatar, 'e-kufi'); assert.equal(pc.cc, 'PS');
const bd2 = await call('/v2/daily/board', {key: key(2), day}); const mine = bd2.top.find(x => x.me); assert.equal(mine.avatar, 'e-kufi'); assert.equal(mine.name, 'سارة'); assert.equal(mine.cc, 'PS');
pc = await callCC('/v2/profile', {key: key(9), avatar: 'm-dark'}, 'KW'); assert.match(pc.name, /^لاعب \d{6}$/); assert.equal(pc.cc, 'KW');
assert.equal((await callCC('/v2/profile', {key: key(8), name: 'x', avatar: 'm-dark'}, 'SA')).status, 400);
const pk = await call('/v2/daily/start', {key: key(9), day, peek: true}); assert.equal(pk.started, false); assert.equal(pk.players, 3);
const st9 = await callCC('/v2/daily/start', {key: key(9), day, name: 'غير', avatar: 'b-cap'}, 'KW'); assert.equal(st9.status, 200);
assert.equal((await call('/v2/daily/start', {key: key(9), day, peek: true})).started, true);
Date.now = realNow;
console.log('PASS daily: same set for all, server timing, speed+streak points, one answer per question, late = 0, clock survives closing the app, no replay, ranking & board, answer counts, locked names, picture sync, countries, intro peek.');
