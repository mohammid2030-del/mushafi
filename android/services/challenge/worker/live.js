// «تحدّي مصحفي» v2: live matches. Every player sees the same question at the same moment;
// one Durable Object per room keeps the state and talks to players over hibernating WebSockets.
// No account needed: a random device key (kept on the phone) identifies a player inside a room.
import bank from './bank.json' with {type:'json'};
import bankRetired from './bank-retired.json' with {type:'json'}; // earlier bank: looked up by id only (stored days, rooms, reviews), never picked
const qById = new Map([...bankRetired, ...bank].map(q => [q.id, q]));
import {handleDaily} from './daily.js';
import {handleMajlis} from './majlis.js';

export const LIVE = {QUESTIONS: 10, COUNTDOWN: 3000, READ: 3000, QUESTION: 30000, REVEAL: 6000, MAX_PLAYERS: 16, QUICK_MAX: 8, QUICK_WAIT: 8000, QUICK_GIVE_UP: 30000, IDLE: 30 * 60000, KEEP_FINAL: 10 * 60000};
export const AVATARS = ['guest', 'b-ghutra', 'b-shemagh', 'b-kufi', 'b-hair', 'b-curly', 'b-cap', 'g-purple', 'g-pink', 'g-teal', 'g-white', 'g-mustard', 'g-black', 'm-ghutra', 'm-glasses', 'm-dark', 'e-shemagh', 'e-ghutra', 'e-kufi'];
/** Country code shown as a flag next to a name; Israel is shown as Palestine. */
export const countryOf = raw => { const c = String(raw || '').toUpperCase(); return c === 'IL' ? 'PS' : /^[A-Z]{2}$/.test(c) && !['XX', 'T1', 'EU', 'AP'].includes(c) ? c : ''; };
export const REACTIONS = 4;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DIFFICULTY = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
const BLOCKED = ['كلب', 'حمار', 'خنزير', 'زق', 'زب', 'كس', 'طيز', 'شرموط', 'قحب', 'منيوك', 'نيك', 'لوطي', 'عاهر', 'fuck', 'shit', 'bitch', 'sex', 'porn', 'dick', 'pussy', 'nigg', 'ass'];

const rand = n => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const newCode = () => Array.from({length: 6}, () => CODE_CHARS[rand(CODE_CHARS.length)]).join('');
export const validCode = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(c);

export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/[\u0000-\u001f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim();
  if ([...name].length < 2 || [...name].length > 16) return null;
  if (!/^[\p{Script=Arabic}A-Za-z0-9 ._-]+$/u.test(name)) return null;
  const flat = name.toLowerCase().replace(/[\s._-]/g, '').replace(/[ًٌٍَُِّْـ]/g, '');
  if (BLOCKED.some(w => flat.includes(w))) return null;
  return name;
}

export function pickQuestions() {
  const used = new Set();
  return DIFFICULTY.map(d => {
    const pool = bank.filter(q => q.difficulty === d && !used.has(q.id));
    const q = pool[rand(pool.length)]; used.add(q.id);
    return {id: q.id, order: shuffle([0, 1, 2, 3])};
  });
}

export function points(correct, ms, streak) {
  if (!correct) return 0;
  const left = Math.max(0, LIVE.QUESTION - ms);
  return 100 + Math.round(100 * left / LIVE.QUESTION) + 20 * Math.max(0, Math.min(streak, 4) - 1);
}

export async function playerId(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{32,64}$/.test(key)) return null;
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mushafi-live:' + key)));
  return Array.from(d.slice(0, 9), b => b.toString(16).padStart(2, '0')).join('');
}

export const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*'}});
export const guestNumber = n => (n * 7919 + 104729) % 900000 + 100000; // a bijection on 1…900000: unique and not sequential-looking
const utcDay = t => new Date(t).toISOString().slice(0, 10);
async function body(request) { if (request.method !== 'POST') return null; try { const t = await request.text(); return t.length < 2000 ? JSON.parse(t) : null; } catch { return null; } }

/** Worker entry for /v2/*. */
export async function handleLive(request, env, url) {
  const path = url.pathname;
  if (path === '/v2/health') return json({ok: !!env.LIVE, live: 1, majlis: !!env.MAJLIS});
  if (path === '/v2/majlis' || path.startsWith('/m/')) return handleMajlis(request, env, url);
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400'}});
  if (path === '/v2/guest') {
    const b = await body(request), pid = await playerId(b?.key); if (!pid) return json({error: 'طلب غير صالح'}, 400);
    await env.DB.prepare('INSERT OR IGNORE INTO live_guests(pid, created_at) VALUES(?, ?)').bind(pid, Date.now()).run();
    const row = await env.DB.prepare('SELECT n FROM live_guests WHERE pid=?').bind(pid).first();
    return json({name: 'لاعب ' + guestNumber(row.n)});
  }
  if (path === '/v2/profile') {
    const b = await body(request), pid = await playerId(b?.key), now = Date.now(); if (!pid) return json({error: 'طلب غير صالح'}, 400);
    const avatar = AVATARS.includes(b.avatar) ? b.avatar : 'guest', cc = countryOf(request.cf?.country);
    let row = await env.DB.prepare('SELECT * FROM live_players WHERE pid=?').bind(pid).first();
    if (!row) {
      let name = b.name == null || b.name === '' ? null : cleanName(b.name);
      if (b.name && !name) return json({error: 'اختر اسمًا مناسبًا من 2 إلى 16 حرفًا'}, 400);
      if (!name) { await env.DB.prepare('INSERT OR IGNORE INTO live_guests(pid, created_at) VALUES(?, ?)').bind(pid, now).run(); name = 'لاعب ' + guestNumber((await env.DB.prepare('SELECT n FROM live_guests WHERE pid=?').bind(pid).first()).n); }
      await env.DB.prepare('INSERT OR IGNORE INTO live_players(pid, name, avatar, cc, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?)').bind(pid, name, avatar, cc, now, now).run();
    } else await env.DB.prepare("UPDATE live_players SET avatar=?, cc=CASE WHEN cc='' THEN ? ELSE cc END, updated_at=? WHERE pid=?").bind(avatar, cc, now, pid).run();
    row = await env.DB.prepare('SELECT name, avatar, cc FROM live_players WHERE pid=?').bind(pid).first();
    // the new picture shows straight away in today's (and yesterday's / tomorrow's) daily ranking
    await env.DB.prepare('UPDATE live_daily_runs SET avatar=?, name=?, cc=? WHERE pid=? AND day IN (?, ?, ?)').bind(row.avatar, row.name, row.cc, pid, utcDay(now - 864e5), utcDay(now), utcDay(now + 864e5)).run();
    return json({name: row.name, avatar: row.avatar, cc: row.cc});
  }
  if (path.startsWith('/v2/daily/')) { const b = await body(request); return handleDaily(path, b, env, {pid: await playerId(b?.key), cleanName, AVATARS, json, utcDay, cc: countryOf(request.cf?.country)}); }
  if (path === '/v2/daily') {
    const b = await body(request), pid = await playerId(b?.key), now = Date.now();
    if (!pid || typeof b.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.day) || ![utcDay(now - 864e5), utcDay(now), utcDay(now + 864e5)].includes(b.day)
      || !Number.isInteger(b.correct) || b.correct < 0 || b.correct > 10 || !Number.isInteger(b.ms) || b.ms < 0 || b.ms > 3600000) return json({error: 'طلب غير صالح'}, 400);
    const name = cleanName(b.name) || 'لاعب', avatar = AVATARS.includes(b.avatar) ? b.avatar : 'guest';
    await env.DB.prepare('INSERT OR IGNORE INTO live_daily(day, pid, name, avatar, correct, ms, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)').bind(b.day, pid, name, avatar, b.correct, b.ms, now).run();
    const mine = await env.DB.prepare('SELECT correct, ms FROM live_daily WHERE day=? AND pid=?').bind(b.day, pid).first();
    const r = await env.DB.prepare('SELECT SUM(CASE WHEN correct>?1 OR (correct=?1 AND ms<?2) THEN 1 ELSE 0 END) AS ahead, COUNT(*) AS total FROM live_daily WHERE day=?3').bind(mine.correct, mine.ms, b.day).first();
    return json({rank: (r.ahead || 0) + 1, total: r.total, correct: mine.correct});
  }
  const room = path.match(/^\/v2\/room\/([A-Z2-9]{6})$/);
  if (room && request.method === 'GET') {
    if (!validCode(room[1])) return json({error: 'رمز غير صالح'}, 400);
    return env.LIVE.get(env.LIVE.idFromName(room[1])).fetch('https://room/status');
  }
  if (path !== '/v2/live') return json({error: 'مسار غير موجود'}, 404);
  if (request.headers.get('Upgrade') !== 'websocket') return json({error: 'يتطلب اتصالًا مباشرًا'}, 426);
  const mode = url.searchParams.get('mode');
  let code = url.searchParams.get('code'), quick = false;
  if (mode === 'create') {
    for (let i = 0; ; i++) {
      if (i === 6) return json({error: 'تعذر إنشاء غرفة، أعد المحاولة'}, 503);
      code = newCode();
      const r = await env.LIVE.get(env.LIVE.idFromName(code)).fetch('https://room/init', {method: 'POST', body: JSON.stringify({code, quick: false})});
      if (r.ok) break;
    }
  } else if (mode === 'quick') {
    const r = await env.MATCH.get(env.MATCH.idFromName('main')).fetch('https://match/next', {method: 'POST'});
    if (!r.ok) return json({error: 'المطابقة مشغولة، أعد المحاولة'}, 503);
    ({code} = await r.json()); quick = true;
  } else if (mode !== 'join' || !validCode(code)) return json({error: 'طلب غير صالح'}, 400);
  const u = new URL('https://room/ws'); u.searchParams.set('code', code); if (quick) u.searchParams.set('quick', '1'); u.searchParams.set('cc', countryOf(request.cf?.country));
  return env.LIVE.get(env.LIVE.idFromName(code)).fetch(new Request(u, request));
}

/** Hands out the room a quick-match player should join: the newest open quick room, or a new one. */
export class Matchmaker {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch() {
    const now = Date.now(), cur = await this.ctx.storage.get('cur');
    if (cur && now - cur.created < 20000) {
      const s = await this.env.LIVE.get(this.env.LIVE.idFromName(cur.code)).fetch('https://room/status').then(r => r.json()).catch(() => null);
      if (s && s.exists && s.phase === 'lobby' && s.players < LIVE.QUICK_MAX) return json({code: cur.code});
    }
    for (let i = 0; i < 6; i++) {
      const code = newCode();
      const r = await this.env.LIVE.get(this.env.LIVE.idFromName(code)).fetch('https://room/init', {method: 'POST', body: JSON.stringify({code, quick: true})});
      if (r.ok) { await this.ctx.storage.put('cur', {code, created: now}); return json({code}); }
    }
    return json({error: 'busy'}, 503);
  }
}

export class LiveRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.s = null; this.reactAt = new Map(); }
  async load() { if (!this.s) this.s = (await this.ctx.storage.get('room')) || null; return this.s; }
  async save() { await this.ctx.storage.put('room', this.s); }
  now() { return Date.now(); }

  async fetch(request) {
    const url = new URL(request.url), s = await this.load();
    if (url.pathname === '/init') {
      if (s) return json({error: 'exists'}, 409);
      const b = await request.json();
      this.s = {code: b.code, quick: !!b.quick, created: this.now(), phase: 'lobby', host: null, players: {}, order: [], qs: [], qi: -1, at: 0, end: 0, answers: {}, history: [], startAt: 0, active: this.now()};
      await this.save(); await this.ctx.storage.setAlarm(this.now() + (b.quick ? LIVE.QUICK_GIVE_UP : LIVE.IDLE));
      return json({ok: true});
    }
    if (url.pathname === '/status') return json(s ? {exists: true, phase: s.phase, players: this.present().length, quick: s.quick} : {exists: false});
    if (url.pathname !== '/ws') return json({error: 'not found'}, 404);
    if (!s) return json({error: 'الغرفة غير موجودة. تأكد من الرمز'}, 404);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({pid: null, cc: countryOf(url.searchParams.get('cc'))});
    return new Response(null, {status: 101, webSocket: pair[0]});
  }

  present() { const s = this.s; return s.order.filter(id => !s.players[id].left); }
  sockets(pid) { return this.ctx.getWebSockets().filter(ws => (ws.deserializeAttachment() || {}).pid === pid); }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  fail(ws, code, text) { this.send(ws, {t: 'error', code, text}); try { ws.close(4000, code); } catch {} }

  async webSocketMessage(ws, raw) {
    const s = await this.load(); if (!s) return this.fail(ws, 'gone', 'انتهت الغرفة');
    let m; try { if (typeof raw !== 'string' || raw.length > 2000) throw 0; m = JSON.parse(raw); } catch { return; }
    const now = this.now(), att = ws.deserializeAttachment() || {};
    if (m.t === 'ping') return this.send(ws, {t: 'pong', now, c: m.c});
    if (m.t === 'hello') {
      const pid = await playerId(m.key); let name = cleanName(m.name), avatar = AVATARS.includes(m.avatar) ? m.avatar : null, cc = att.cc || '';
      if (!pid) return this.fail(ws, 'bad', 'تعذر التعرف على الجهاز');
      const card = this.env.DB ? await this.env.DB.prepare('SELECT name, avatar, cc FROM live_players WHERE pid=?').bind(pid).first().catch(() => null) : null;
      if (card) { name = card.name; avatar = avatar || card.avatar; cc = card.cc || cc; } // a chosen name never changes
      if (!name) return this.fail(ws, 'name', 'اختر اسمًا مناسبًا من 2 إلى 16 حرفًا');
      if (!avatar) return this.fail(ws, 'bad', 'اختر شخصيتك');
      const p = s.players[pid];
      if (!p) {
        if (s.phase !== 'lobby') return this.fail(ws, 'started', 'بدأت المباراة، انتظر الجولة القادمة');
        if (this.present().length >= (s.quick ? LIVE.QUICK_MAX : LIVE.MAX_PLAYERS)) return this.fail(ws, 'full', 'الغرفة ممتلئة');
        s.players[pid] = {name, avatar, cc, score: 0, streak: 0, correct: 0, ms: 0, answered: 0, left: false, joined: now};
        s.order.push(pid);
      } else { if (p.left && s.phase !== 'lobby') return this.fail(ws, 'started', 'بدأت المباراة، انتظر الجولة القادمة'); p.left = false; if (s.phase === 'lobby') { p.name = name; p.avatar = avatar; p.cc = cc; } }
      if (!s.host || s.players[s.host].left) s.host = pid;
      for (const old of this.sockets(pid)) if (old !== ws) try { old.close(4001, 'replaced'); } catch {}
      ws.serializeAttachment({pid});
      if (s.quick && s.phase === 'lobby') this.quickSchedule(now);
      s.active = now; await this.save(); await this.armAlarm();
      return this.broadcast();
    }
    const pid = att.pid; if (!pid || !s.players[pid]) return;
    if (m.t === 'start') {
      if (s.quick || s.phase !== 'lobby' || pid !== s.host) return;
      if (this.present().length < 2) return this.send(ws, {t: 'notice', text: 'تحتاج لاعبًا آخر على الأقل'});
      this.begin(now); await this.save(); await this.armAlarm(); return this.broadcast();
    }
    if (m.t === 'answer') {
      if (s.phase !== 'question' || m.qi !== s.qi || s.answers[pid] || now < s.at || !Number.isInteger(m.option) || m.option < 0 || m.option > 3) return;
      const ms = Math.min(LIVE.QUESTION, now - s.at);
      s.answers[pid] = {option: s.qs[s.qi].order[m.option], ms};
      const waiting = this.present().filter(id => !s.answers[id] && this.sockets(id).length);
      if (!waiting.length) s.end = Math.min(s.end, now + 600);
      await this.save(); await this.armAlarm(); return this.broadcast();
    }
    if (m.t === 'react') {
      if (!Number.isInteger(m.r) || m.r < 0 || m.r >= REACTIONS) return;
      if (now - (this.reactAt.get(pid) || 0) < 1500) return; this.reactAt.set(pid, now);
      for (const w of this.ctx.getWebSockets()) this.send(w, {t: 'react', id: pid, r: m.r});
      return;
    }
    if (m.t === 'leave') { await this.leave(pid); try { ws.close(1000, 'left'); } catch {} }
  }

  async webSocketClose(ws) {
    const s = await this.load(); const pid = (ws.deserializeAttachment() || {}).pid;
    if (!s || !pid || !s.players[pid] || this.sockets(pid).some(w => w !== ws)) return;
    if (s.phase === 'lobby') await this.leave(pid); else this.broadcast();
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }

  async leave(pid) {
    const s = this.s; if (!s.players[pid]) return;
    if (s.phase === 'lobby') { delete s.players[pid]; s.order = s.order.filter(id => id !== pid); } else s.players[pid].left = true;
    if (s.host === pid) s.host = this.present()[0] || null;
    if (s.quick && s.phase === 'lobby') this.quickSchedule(this.now());
    await this.save(); await this.armAlarm(); this.broadcast();
  }

  quickSchedule(now) {
    const s = this.s, n = this.present().length;
    s.startAt = n >= LIVE.QUICK_MAX ? now + 2000 : n >= 2 ? (s.startAt || now + LIVE.QUICK_WAIT) : 0;
  }

  begin(now) {
    const s = this.s; s.qs = pickQuestions(); s.qi = 0; s.phase = 'countdown'; s.at = now + LIVE.COUNTDOWN + LIVE.READ; s.end = s.at + LIVE.QUESTION; s.answers = {}; s.startAt = 0;
  }

  async armAlarm() {
    const s = this.s; let t;
    if (s.phase === 'lobby') t = s.startAt || s.active + (s.quick ? LIVE.QUICK_GIVE_UP : LIVE.IDLE);
    else if (s.phase === 'countdown') t = s.at - LIVE.READ;
    else if (s.phase === 'question') t = s.end;
    else if (s.phase === 'reveal') t = s.next;
    else t = s.finished + LIVE.KEEP_FINAL;
    await this.ctx.storage.setAlarm(t);
  }

  async alarm() {
    const s = await this.load(); if (!s) return; const now = this.now();
    if (s.phase === 'lobby') {
      if (s.startAt && now >= s.startAt - 50 && this.present().length >= 2) this.begin(now);
      else if (now >= s.active + (s.quick ? LIVE.QUICK_GIVE_UP : LIVE.IDLE) - 50) {
        for (const ws of this.ctx.getWebSockets()) this.fail(ws, s.quick ? 'nomatch' : 'idle', s.quick ? 'لا يوجد منافسون الآن، جرّب بعد قليل أو العب مع أصدقائك' : 'انتهت مهلة الغرفة');
        await this.ctx.storage.deleteAll(); this.s = null; return;
      }
    } else if (s.phase === 'countdown' && now >= s.at - LIVE.READ - 50) s.phase = 'question';
    else if (s.phase === 'question' && now >= s.end - 50) this.reveal(now);
    else if (s.phase === 'reveal' && now >= s.next - 50) {
      if (s.qi + 1 >= s.qs.length) { s.phase = 'final'; s.finished = now; }
      else { s.qi++; s.phase = 'question'; s.at = now + LIVE.READ; s.end = s.at + LIVE.QUESTION; s.answers = {}; }
    } else if (s.phase === 'final' && now >= s.finished + LIVE.KEEP_FINAL - 50) {
      for (const ws of this.ctx.getWebSockets()) try { ws.close(1000, 'done'); } catch {}
      await this.ctx.storage.deleteAll(); this.s = null; return;
    }
    await this.save(); await this.armAlarm(); this.broadcast();
  }

  reveal(now) {
    const s = this.s, q = qById.get(s.qs[s.qi].id), before = this.ranking().map(r => r.id), counts = [0, 0, 0, 0], gains = {};
    for (const id of s.order) {
      const p = s.players[id], a = s.answers[id];
      if (a) counts[a.option]++;
      const ok = !!a && a.option === q.correct;
      p.streak = ok ? p.streak + 1 : 0;
      const g = points(ok, a ? a.ms : LIVE.QUESTION, p.streak);
      p.score += g; gains[id] = g;
      if (a) { p.answered++; p.ms += a.ms; } if (ok) { p.correct++; p.best = Math.min(p.best ?? 1e9, a.ms); }
    }
    s.history.push({id: q.id, counts, gains, answers: Object.fromEntries(Object.entries(s.answers).map(([k, v]) => [k, v.option])), before});
    s.phase = 'reveal'; s.next = now + LIVE.REVEAL;
  }

  ranking() {
    const s = this.s;
    return s.order.map(id => ({id, ...s.players[id]})).sort((a, b) => b.score - a.score || a.ms - b.ms || a.joined - b.joined);
  }

  view(pid) {
    const s = this.s, now = this.now(), online = new Set(this.ctx.getWebSockets().map(w => (w.deserializeAttachment() || {}).pid));
    const players = this.ranking().map((p, i) => ({id: p.id, name: p.name, avatar: p.avatar, cc: p.cc || '', score: p.score, streak: p.streak, rank: i + 1, left: p.left, online: online.has(p.id), answered: s.phase === 'question' ? !!s.answers[p.id] : undefined}));
    const v = {t: 'state', now, code: s.code, quick: s.quick, phase: s.phase, host: s.host, me: pid, players, startAt: s.startAt || 0, total: LIVE.QUESTIONS, questionMs: LIVE.QUESTION, readMs: LIVE.READ};
    if (s.phase === 'countdown') v.countdownTo = s.at - LIVE.READ;
    if (s.qi >= 0 && (s.phase === 'question' || s.phase === 'reveal')) {
      const item = s.qs[s.qi], q = qById.get(item.id);
      v.q = {index: s.qi, category: q.category, difficulty: q.difficulty, text: q.question, options: item.order.map(i => q.options[i]), at: s.at, end: s.end};
      const mine = s.answers[pid]; if (mine) v.q.mine = item.order.indexOf(mine.option);
      v.q.answeredCount = Object.keys(s.answers).length;
    }
    if (s.phase === 'reveal') {
      const h = s.history.at(-1), item = s.qs[s.qi], q = qById.get(item.id);
      v.reveal = {correct: item.order.indexOf(q.correct), counts: item.order.map(i => h.counts[i]), gain: h.gains[pid] || 0, explanation: q.explanation, source: q.source?.proofs?.[0]?.label || '', before: h.before.indexOf(pid) + 1, next: s.next};
    }
    if (s.phase === 'final') {
      const me = s.players[pid];
      v.final = {
        stats: me ? {correct: me.correct, score: me.score, avgMs: me.answered ? Math.round(me.ms / me.answered) : 0, bestMs: me.best ?? null} : null,
        review: s.history.map((h, i) => { const q = qById.get(h.id); return {i, text: q.question, options: q.options, correct: q.correct, mine: h.answers[pid] ?? -1, explanation: q.explanation, source: q.source?.proofs?.[0]?.label || ''}; }),
      };
    }
    return v;
  }

  broadcast() {
    if (!this.s) return;
    for (const ws of this.ctx.getWebSockets()) { const pid = (ws.deserializeAttachment() || {}).pid; if (pid) this.send(ws, this.view(pid)); }
  }
}
