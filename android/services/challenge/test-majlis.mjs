// Plays whole «وضع المجلس» games against the MajlisRoom Durable Object with a fake runtime and a fake clock.
import assert from 'node:assert/strict';
import {MajlisRoom, MJ, cleanSetup, cleanPrize, mjPoints, handleMajlis} from './worker/majlis.js';
import {MAJLIS_PAGE_JS, majlisPage} from './worker/majlis-web.js';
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
async function majlis() {
  const ctx = runtime(); ctx.storage.owner = ctx;
  const r = new MajlisRoom(ctx, {}); let clock = 5_000_000; r.now = () => clock;
  assert.equal((await r.fetch(new Request('https://majlis/init', {method: 'POST', body: JSON.stringify({code: 'MJ4K7Q'})}))).status, 200);
  assert.equal((await r.fetch(new Request('https://majlis/init', {method: 'POST', body: '{"code":"MJ4K7Q"}'}))).status, 409);
  return {r, ctx, at: () => clock, set: t => { clock = t; },
    until: async t => { while (clock < t) { clock = Math.min(t, ctx.alarm && ctx.alarm > clock ? ctx.alarm : t); if (clock >= ctx.alarm) await r.alarm(); } },
    next: async () => { clock = ctx.alarm; await r.alarm(); }};
}
const key = n => 'm'.repeat(30) + String(n).padStart(4, '0');
const send = (r, ws, m) => r.webSocketMessage(ws, JSON.stringify(m));
const setup = (o = {}) => ({teams: ['عيال أبو فهد', 'بنات الجد'], count: 5, prize: 'الفائز يختار العشاء', tv: false, opts: {wheel: true, buzz: true, aids: true, double: true, age: true}, ...o});
const correctDisp = s => { const q = bank.find(b => b.text === s.q.text || b.question === s.q.text); return s.q.options.indexOf(q.options[q.correct]); };

// validation
assert.equal(cleanSetup({teams: ['أ'], count: 10}).error, 'المجلس يحتاج من فريقين إلى أربعة فرق');
assert.ok(cleanSetup({teams: ['', 'الزمرد'], count: 10}).error.includes('لكل فريق'), 'empty team names are refused');
assert.ok(cleanSetup({teams: ['الذهب', 'الذهب'], count: 10}).error.includes('مختلفة'));
assert.ok(cleanSetup({teams: ['الذهب', 'كلب'], count: 10}).error);
assert.ok(cleanSetup({teams: ['الذهب', 'الزمرد'], count: 7}).error);
assert.equal(cleanSetup({teams: ['الذهب', 'الزمرد', 'الياقوت', 'اللؤلؤ', 'خامس'], count: 10}).error, 'المجلس يحتاج من فريقين إلى أربعة فرق');
assert.deepEqual(cleanSetup(setup()).teams, ['عيال أبو فهد', 'بنات الجد']);
assert.equal(cleanPrize('x'.repeat(61)), null); assert.equal(cleanPrize('<b>عشاء</b>'), 'bعشاء/b'); assert.equal(cleanPrize(''), '');
assert.equal(mjPoints(true, 0, 20000, false), 200); assert.equal(mjPoints(true, 20000, 20000, false), 100); assert.equal(mjPoints(true, 0, 20000, true), 400); assert.equal(mjPoints(false, 0, 20000, true), 0);

{ // full game: 2 teams, app + web + pass-the-phone players, wheel, aids, kids, buzz round with a steal, doubled last question
  const {r, ctx, at, until, next} = await majlis();
  const early = socket(ctx); await send(r, early, {t: 'hello', key: key(9), name: 'مبكر', avatar: 'b-cap'}); assert.equal(early.last('error').code, 'notready');
  const host = socket(ctx);
  await send(r, host, {t: 'hello', key: key(1), name: 'محمد', avatar: 'b-shemagh', setup: setup({teams: ['', 'بنات الجد']})}); assert.equal(host.last('error').code, 'setup');
  const h2 = socket(ctx); await send(r, h2, {t: 'hello', key: key(1), name: 'محمد', avatar: 'b-shemagh', setup: setup()});
  let s = h2.last(); assert.equal(s.phase, 'lobby'); assert.equal(s.host, s.me); assert.deepEqual(s.teams.map(t => t.name), ['عيال أبو فهد', 'بنات الجد']);
  assert.equal(s.players[0].team, null, 'host chooses a team when there is no TV');
  // a web visitor peeks first, then joins with a name and a team
  const web = socket(ctx); await send(r, web, {t: 'peek'}); assert.equal(web.last().me, null); assert.equal(web.last().teams.length, 2);
  await send(r, web, {t: 'hello', key: key(2), web: true, name: 'أبو فهد', team: 1, kid: false});
  const kid = socket(ctx); await send(r, kid, {t: 'hello', key: key(3), web: true, name: 'ريم', team: 0, kid: true});
  const rude = socket(ctx); await send(r, rude, {t: 'hello', key: key(4), web: true, name: 'كلب', team: 0}); assert.equal(rude.last('error').code, 'name');
  await send(r, h2, {t: 'team', team: 0});
  await send(r, h2, {t: 'addlocal', name: 'الجد صالح', team: 1});
  await send(r, h2, {t: 'addlocal', name: 'ك', team: 1}); assert.ok(h2.last('notice'));
  s = h2.last(); const grandpa = s.players.find(p => p.name === 'الجد صالح'); assert.ok(grandpa.local && grandpa.mine); assert.deepEqual(s.mine, [s.me, grandpa.id]);
  assert.deepEqual(s.teams.map(t => t.n), [2, 2]);
  // only the host starts, kick works
  await send(r, web, {t: 'start'}); assert.equal(web.last().phase, 'lobby');
  const troll = socket(ctx); await send(r, troll, {t: 'hello', key: key(5), web: true, name: 'مزعج', team: 1});
  await send(r, h2, {t: 'kick', id: h2.last().players.find(p => p.name === 'مزعج').id}); assert.equal(troll.last('error').code, 'kicked'); assert.equal(h2.last().players.length, 4);
  await send(r, h2, {t: 'start'}); s = h2.last(); assert.equal(s.phase, 'countdown');
  await next(); s = h2.last(); assert.equal(s.phase, 'wheel'); assert.equal(s.wheel.cats.length, 6);
  const cat = s.wheel.cats[s.wheel.pick];
  await next(); s = h2.last(); assert.equal(s.phase, 'question'); assert.equal(s.q.index, 0); assert.equal(s.q.category, cat, 'the wheel picks the round category');
  assert.ok(!JSON.stringify(s).includes('"correct"') && !JSON.stringify(s).includes('explanation'), 'no answer leaks during the question');
  // kids see two wrong options removed; nobody else does
  assert.equal(kid.last().q.cut[kid.last().me].length, 2); assert.equal(h2.last().q.cut[s.me].length, 0);
  assert.ok(!kid.last().q.cut[kid.last().me].includes(correctDisp(kid.last())));
  // answers before the options show are ignored
  await send(r, h2, {t: 'answer', qi: 0, option: 0}); assert.equal(Object.keys(h2.last().q.mine).length, 0);
  await until(s.q.at);
  // team 1 uses «احذف إجابتين» (once only), team 0 uses +10 s
  await send(r, web, {t: 'aid', kind: 'cut'}); let w = web.last(); assert.equal(w.q.cut[w.me].length, 2); assert.equal(w.teams[1].aids.cut, 'أبو فهد');
  assert.equal(h2.last().q.cut[grandpa.id].length, 2, 'pass-the-phone teammates get the cut too'); assert.equal(h2.last().q.cut[s.me].length, 0);
  await send(r, web, {t: 'aid', kind: 'cut'}); assert.equal(web.last().teams[1].aids.cut, 'أبو فهد');
  await send(r, h2, {t: 'aid', kind: 'time'}); assert.deepEqual(h2.last().q.extra, [0]);
  const ok0 = correctDisp(h2.last());
  await send(r, web, {t: 'answer', qi: 0, option: w.q.cut[w.me][0]}); assert.equal(web.last().q.mine[w.me], undefined, 'a removed option cannot be chosen');
  await send(r, web, {t: 'answer', qi: 0, option: ok0});
  await send(r, h2, {t: 'answer', qi: 0, option: ok0});
  const gWrong = [0, 1, 2, 3].find(i => i !== ok0 && !h2.last().q.cut[grandpa.id].includes(i));
  await send(r, kid, {t: 'answer', qi: 0, option: gWrong, as: grandpa.id}); // not her phone
  assert.equal(h2.last().q.answeredCount, 2);
  await send(r, h2, {t: 'answer', qi: 0, option: gWrong, as: grandpa.id});
  assert.equal(h2.last().q.answeredCount, 3); assert.deepEqual(h2.last().q.teamAnswered, [1, 2]);
  const kidOpt = [0, 1, 2, 3].find(i => i !== ok0 && !kid.last().q.cut[kid.last().me].includes(i));
  await send(r, kid, {t: 'answer', qi: 0, option: kidOpt});
  assert.ok(ctx.alarm <= at() + 600, 'everyone answered: the reveal comes straight away');
  await next(); s = h2.last(); assert.equal(s.phase, 'reveal'); assert.equal(s.reveal.correct, ok0);
  assert.ok(s.reveal.gains[s.me] > 100 && s.reveal.gains[grandpa.id] === 0);
  assert.equal(s.reveal.teamGains[0], Math.round(s.reveal.gains[s.me] / 2), 'a team earns the average of its members');
  assert.equal(s.teams[0].score, s.reveal.teamGains[0]);
  // questions 2 and 3 (index 1, 2): same wheel round, nobody answers
  for (const i of [1, 2]) { await next(); s = h2.last(); assert.equal(s.phase, i === 2 ? 'buzz' : 'question'); assert.equal(s.q.index, i); assert.equal(s.q.category, cat); await next(); assert.equal(h2.last().phase, 'reveal'); }
  // index 2 is floor(5/2): it was a buzz round? count 5 → buzz at index 2
  assert.equal(h2.last().reveal.buzz?.none, true, 'the middle question is the buzz round; nobody buzzed');
  // new wheel round at index 3
  await next(); assert.equal(h2.last().phase, 'wheel'); await next(); s = h2.last(); assert.equal(s.q.index, 3); assert.equal(s.q.buzz, false);
  await next(); await next(); s = h2.last(); assert.equal(s.q.index, 4); assert.equal(s.q.double, true, 'last question counts double');
  await until(s.q.at); const ok4 = correctDisp(s);
  await send(r, web, {t: 'answer', qi: 4, option: ok4});
  await next(); s = web.last(); assert.ok(s.reveal.gains[s.me] >= 200, 'double points');
  await next(); s = h2.last(); assert.equal(s.phase, 'final');
  assert.equal(s.final.teams.length, 2); assert.ok(s.final.mvp); assert.equal(s.final.played, 5); assert.ok(s.final.stats[grandpa.id]);
  assert.equal(s.prize, 'الفائز يختار العشاء');
  const late = socket(ctx); await send(r, late, {t: 'hello', key: key(7), web: true, name: 'متأخر', team: 0}); assert.equal(late.last('error').code, 'ended');
  await until(at() + MJ.KEEP_FINAL + 10); assert.equal(await ctx.storage.get('majlis'), undefined);
}

{ // buzz round with a steal, TV presenter host, mid-game join
  const {r, ctx, until, next} = await majlis();
  const host = socket(ctx); await send(r, host, {t: 'hello', key: key(1), name: 'محمد', avatar: 'b-shemagh', setup: setup({tv: true, teams: ['الذهب', 'الزمرد', 'الياقوت'], opts: {wheel: false, buzz: true, aids: false, double: false, age: false}})});
  let s = host.last(); assert.equal(s.tv, true); assert.equal(s.players[0].team, -1, 'the host presents on the TV');
  await send(r, host, {t: 'team', team: 0}); assert.equal(host.last().players[0].team, -1);
  const a = socket(ctx), b = socket(ctx), c = socket(ctx);
  await send(r, a, {t: 'hello', key: key(2), name: 'نورة', avatar: 'g-pink'});
  assert.equal(a.last().players.find(p => p.id === a.last().me).team, null);
  await send(r, a, {t: 'start'});
  await send(r, host, {t: 'start'}); assert.ok(host.last('notice'), 'two teams with players are needed');
  await send(r, a, {t: 'team', team: 0}); await send(r, b, {t: 'hello', key: key(3), web: true, name: 'خالد', team: 1});
  await send(r, host, {t: 'start'}); await next(); s = host.last(); assert.equal(s.phase, 'question', 'no wheel when it is off');
  await send(r, c, {t: 'hello', key: key(4), web: true, name: 'سارة'}); assert.equal(c.last('error').code, 'team');
  const c2 = socket(ctx); await send(r, c2, {t: 'hello', key: key(4), web: true, name: 'سارة', team: 2}); assert.equal(c2.last().phase, 'question', 'late arrivals join mid-game');
  await send(r, host, {t: 'aid', kind: 'cut'}); assert.equal(host.last().teams[0].aids.cut, '', 'aids off');
  await next(); await next(); await next(); await next(); s = host.last(); assert.equal(s.q.index, 2); assert.equal(s.phase, 'buzz');
  await send(r, a, {t: 'buzz'}); assert.equal(a.last().phase, 'buzz', 'too early');
  await until(s.q.at); const ok = correctDisp(s);
  await send(r, host, {t: 'buzz'}); assert.equal(host.last().phase, 'buzz', 'the presenter cannot buzz');
  await send(r, a, {t: 'buzz'}); s = host.last(); assert.equal(s.phase, 'buzzans'); assert.equal(s.bz.name, 'نورة');
  await send(r, b, {t: 'buzz'}); await send(r, b, {t: 'banswer', option: ok}); assert.equal(host.last().phase, 'buzzans', 'only the buzzer answers');
  await send(r, a, {t: 'banswer', option: (ok + 1) % 4}); s = host.last(); assert.equal(s.phase, 'buzz', 'wrong: the other teams can steal'); assert.deepEqual(s.locked, [0]); assert.equal(s.bres.ok, false);
  await until(s.q.at); await send(r, a, {t: 'buzz'}); assert.equal(host.last().phase, 'buzz', 'locked team cannot buzz again');
  await send(r, b, {t: 'buzz'}); await send(r, b, {t: 'banswer', option: ok}); s = host.last();
  assert.equal(s.phase, 'reveal'); assert.equal(s.reveal.buzz.ok, true); assert.equal(s.reveal.teamGains[1], 200); assert.equal(s.teams[1].score >= 200, true);
  // host ends early
  await send(r, a, {t: 'end'}); assert.equal(host.last().phase, 'reveal');
  await send(r, host, {t: 'end'}); assert.equal(host.last().phase, 'final');
}

{ // timeouts: buzzer who never answers loses the turn; idle lobby closes
  const {r, ctx, until, next, at} = await majlis();
  const host = socket(ctx); await send(r, host, {t: 'hello', key: key(1), name: 'محمد', avatar: 'b-kufi', setup: setup({opts: {wheel: false, buzz: true, aids: true, double: false, age: false}})});
  const b = socket(ctx); await send(r, host, {t: 'team', team: 0}); await send(r, b, {t: 'hello', key: key(2), web: true, name: 'خالد', team: 1});
  await send(r, host, {t: 'start'}); await next();
  for (let i = 0; i < 4; i++) await next();
  let s = host.last(); assert.equal(s.phase, 'buzz'); await until(s.q.at);
  await send(r, b, {t: 'buzz'}); await next(); s = host.last(); assert.equal(s.phase, 'buzz'); assert.deepEqual(s.locked, [1]);
  await until(s.q.at); await send(r, host, {t: 'buzz'}); await next(); s = host.last(); assert.equal(s.phase, 'reveal'); assert.equal(s.reveal.buzz.ok, false);
  // a player who leaves mid-game drops out of the team average
  await send(r, b, {t: 'leave'}); assert.equal(host.last().teams[1].n, 0);
}
{ const {r, ctx, at, until} = await majlis(); await until(at() + 5 * 60000 + 10); assert.equal(await ctx.storage.get('majlis'), undefined, 'a majlis never set up expires'); }

// routes and the browser page
{
  const page = await handleMajlis(new Request('https://x.dev/m/mj4k7q'), {}, new URL('https://x.dev/m/mj4k7q'));
  assert.equal(page.status, 200); const html = await page.text();
  assert.ok(html.includes('data-code="MJ4K7Q"') && html.includes('/m/app.js') && !html.includes('<script>'));
  assert.ok(page.headers.get('content-security-policy').includes("script-src 'self'"));
  assert.equal((await handleMajlis(new Request('https://x.dev/m/ABCDE1'), {}, new URL('https://x.dev/m/ABCDE1'))).status, 404);
  assert.equal((await handleMajlis(new Request('https://x.dev/m/app.js'), {}, new URL('https://x.dev/m/app.js'))).headers.get('content-type'), 'text/javascript; charset=utf-8');
  new Function(MAJLIS_PAGE_JS.replace(/\)\(\);$/, ')')); // parses
  assert.ok(!/github|chatgpt/i.test(MAJLIS_PAGE_JS + majlisPage('ABC234')));
  assert.equal((await handleMajlis(new Request('https://x.dev/v2/majlis'), {}, new URL('https://x.dev/v2/majlis'))).status, 426);
}
console.log('majlis tests passed');
