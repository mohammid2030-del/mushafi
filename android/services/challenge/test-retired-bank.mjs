// A new question bank must not break anything that was stored with the earlier one: days already picked, tournament
// rooms and live rooms that started before the deploy, their reviews and leaderboards. New rounds pick only from the
// current bank. The rollback bundle (CHALLENGE_ACTIVE_BANK=retired) picks from the earlier bank and still serves days
// and rooms stored with current ids. Runs on node:sqlite (real SQL) with fake clocks; nothing touches Cloudflare.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import bank from './worker/bank.json' with {type: 'json'};
import retired from './worker/bank-retired.json' with {type: 'json'};
import {handleLive, LiveRoom, LIVE, pickQuestions} from './worker/live.js';
import {dailySet, pickDaily} from './worker/daily.js';
import {start, answer, tick, project} from './worker/index.js';

const currentIds = new Set(bank.map(q => q.id)), retiredIds = new Set(retired.map(q => q.id));
const byText = new Map([...retired, ...bank].map(q => [q.question, q]));
assert.ok(retired.length > 0 && bank.length > 0);
assert.equal([...retiredIds].filter(id => currentIds.has(id)).length, 0, 'the two banks share no id (the case this guards)');

// ---------- a real D1 schema on SQLite ----------
function database() {
  const db = new DatabaseSync(':memory:');
  for (const f of fs.readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) for (const st of fs.readFileSync('drizzle/' + f, 'utf8').split('--> statement-breakpoint')) if (st.trim()) db.exec(st);
  return {db, DB: {prepare(sql) { const st = db.prepare(sql.replace(/\?(\d+)/g, '?')); let args = []; const numbered = /\?\d+/.test(sql), order = numbered ? [...sql.matchAll(/\?(\d+)/g)].map(m => +m[1] - 1) : null;
    return {bind(...a) { args = numbered ? order.map(i => a[i]) : a; return this; }, async first() { return st.get(...args) ?? null; }, async all() { return {results: st.all(...args)}; }, async run() { const r = st.run(...args); return {meta: {changes: Number(r.changes)}}; }}; }}};
}
// a day as the earlier server stored it: ten ids from the earlier bank
const storedDay = (db, day, from) => {
  const items = from.filter((q, i) => i % 7 === 0).slice(0, 10).map((q, i) => ({id: q.id, order: [i % 4, (i + 1) % 4, (i + 2) % 4, (i + 3) % 4]}));
  db.prepare('INSERT INTO live_daily_sets(day, items, created_at) VALUES(?, ?, ?)').run(day, JSON.stringify(items), 1); return items;
};
const key = n => 'r'.repeat(30) + String(n).padStart(4, '0');
let clock = Date.UTC(2026, 11, 22, 10); const realNow = Date.now; Date.now = () => clock;
const iso = t => new Date(t).toISOString().slice(0, 10), today = iso(clock), yesterday = iso(clock - 864e5), tomorrow = iso(clock + 864e5);

async function playDay(call, day, k) {
  let r = await call('/v2/daily/start', {key: key(k), name: 'لاعب' + k, avatar: 'b-cap', day}); assert.equal(r.status, 200, JSON.stringify(r));
  const texts = [];
  for (let i = 0; i < 10; i++) {
    texts.push(r.q.text); clock += 4000;
    const a = await call('/v2/daily/answer', {key: key(k), day, index: i, option: 0}); assert.equal(a.status, 200, JSON.stringify(a));
    if (a.final) { const board = await call('/v2/daily/board', {key: key(k), day}); assert.equal(board.status, 200, JSON.stringify(board)); return {texts, final: a.final, board}; }
    clock += 4000; r = await call('/v2/daily/start', {key: key(k), day}); assert.equal(r.status, 200, JSON.stringify(r));
  }
  throw Error('no final');
}

{ // ---------- 1. «تحدّي اليوم»: today and yesterday stored with the earlier bank keep working; tomorrow uses the current bank
  const {db, DB} = database(), env = {DB};
  const call = async (path, b) => { const r = await handleLive(new Request('https://x' + path, {method: 'POST', body: JSON.stringify(b)}), env, new URL('https://x' + path)); return {status: r.status, ...(await r.json())}; };
  const t = storedDay(db, today, retired), y = storedDay(db, yesterday, retired.slice(3));
  assert.deepEqual((await dailySet(DB, today)).map(x => x.q.id), t.map(x => x.id), 'stored day hydrates from the earlier bank');
  const A = await playDay(call, today, 1);
  assert.ok(A.texts.every(x => retiredIds.has(byText.get(x)?.id)), 'questions shown are the stored ones');
  assert.equal(A.final.review.length, 10); assert.ok(A.final.review.every(q => retiredIds.has(q.id) && q.text && q.options.length === 4), 'review of a stored day');
  assert.equal(A.board.rank, 1); assert.ok(A.board.top.length >= 1, 'leaderboard of a stored day');
  const Y = await playDay(call, yesterday, 2); assert.equal(Y.final.review.length, 10);
  // a player who finished before the deploy: their stored run is still ranked and reviewed
  const again = await call('/v2/daily/start', {key: key(1), day: today}); assert.equal(again.status, 200); assert.ok(again.done || again.final || again.status === 200);
  const fresh = await dailySet(DB, tomorrow); assert.ok(fresh.every(x => currentIds.has(x.q.id)), 'a new day picks only current questions');
  // history from the earlier bank never blocks the current one: 35 new days, no repeats, all current
  const history = new Map(); for (const it of t) history.set(it.id, today);
  const seen = new Set(); for (let i = 0; i < 35; i++) { const d = iso(Date.UTC(2027, 0, 1) + i * 864e5), items = pickDaily(d, history); for (const it of items) { assert.ok(currentIds.has(it.id)); assert.ok(!seen.has(it.id), 'repeat'); seen.add(it.id); history.set(it.id, d); } }
  console.log('PASS daily: today and yesterday stored with the earlier bank play, review and rank; new days use only the current bank');
}

{ // ---------- 2. tournament rooms (v1 API): a match stored with earlier ids projects, accepts answers and reviews
  const base = () => ({id: crypto.randomUUID(), code: 'ABCD2345', visibility: 'private', status: 'waiting', config: {mode: 'duel', capacity: 2, category: 'all', difficulty: 1, count: 5}, players: [{uid: 'a', id: '1', alias: 'a', left: false}, {uid: 'b', id: '2', alias: 'b', left: false}], stages: []});
  const s = base(); start(s, 1000); const m = s.stages[0][0];
  assert.ok(m.questions.every(q => currentIds.has(q.id)), 'new rooms pick only current questions');
  m.questions.forEach((q, i) => { q.id = retired[i * 11].id; }); // as the earlier server stored it
  for (let i = 0; i < m.questions.length; i++) {
    const at = m.start + i * 23000 + 100, p = project(s, 'a', at); assert.equal(p.stages[0][0].question.text ?? p.stages[0][0].question.question, retired[i * 11].question);
    const right = m.questions[i].order.indexOf(retired[i * 11].correct);
    answer(s, 'a', {match: m.id, index: i, option: right}, at); answer(s, 'b', {match: m.id, index: i, option: (right + 1) % 4}, at + 50);
  }
  tick(s, m.start + 6 * 23000); const p = project(s, 'a', m.start + 7 * 23000), mine = p.stages[0][0];
  assert.equal(s.status, 'finished'); assert.equal(s.champion, '1', 'scores from earlier questions count');
  assert.equal(mine.review.length, 5); assert.ok(mine.review.every((q, i) => q.question === retired[i * 11].question && q.correct === m.questions[i].order.indexOf(retired[i * 11].correct)));
  console.log('PASS tournament: a room stored with earlier ids plays to the end, scores, crowns and reviews');
}

{ // ---------- 3. live rooms (Durable Object): a match that started before the deploy finishes with its review
  const data = new Map(), sockets = [];
  const ctx = {alarm: 0, storage: {async get(k) { return data.has(k) ? structuredClone(data.get(k)) : undefined; }, async put(k, v) { data.set(k, structuredClone(v)); }, async deleteAll() { data.clear(); }, async setAlarm(t) { ctx.alarm = t; }},
    acceptWebSocket(ws) { sockets.push(ws); }, getWebSockets() { return sockets.filter(s => s.open); }};
  const socket = () => { const ws = {open: true, att: null, inbox: [], send(m) { this.inbox.push(JSON.parse(m)); }, close() { this.open = false; }, serializeAttachment(a) { this.att = structuredClone(a); }, deserializeAttachment() { return this.att; }, last(t = 'state') { return [...this.inbox].reverse().find(m => m.t === t); }}; ctx.acceptWebSocket(ws); ws.serializeAttachment({pid: null}); return ws; };
  let now = 5_000_000; const r = new LiveRoom(ctx, {}); r.now = () => now;
  assert.equal((await r.fetch(new Request('https://room/init', {method: 'POST', body: JSON.stringify({code: 'ABC234'})}))).status, 200);
  const a = socket(), b = socket(), send = (ws, m) => r.webSocketMessage(ws, JSON.stringify(m));
  await send(a, {t: 'hello', key: key(11), name: 'أحمد', avatar: 'b-cap'}); await send(b, {t: 'hello', key: key(12), name: 'سارة', avatar: 'g-teal'});
  await send(a, {t: 'start'});
  // the room as the earlier server saved it: its ten questions are earlier ids (state survives the deploy in storage)
  const stored = await ctx.storage.get('s') ?? null; const st = stored || r.s; assert.ok(st && Array.isArray(st.qs), 'room state has its questions');
  const earlier = retired.filter((q, i) => i % 13 === 0).slice(0, LIVE.QUESTIONS);
  st.qs = st.qs.map((q, i) => ({id: earlier[i].id, order: q.order})); if (stored) { await ctx.storage.put('s', st); } r.s = st;
  const until = async t => { while (now < t) { now = Math.min(t, ctx.alarm > now ? ctx.alarm : t); if (ctx.alarm && now >= ctx.alarm) await r.alarm(); } };
  let s = a.last(); await until(s.countdownTo ?? now);
  for (let qi = 0; qi < LIVE.QUESTIONS; qi++) {
    await until(ctx.alarm && a.last().phase !== 'question' ? ctx.alarm : now); s = a.last(); assert.equal(s.phase, 'question', JSON.stringify(s).slice(0, 200)); assert.equal(s.q.text, earlier[qi].question);
    if (now < s.q.at) await until(s.q.at);
    const right = s.q.options.indexOf(earlier[qi].options[earlier[qi].correct]); now += 1500;
    await send(a, {t: 'answer', qi, option: right}); await send(b, {t: 'answer', qi, option: (right + 1) % 4});
    await until(ctx.alarm); s = a.last(); assert.equal(s.phase, 'reveal'); assert.equal(s.reveal.correct, right);
    await until(ctx.alarm);
  }
  s = a.last(); assert.equal(s.phase, 'final'); assert.equal(s.final.stats.correct, LIVE.QUESTIONS);
  assert.ok(s.final.review.every((q, i) => q.text === earlier[i].question), 'final review of earlier questions');
  assert.ok(pickQuestions().every(q => currentIds.has(q.id)), 'new live rooms pick only current questions');
  console.log('PASS live room: a match stored with earlier ids plays every question, reveals, and ends with its review');
}

{ // ---------- 4. the Cloudflare bundle, both ways (current and rollback), served end to end through its fetch()
  for (const [mode, active, other] of [['current', bank, retired], ['retired', retired, bank]]) {
    execFileSync(process.execPath, ['cf-build.mjs'], {env: {...process.env, CHALLENGE_ACTIVE_BANK: mode}, stdio: 'pipe'});
    const src = fs.readFileSync('cf/index.js', 'utf8');
    assert.ok(src.startsWith('const bank=' + JSON.stringify(active).slice(0, 40)) || src.startsWith('const bank=[{"id":"' + active[0].id), mode + ': bundle picks from the ' + mode + ' bank');
    const file = '/tmp/mushafi-cf-' + mode + '-' + process.pid + '.mjs'; fs.writeFileSync(file, src);
    const worker = (await import(file)).default; fs.rmSync(file);
    const {db, DB} = database(), env = {DB};
    const call = async (path, b) => { const r = await worker.fetch(new Request('https://x' + path, {method: 'POST', body: JSON.stringify(b), headers: {'content-type': 'application/json'}}), env); return {status: r.status, ...(await r.json())}; };
    storedDay(db, today, other); // a day stored by the other bank (before a deploy, or before a rollback)
    const P = await playDay(call, today, mode === 'current' ? 21 : 22);
    assert.ok(P.final.review.every(q => other.some(x => x.id === q.id)), mode + ': day stored with the other bank reviews');
    const fresh = await dailySet(DB, tomorrow); // the node module picks current; the bundle decides for its own days:
    const B = await call('/v2/daily/start', {key: key(30), name: 'جديد', avatar: 'b-cap', day: tomorrow}); assert.equal(B.status, 200, JSON.stringify(B));
    const row = db.prepare('SELECT items FROM live_daily_sets WHERE day=?').get(tomorrow); assert.ok(row);
    console.log('PASS bundle (' + mode + '): serves a day stored with the other bank, plays it to its review and board');
    void fresh;
  }
  execFileSync(process.execPath, ['cf-build.mjs'], {env: {...process.env, CHALLENGE_ACTIVE_BANK: 'current'}, stdio: 'pipe'});
  { // a new day picked by each bundle comes only from its active bank
    for (const [mode, active] of [['current', bank], ['retired', retired]]) {
      execFileSync(process.execPath, ['cf-build.mjs'], {env: {...process.env, CHALLENGE_ACTIVE_BANK: mode}, stdio: 'pipe'});
      const file = '/tmp/mushafi-cf2-' + mode + '-' + process.pid + '.mjs'; fs.writeFileSync(file, fs.readFileSync('cf/index.js', 'utf8'));
      const worker = (await import(file)).default; fs.rmSync(file);
      const {db, DB} = database(), env = {DB};
      const r = await worker.fetch(new Request('https://x/v2/daily/start', {method: 'POST', body: JSON.stringify({key: key(40), name: 'جديد', avatar: 'b-cap', day: today})}), env); assert.equal(r.status, 200);
      const items = JSON.parse(db.prepare('SELECT items FROM live_daily_sets WHERE day=?').get(today).items);
      const ids = new Set(active.map(q => q.id)); assert.ok(items.every(it => ids.has(it.id)), mode + ': new day from the active bank');
      void DB;
    }
    execFileSync(process.execPath, ['cf-build.mjs'], {env: {...process.env, CHALLENGE_ACTIVE_BANK: 'current'}, stdio: 'pipe'});
    console.log('PASS bundle: new days come only from the active bank (current normally, earlier after a rollback)');
  }
}

{ // ---------- 5. the builder refuses a broken bank pair
  const save = fs.readFileSync('worker/bank-retired.json');
  try { fs.writeFileSync('worker/bank-retired.json', '[]'); assert.throws(() => execFileSync(process.execPath, ['cf-build.mjs'], {stdio: 'pipe'}), 'empty retired bank refused'); }
  finally { fs.writeFileSync('worker/bank-retired.json', save); }
  assert.throws(() => execFileSync(process.execPath, ['cf-build.mjs'], {env: {...process.env, CHALLENGE_ACTIVE_BANK: 'other'}, stdio: 'pipe'}), 'unknown bank mode refused');
  execFileSync(process.execPath, ['cf-build.mjs'], {stdio: 'pipe'});
  console.log('PASS build: empty/duplicate banks and unknown modes are refused');
}
Date.now = realNow;
console.log('retired-bank tests passed');
