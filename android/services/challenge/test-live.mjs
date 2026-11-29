// Plays whole live matches against the LiveRoom Durable Object with a fake runtime and a fake clock.
import assert from 'node:assert/strict';
import {LiveRoom, Matchmaker, LIVE, cleanName, points, pickQuestions, handleLive} from './worker/live.js';
import bank from './worker/bank.json' with {type: 'json'};

function runtime() {
  const data = new Map(), sockets = [];
  return {sockets, alarm: 0, storage: {
    async get(k) { return data.has(k) ? structuredClone(data.get(k)) : undefined; },
    async put(k, v) { data.set(k, structuredClone(v)); },
    async deleteAll() { data.clear(); },
    async setAlarm(t) { this.owner.alarm = t; },
  }, acceptWebSocket(ws) { sockets.push(ws); }, getWebSockets() { return sockets.filter(s => s.open); }};
}
function socket(ctx) {
  const ws = {open: true, att: null, inbox: [], closed: null,
    send(m) { this.inbox.push(JSON.parse(m)); }, close(code, why) { this.open = false; this.closed = {code, why}; },
    serializeAttachment(a) { this.att = structuredClone(a); }, deserializeAttachment() { return this.att; },
    last(t = 'state') { return [...this.inbox].reverse().find(m => m.t === t); }};
  ctx.acceptWebSocket(ws); ws.serializeAttachment({pid: null}); return ws;
}
async function room(quick = false) {
  const ctx = runtime(); ctx.storage.owner = ctx;
  const r = new LiveRoom(ctx, {}); let clock = 1_000_000; r.now = () => clock;
  const res = await r.fetch(new Request('https://room/init', {method: 'POST', body: JSON.stringify({code: 'ABC234', quick})}));
  assert.equal(res.status, 200);
  assert.equal((await r.fetch(new Request('https://room/init', {method: 'POST', body: '{"code":"ABC234"}'}))).status, 409);
  return {r, ctx, tick: async ms => { clock += ms; if (ctx.alarm && clock >= ctx.alarm) await r.alarm(); }, at: () => clock,
    until: async t => { while (clock < t) { clock = Math.min(t, ctx.alarm && ctx.alarm > clock ? ctx.alarm : t); if (clock >= ctx.alarm) await r.alarm(); } }};
}
const key = n => 'k'.repeat(30) + String(n).padStart(4, '0');
const send = (r, ws, m) => r.webSocketMessage(ws, JSON.stringify(m));

// names
assert.equal(cleanName('  أبو   فهد '), 'أبو فهد');
assert.equal(cleanName('a'), null); assert.equal(cleanName('x'.repeat(17)), null);
assert.equal(cleanName('كلب'), null); assert.equal(cleanName('<script>'), null); assert.equal(cleanName('Noura_1'), 'Noura_1');
// points
assert.equal(points(false, 0, 1), 0); assert.equal(points(true, 0, 1), 1000); assert.equal(points(true, 15000, 1), 500);
assert.equal(points(true, 7500, 3), 950); assert.equal(points(true, 7500, 9), 1050);
// questions: 10 unique, ramped difficulty
for (let i = 0; i < 50; i++) { const q = pickQuestions(); assert.equal(new Set(q.map(x => x.id)).size, 10); assert.deepEqual(q.map(x => bank.find(b => b.id === x.id).difficulty), [1, 1, 1, 2, 2, 2, 2, 3, 3, 3]); }

{ // friends match, 3 players
  const {r, ctx, tick, until, at} = await room();
  const a = socket(ctx), b = socket(ctx), c = socket(ctx);
  await send(r, a, {t: 'hello', key: key(1), name: 'أبو فهد', avatar: 'b-shemagh'});
  let s = a.last(); assert.equal(s.phase, 'lobby'); assert.equal(s.players.length, 1); assert.equal(s.host, s.me);
  await send(r, a, {t: 'start'}); assert.equal(a.last('notice').text, 'تحتاج لاعبًا آخر على الأقل');
  await send(r, b, {t: 'hello', key: key(2), name: 'نورة', avatar: 'g-pink'});
  await send(r, c, {t: 'hello', key: key(3), name: 'كلب', avatar: 'g-pink'}); assert.equal(c.last('error').code, 'name'); assert.equal(c.open, false);
  const c2 = socket(ctx); await send(r, c2, {t: 'hello', key: key(3), name: 'سارة', avatar: 'zzz'}); assert.equal(c2.last('error').code, 'bad');
  const c3 = socket(ctx); await send(r, c3, {t: 'hello', key: key(3), name: 'سارة', avatar: 'g-teal'});
  assert.equal(a.last().players.length, 3);
  await send(r, b, {t: 'start'}); assert.equal(b.last().phase, 'lobby'); // only the host starts
  await send(r, a, {t: 'start'}); s = a.last(); assert.equal(s.phase, 'countdown'); assert.ok(!s.q, 'question hidden during countdown');
  const late = socket(ctx); await send(r, late, {t: 'hello', key: key(9), name: 'متأخر', avatar: 'b-cap'}); assert.equal(late.last('error').code, 'started');
  await until(s.countdownTo); s = a.last(); assert.equal(s.phase, 'question'); assert.equal(s.q.index, 0); assert.ok(!('correct' in s.q));
  assert.ok(!JSON.stringify(s).includes('explanation'));
  let totalA = 0, totalB = 0;
  for (let qi = 0; qi < LIVE.QUESTIONS; qi++) {
    s = a.last(); assert.equal(s.phase, 'question'); assert.equal(s.q.index, qi);
    if (at() < s.q.at) await until(s.q.at);
    const q = bank.find(x => x.text === s.q.text || x.question === s.q.text), right = s.q.options.indexOf(q.options[q.correct]);
    await tick(2000); await send(r, a, {t: 'answer', qi, option: right});
    await send(r, a, {t: 'answer', qi, option: (right + 1) % 4}); // second answer ignored
    assert.equal(a.last().q.mine, right); assert.equal(b.last().q.mine, undefined);
    await tick(3000); await send(r, b, {t: 'answer', qi, option: (right + 1) % 4});
    await send(r, b, {t: 'answer', qi: qi + 1, option: right}); // wrong question index ignored
    // everyone online answered? c3 has not → question runs to its deadline unless c3 answers
    if (qi % 2) { await send(r, c3, {t: 'answer', qi, option: right}); assert.ok(ctx.alarm <= at() + 600); }
    await until(ctx.alarm); s = a.last(); assert.equal(s.phase, 'reveal');
    assert.equal(s.reveal.correct, right); assert.equal(s.reveal.counts.reduce((x, y) => x + y), qi % 2 ? 3 : 2);
    totalA += s.reveal.gain; totalB += b.last().reveal.gain; assert.equal(b.last().reveal.gain, 0);
    await send(r, b, {t: 'react', r: 0}); await send(r, b, {t: 'react', r: 1}); // rate limited
    assert.equal(a.inbox.filter(m => m.t === 'react').length, qi + 1);
    await until(ctx.alarm);
  }
  s = a.last(); assert.equal(s.phase, 'final'); assert.equal(s.players[0].id, s.me); assert.equal(s.players[0].score, totalA);
  assert.equal(s.final.stats.correct, 10); assert.equal(s.final.review.length, 10); assert.equal(totalB, 0);
  assert.equal(s.players[0].streak, 10);
  // streak bonus: 1st 500+433=933 … capped from the 4th
  await until(ctx.alarm); assert.equal(a.open, false); assert.equal(await ctx.storage.get('room'), undefined);
}
{ // lobby leave hands the host over; reconnect replaces the old socket
  const {r, ctx} = await room();
  const a = socket(ctx), b = socket(ctx);
  await send(r, a, {t: 'hello', key: key(1), name: 'Ali', avatar: 'b-cap'}); await send(r, b, {t: 'hello', key: key(2), name: 'Omar', avatar: 'b-kufi'});
  const a2 = socket(ctx); await send(r, a2, {t: 'hello', key: key(1), name: 'Ali', avatar: 'b-hair'}); assert.equal(a.open, false); assert.equal(a2.last().players.length, 2);
  await send(r, a2, {t: 'leave'}); assert.equal(b.last().players.length, 1); assert.equal(b.last().host, b.last().me);
}
{ // quick match: starts by itself 8 s after the second player, gives up alone after 30 s
  const {r, ctx, until, at} = await room(true);
  const a = socket(ctx); await send(r, a, {t: 'hello', key: key(1), name: 'Ali', avatar: 'b-cap'});
  await send(r, a, {t: 'start'}); assert.equal(a.last().phase, 'lobby');
  const b = socket(ctx); const t0 = at(); await send(r, b, {t: 'hello', key: key(2), name: 'Omar', avatar: 'b-kufi'});
  assert.equal(a.last().startAt, t0 + LIVE.QUICK_WAIT); await until(t0 + LIVE.QUICK_WAIT); assert.equal(a.last().phase, 'countdown');
  const solo = await room(true); const x = socket(solo.ctx); await send(solo.r, x, {t: 'hello', key: key(5), name: 'Solo', avatar: 'g-teal'});
  await solo.until(solo.at() + LIVE.QUICK_GIVE_UP); assert.equal(x.last('error').code, 'nomatch');
}
{ // a full quick room starts in 2 s
  const {r, ctx, until, at} = await room(true); const socks = [];
  for (let i = 0; i < LIVE.QUICK_MAX; i++) { const w = socket(ctx); socks.push(w); await send(r, w, {t: 'hello', key: key(i), name: 'P' + i + 'x', avatar: 'b-cap'}); }
  const extra = socket(ctx); await send(r, extra, {t: 'hello', key: key(99), name: 'Extra', avatar: 'b-cap'}); assert.equal(extra.last('error').code, 'full');
  await until(at() + 2000); assert.equal(socks[0].last().phase, 'countdown');
}
{ // worker routing guards
  const env = {LIVE: null};
  assert.equal((await handleLive(new Request('https://x/v2/live?mode=join&code=ABC234'), env, new URL('https://x/v2/live?mode=join&code=ABC234'))).status, 426);
  const up = u => new Request(u, {headers: {Upgrade: 'websocket'}});
  assert.equal((await handleLive(up('https://x/v2/live?mode=join&code=abc'), env, new URL('https://x/v2/live?mode=join&code=abc'))).status, 400);
  assert.equal((await handleLive(up('https://x/v2/nope'), env, new URL('https://x/v2/nope'))).status, 404);
}
console.log('PASS live: lobby, host start, name filter, countdown secrecy, synced questions, single answers, early close, speed+streak points, reveal counts, reactions rate limit, final review, cleanup, host hand-over, reconnect, quick auto-start, no-match, full room, routing.');
