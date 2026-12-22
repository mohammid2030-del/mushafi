// «وضع المجلس»: team play for family and friends gatherings. One Durable Object per majlis.
// The host sets up named teams; players join from the app or from a plain browser page (/m/CODE),
// and a phone can carry extra "pass-the-phone" players who have no phone of their own.
import bank from './bank.json' with {type:'json'};
import bankRetired from './bank-retired.json' with {type:'json'}; // earlier bank: looked up by id only (stored days, rooms, reviews), never picked
import {cleanName, newCode, validCode, countryOf, AVATARS, playerId, json} from './live.js';
import {majlisPage, MAJLIS_PAGE_JS} from './majlis-web.js';

export const MJ = {COUNTDOWN: 3000, READ: 3000, QUESTION: 20000, EXTRA: 10000, REVEAL: 7000, WHEEL: 5500, BUZZ: 15000, STEAL: 8000, BUZZ_ANSWER: 10000, MAX_PLAYERS: 24, MAX_LOCALS: 4, ROUND: 3, IDLE: 45 * 60000, KEEP_FINAL: 15 * 60000};
export const MJ_COUNTS = [5, 10, 15, 20];
export const MJ_CATEGORIES = ['quran', 'prophets', 'sira', 'sahaba', 'history', 'hadith', 'fiqh', 'general', 'scholars'];
const BLOCKED_TEXT = ['كلب', 'حمار', 'خنزير', 'شرموط', 'قحب', 'منيوك', 'نيك', 'لوطي', 'عاهر', 'fuck', 'shit', 'bitch', 'sex', 'porn', 'dick', 'pussy', 'nigg'];

const rand = n => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const byId = new Map([...bankRetired, ...bank].map(q => [q.id, q]));

/** Free text for the optional prize line: no control/bidi characters, at most 60 characters, no rude words. */
export function cleanPrize(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw !== 'string') return null;
  const t = raw.normalize('NFC').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩<>]/g, '').replace(/\s+/g, ' ').trim();
  if ([...t].length > 60) return null;
  const flat = t.toLowerCase().replace(/[\s._-]/g, '').replace(/[ًٌٍَُِّْـ]/g, '');
  return BLOCKED_TEXT.some(w => flat.includes(w)) ? null : t;
}

/** Validates the host's setup; returns a clean copy or an Arabic error. */
export function cleanSetup(raw) {
  if (!raw || typeof raw !== 'object') return {error: 'إعدادات غير صالحة'};
  if (!Array.isArray(raw.teams) || raw.teams.length < 2 || raw.teams.length > 4) return {error: 'المجلس يحتاج من فريقين إلى أربعة فرق'};
  const teams = raw.teams.map(cleanName);
  if (teams.some(t => !t)) return {error: 'اكتب اسمًا مناسبًا لكل فريق (من 2 إلى 16 حرفًا)'};
  if (new Set(teams.map(t => t.toLowerCase())).size !== teams.length) return {error: 'أسماء الفرق لازم تكون مختلفة'};
  if (!MJ_COUNTS.includes(raw.count)) return {error: 'عدد الأسئلة غير صالح'};
  const prize = cleanPrize(raw.prize); if (prize === null) return {error: 'نص الجائزة غير مناسب'};
  const o = raw.opts || {};
  return {teams, count: raw.count, prize, tv: !!raw.tv, opts: {wheel: o.wheel !== false, buzz: o.buzz !== false, aids: o.aids !== false, double: o.double !== false, age: o.age !== false}};
}

const difficultyAt = (i, n) => i < Math.round(n * 0.3) ? 1 : i < Math.round(n * 0.7) ? 2 : 3;
/** A fresh question: the round's category when the wheel chose one, the ramped difficulty when possible. */
export function pickOne(used, cat, difficulty) {
  const fresh = bank.filter(q => !used.includes(q.id) && (!cat || q.category === cat));
  const pool = fresh.filter(q => q.difficulty === difficulty);
  const from = pool.length ? pool : fresh.length ? fresh : bank.filter(q => !used.includes(q.id));
  return from[rand(from.length)];
}
export function mjPoints(correct, ms, windowMs, double) {
  if (!correct) return 0;
  return (100 + Math.round(100 * Math.max(0, windowMs - ms) / windowMs)) * (double ? 2 : 1);
}

/** Worker routes: /v2/majlis (WebSocket) and the browser page /m/CODE. */
export async function handleMajlis(request, env, url) {
  const path = url.pathname;
  if (path === '/m/app.js') return new Response(MAJLIS_PAGE_JS, {headers: {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300'}});
  const page = path.match(/^\/m\/([A-Za-z2-9]{6})\/?$/);
  if (page) {
    const code = page[1].toUpperCase();
    if (!validCode(code)) return new Response('رمز غير صالح', {status: 404});
    return new Response(majlisPage(code), {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' wss://" + url.host + "; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
  }
  if (path.startsWith('/m/')) return new Response('غير موجود', {status: 404});
  if (request.headers.get('Upgrade') !== 'websocket') return json({error: 'يتطلب اتصالًا مباشرًا'}, 426);
  let code = url.searchParams.get('code');
  if (url.searchParams.get('mode') === 'create') {
    for (let i = 0; ; i++) {
      if (i === 6) return json({error: 'تعذر إنشاء المجلس، أعد المحاولة'}, 503);
      code = newCode();
      const r = await env.MAJLIS.get(env.MAJLIS.idFromName(code)).fetch('https://majlis/init', {method: 'POST', body: JSON.stringify({code})});
      if (r.ok) break;
    }
  } else if (url.searchParams.get('mode') !== 'join' || !validCode(code)) return json({error: 'طلب غير صالح'}, 400);
  const u = new URL('https://majlis/ws'); u.searchParams.set('code', code); u.searchParams.set('cc', countryOf(request.cf?.country));
  return env.MAJLIS.get(env.MAJLIS.idFromName(code)).fetch(new Request(u, request));
}

export class MajlisRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.s = null; }
  async load() { if (!this.s) this.s = (await this.ctx.storage.get('majlis')) || null; return this.s; }
  async save() { await this.ctx.storage.put('majlis', this.s); }
  now() { return Date.now(); }

  async fetch(request) {
    const url = new URL(request.url), s = await this.load();
    if (url.pathname === '/init') {
      if (s) return json({error: 'exists'}, 409);
      const b = await request.json();
      this.s = {code: b.code, created: this.now(), active: this.now(), phase: 'setup', host: null, tv: false, teams: [], teamScore: [], count: 10, prize: '', opts: {}, players: {}, order: [], used: [], qi: -1, cur: null, answers: {}, aids: [], cuts: {}, extra: {}, history: [], next: 0, at: 0, end: 0, qend: 0};
      await this.save(); await this.ctx.storage.setAlarm(this.now() + 5 * 60000);
      return json({ok: true});
    }
    if (url.pathname !== '/ws') return json({error: 'not found'}, 404);
    if (!s) return json({error: 'المجلس غير موجود. تأكد من الرمز'}, 404);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({pid: null, cc: countryOf(url.searchParams.get('cc'))});
    return new Response(null, {status: 101, webSocket: pair[0]});
  }

  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  fail(ws, code, text) { this.send(ws, {t: 'error', code, text}); try { ws.close(4000, code); } catch {} }
  sockets(pid) { return this.ctx.getWebSockets().filter(ws => (ws.deserializeAttachment() || {}).pid === pid); }
  online() { return new Set(this.ctx.getWebSockets().map(w => (w.deserializeAttachment() || {}).pid).filter(Boolean)); }
  /** Everyone who plays for a team (presenter excluded), still in the majlis. */
  playing() { const s = this.s; return s.order.filter(id => !s.players[id].left && s.players[id].team >= 0); }
  members(team) { return this.playing().filter(id => this.s.players[id].team === team); }
  /** The socket owner who may act for `as` (a pass-the-phone player on the same phone). */
  actor(pid, as) {
    const s = this.s; if (as == null || as === pid) return s.players[pid] ? pid : null;
    const p = s.players[as]; return typeof as === 'string' && p && p.owner === pid && !p.left ? as : null;
  }

  async webSocketMessage(ws, raw) {
    const s = await this.load(); if (!s) return this.fail(ws, 'gone', 'انتهى المجلس');
    let m; try { if (typeof raw !== 'string' || raw.length > 2000) throw 0; m = JSON.parse(raw); } catch { return; }
    const now = this.now(), att = ws.deserializeAttachment() || {};
    if (m.t === 'ping') return this.send(ws, {t: 'pong', now, c: m.c});
    if (m.t === 'peek') return this.send(ws, s.phase === 'setup' ? {t: 'error', code: 'notready', text: 'المجلس لم يجهز بعد'} : this.view(null));
    if (m.t === 'hello') return this.hello(ws, m, att, now);
    const pid = att.pid; if (!pid || !s.players[pid]) return;
    const me = s.players[pid], isHost = pid === s.host;
    s.active = now;
    if (m.t === 'team') {
      const who = this.actor(pid, m.as); if (!who || s.phase === 'final' || (who === s.host && s.tv) || (s.phase !== 'lobby' && s.players[who].team !== null)) return;
      if (!Number.isInteger(m.team) || m.team < 0 || m.team >= s.teams.length) return;
      s.players[who].team = m.team;
    } else if (m.t === 'kid') {
      const who = this.actor(pid, m.as); if (!who) return; s.players[who].kid = !!m.on;
    } else if (m.t === 'addlocal') {
      if (s.phase === 'final') return;
      const name = cleanName(m.name); if (!name) return this.send(ws, {t: 'notice', text: 'اكتب اسمًا مناسبًا من 2 إلى 16 حرفًا'});
      if (!Number.isInteger(m.team) || m.team < 0 || m.team >= s.teams.length) return;
      const mine = s.order.filter(id => s.players[id].owner === pid && !s.players[id].left);
      if (mine.length >= MJ.MAX_LOCALS) return this.send(ws, {t: 'notice', text: 'أقصى عدد على الجوال الواحد 4 لاعبين'});
      if (this.count() >= MJ.MAX_PLAYERS) return this.send(ws, {t: 'notice', text: 'المجلس ممتلئ'});
      const id = pid + ':' + ((me.locals = (me.locals || 0) + 1));
      s.players[id] = this.newPlayer({name, avatar: AVATARS.includes(m.avatar) ? m.avatar : 'guest', cc: '', team: m.team, kid: !!m.kid, owner: pid}, now);
      s.order.push(id);
    } else if (m.t === 'dellocal') {
      const who = this.actor(pid, m.id); if (!who || who === pid) return; this.drop(who);
    } else if (m.t === 'kick') {
      const target = s.players[m.id]; if (!isHost || m.id === pid || !target) return;
      if (!target.owner) { for (const w of this.sockets(m.id)) this.fail(w, 'kicked', 'أخرجك المضيف من المجلس'); for (const id of s.order.filter(id => s.players[id]?.owner === m.id)) this.drop(id); }
      this.drop(m.id);
    } else if (m.t === 'start') {
      if (!isHost || s.phase !== 'lobby') return;
      const ready = s.teams.filter((_, i) => this.members(i).length).length;
      if (ready < 2) return this.send(ws, {t: 'notice', text: 'يحتاج كل فريقين على الأقل لاعبًا واحدًا'});
      s.phase = 'countdown'; s.next = now + MJ.COUNTDOWN;
    } else if (m.t === 'end') {
      if (!isHost || s.phase === 'lobby' || s.phase === 'final') return; this.finish(now);
    } else if (m.t === 'answer') {
      const who = this.actor(pid, m.as); if (!who || s.phase !== 'question' || m.qi !== s.qi || s.answers[who] || now < s.at) return;
      const p = s.players[who]; if (p.team < 0 || !Number.isInteger(m.option) || m.option < 0 || m.option > 3) return;
      if (now > this.deadline(p.team) + 300) return;
      const option = s.cur.order[m.option]; if ((this.cutFor(who) || []).includes(option)) return;
      s.answers[who] = {option, ms: Math.max(0, now - s.at)};
      const on = this.online(), waiting = this.playing().filter(id => !s.answers[id] && on.has(s.players[id].owner || id));
      if (!waiting.length) s.end = Math.min(s.end, now + 600);
    } else if (m.t === 'aid') {
      const who = this.actor(pid, m.as); if (!who || !s.opts.aids || s.phase !== 'question' || now >= s.qend) return;
      const team = s.players[who].team, used = s.aids[team]; if (team < 0 || !used || !['cut', 'time'].includes(m.kind) || used[m.kind]) return;
      used[m.kind] = s.players[who].name;
      if (m.kind === 'cut') { const q = byId.get(s.cur.id); s.cuts[team] = shuffle([0, 1, 2, 3].filter(i => i !== q.correct)).slice(0, 2); }
      else { s.extra[team] = 1; s.end = Math.max(s.end, s.qend + MJ.EXTRA); }
    } else if (m.t === 'buzz') {
      const who = this.actor(pid, m.as); if (!who || s.phase !== 'buzz' || now < s.at) return;
      const team = s.players[who].team; if (team < 0 || s.locked.includes(team)) return;
      s.phase = 'buzzans'; s.bz = {who, team, until: now + MJ.BUZZ_ANSWER};
    } else if (m.t === 'banswer') {
      if (s.phase !== 'buzzans' || this.actor(pid, m.as) !== s.bz.who || !Number.isInteger(m.option) || m.option < 0 || m.option > 3) return;
      this.buzzResult(now, s.cur.order[m.option]);
    } else if (m.t === 'leave') { if (pid !== s.host) this.drop(pid); try { ws.close(1000, 'left'); } catch {} }
    else return;
    await this.save(); await this.armAlarm(); this.broadcast();
  }

  newPlayer(p, now) { return {name: p.name, avatar: p.avatar, cc: p.cc || '', team: p.team ?? null, kid: !!p.kid, web: !!p.web, owner: p.owner || null, score: 0, correct: 0, answered: 0, left: false, joined: now}; }
  count() { return this.s.order.filter(id => !this.s.players[id].left && this.s.players[id].team !== -1).length; }
  drop(id) {
    const s = this.s; if (!s.players[id]) return;
    if (s.phase === 'lobby' || s.phase === 'setup') { delete s.players[id]; s.order = s.order.filter(x => x !== id); } else s.players[id].left = true;
  }

  async hello(ws, m, att, now) {
    const s = this.s, pid = await playerId(m.key);
    if (!pid) return this.fail(ws, 'bad', 'تعذر التعرف على الجهاز');
    if (s.phase === 'setup' && !m.setup) return this.fail(ws, 'notready', 'المجلس لم يجهز بعد، انتظر المضيف');
    if (s.phase === 'final' && !s.players[pid]) return this.fail(ws, 'ended', 'انتهى هذا المجلس');
    let name, avatar, cc = att.cc || '';
    if (m.web) { name = cleanName(m.name); avatar = 'guest'; }
    else {
      name = cleanName(m.name); avatar = AVATARS.includes(m.avatar) ? m.avatar : 'guest';
      const card = this.env.DB ? await this.env.DB.prepare('SELECT name, avatar, cc FROM live_players WHERE pid=?').bind(pid).first().catch(() => null) : null;
      if (card) { name = card.name; avatar = AVATARS.includes(m.avatar) ? m.avatar : card.avatar; cc = card.cc || cc; }
    }
    if (!name) return this.fail(ws, 'name', 'اكتب اسمًا مناسبًا من 2 إلى 16 حرفًا');
    if (s.phase === 'setup') {
      const c = cleanSetup(m.setup); if (c.error) return this.fail(ws, 'setup', c.error);
      Object.assign(s, {teams: c.teams, teamScore: c.teams.map(() => 0), aids: c.teams.map(() => ({cut: '', time: ''})), count: c.count, prize: c.prize, tv: c.tv, opts: c.opts, phase: 'lobby', host: pid});
      s.players[pid] = this.newPlayer({name, avatar, cc, team: c.tv ? -1 : null}, now); s.order.push(pid);
    } else {
      const p = s.players[pid];
      if (!p) {
        if (this.count() >= MJ.MAX_PLAYERS) return this.fail(ws, 'full', 'المجلس ممتلئ');
        const team = Number.isInteger(m.team) && m.team >= 0 && m.team < s.teams.length ? m.team : null;
        if (s.phase !== 'lobby' && team === null) return this.fail(ws, 'team', 'اختر فريقك');
        s.players[pid] = this.newPlayer({name, avatar, cc, team, kid: m.kid, web: m.web}, now); s.order.push(pid);
      } else {
        if (p.left && s.phase === 'final') return this.fail(ws, 'ended', 'انتهى هذا المجلس');
        p.left = false; if (!p.owner) { p.avatar = avatar; }
        if (s.phase === 'lobby' && Number.isInteger(m.team) && m.team >= 0 && m.team < s.teams.length && !(pid === s.host && s.tv)) p.team = m.team;
      }
    }
    for (const old of this.sockets(pid)) if (old !== ws) try { old.close(4001, 'replaced'); } catch {}
    ws.serializeAttachment({pid});
    s.active = now; await this.save(); await this.armAlarm(); this.broadcast();
  }

  async webSocketClose(ws) {
    const s = await this.load(); const pid = (ws.deserializeAttachment() || {}).pid;
    if (!s || !pid || !s.players[pid] || this.sockets(pid).some(w => w !== ws)) return;
    this.broadcast();
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }

  deadline(team) { return this.s.qend + (this.s.extra[team] ? MJ.EXTRA : 0); }
  /** Wrong options hidden for this player: the team's «احذف إجابتين» and, for little ones, two easy removals. */
  cutFor(id) {
    const s = this.s, p = s.players[id]; if (!p || !s.cur) return null;
    const out = new Set(s.cuts[p.team] || []); if (s.opts.age && p.kid) for (const o of s.cur.kidcut) out.add(o);
    return out.size ? [...out] : null;
  }

  nextQuestion(now) {
    const s = this.s; s.qi++;
    if (s.qi >= s.count || !this.playing().length) return this.finish(now);
    if (s.opts.wheel && s.qi % MJ.ROUND === 0) {
      const cats = shuffle(MJ_CATEGORIES).slice(0, 6);
      s.wheel = {cats, pick: rand(cats.length), end: now + MJ.WHEEL}; s.phase = 'wheel'; s.next = s.wheel.end; return;
    }
    this.startQuestion(now);
  }
  startQuestion(now) {
    const s = this.s, cat = s.opts.wheel && s.wheel ? s.wheel.cats[s.wheel.pick] : null, q = pickOne(s.used, cat, difficultyAt(s.qi, s.count));
    s.used.push(q.id);
    const buzz = s.opts.buzz && s.count >= 5 && s.qi === Math.floor(s.count / 2), double = s.opts.double && s.qi === s.count - 1;
    s.cur = {id: q.id, order: shuffle([0, 1, 2, 3]), buzz, double, kidcut: shuffle([0, 1, 2, 3].filter(i => i !== q.correct)).slice(0, 2)};
    s.answers = {}; s.cuts = {}; s.extra = {}; s.bz = null; s.locked = []; s.bres = null;
    s.at = now + MJ.READ; s.qend = s.end = s.at + (buzz ? MJ.BUZZ : MJ.QUESTION); s.phase = buzz ? 'buzz' : 'question';
  }

  reveal(now) {
    const s = this.s, q = byId.get(s.cur.id), counts = [0, 0, 0, 0], gains = {}, teamGains = s.teams.map(() => 0);
    for (const id of this.playing()) {
      const p = s.players[id], a = s.answers[id], ok = !!a && a.option === q.correct;
      if (a) { counts[a.option]++; p.answered++; }
      const g = mjPoints(ok, a ? a.ms : 0, MJ.QUESTION + (s.extra[p.team] ? MJ.EXTRA : 0), s.cur.double);
      if (ok) p.correct++; p.score += g; gains[id] = g; teamGains[p.team] += g;
    }
    // a team earns the average of its members, so a big family team is not favoured over a small one
    s.teams.forEach((_, t) => { const n = this.members(t).length; teamGains[t] = n ? Math.round(teamGains[t] / n) : 0; s.teamScore[t] += teamGains[t]; });
    s.history.push({id: q.id, counts, gains, teamGains, answers: Object.fromEntries(Object.entries(s.answers).map(([k, v]) => [k, v.option]))});
    s.phase = 'reveal'; s.next = now + MJ.REVEAL;
  }
  buzzResult(now, option) {
    const s = this.s, q = byId.get(s.cur.id), {who, team} = s.bz, ok = option === q.correct;
    if (ok) {
      const bonus = 200 * (s.cur.double ? 2 : 1), p = s.players[who], teamGains = s.teams.map((_, t) => t === team ? bonus : 0);
      p.score += bonus; p.correct++; s.teamScore[team] += bonus;
      s.bres = {who, team, ok: true, option};
      s.history.push({id: q.id, buzz: {who, team, ok: true}, gains: {[who]: bonus}, teamGains, answers: {[who]: option}});
      s.phase = 'reveal'; s.next = now + MJ.REVEAL; return;
    }
    s.locked.push(team); s.bres = {who, team, ok: false, option};
    const left = s.teams.map((_, t) => t).filter(t => !s.locked.includes(t) && this.members(t).length);
    if (left.length) { s.phase = 'buzz'; s.bz = null; s.at = now + 1500; s.qend = s.end = s.at + MJ.STEAL; return; }
    s.history.push({id: q.id, buzz: {who, team, ok: false}, gains: {}, teamGains: s.teams.map(() => 0), answers: {}});
    s.phase = 'reveal'; s.next = now + MJ.REVEAL;
  }
  finish(now) { const s = this.s; s.phase = 'final'; s.finished = now; s.cur = null; }

  async armAlarm() {
    const s = this.s; let t;
    if (s.phase === 'setup') t = s.created + 5 * 60000;
    else if (s.phase === 'lobby') t = s.active + MJ.IDLE;
    else if (s.phase === 'question' || s.phase === 'buzz') t = s.end;
    else if (s.phase === 'buzzans') t = s.bz.until;
    else if (s.phase === 'final') t = s.finished + MJ.KEEP_FINAL;
    else t = s.next;
    await this.ctx.storage.setAlarm(t);
  }

  async alarm() {
    const s = await this.load(); if (!s) return; const now = this.now();
    const close = async (code, text) => { for (const ws of this.ctx.getWebSockets()) code ? this.fail(ws, code, text) : (() => { try { ws.close(1000, 'done'); } catch {} })(); await this.ctx.storage.deleteAll(); this.s = null; };
    if (s.phase === 'setup') { if (now >= s.created + 5 * 60000 - 50) return close('idle', 'انتهت مهلة المجلس'); }
    else if (s.phase === 'lobby') { if (now >= s.active + MJ.IDLE - 50) return close('idle', 'انتهت مهلة المجلس'); }
    else if (s.phase === 'countdown' && now >= s.next - 50) this.nextQuestion(now);
    else if (s.phase === 'wheel' && now >= s.next - 50) this.startQuestion(now);
    else if (s.phase === 'question' && now >= s.end - 50) this.reveal(now);
    else if (s.phase === 'buzz' && now >= s.end - 50) { const q = byId.get(s.cur.id); s.history.push({id: q.id, buzz: {none: true}, gains: {}, teamGains: s.teams.map(() => 0), answers: {}}); s.phase = 'reveal'; s.next = now + MJ.REVEAL; }
    else if (s.phase === 'buzzans' && now >= s.bz.until - 50) this.buzzResult(now, -1);
    else if (s.phase === 'reveal' && now >= s.next - 50) this.nextQuestion(now);
    else if (s.phase === 'final' && now >= s.finished + MJ.KEEP_FINAL - 50) return close();
    await this.save(); await this.armAlarm(); this.broadcast();
  }

  teamRanking() { const s = this.s; return s.teams.map((name, i) => ({i, name, score: s.teamScore[i]})).sort((a, b) => b.score - a.score || a.i - b.i); }

  view(pid) {
    const s = this.s, now = this.now(), on = this.online(), mine = pid ? [pid, ...s.order.filter(id => s.players[id].owner === pid && !s.players[id].left)] : [];
    const players = s.order.filter(id => !s.players[id].left).map(id => { const p = s.players[id]; return {id, name: p.name, avatar: p.avatar, cc: p.cc, team: p.team, kid: p.kid, web: p.web, local: !!p.owner, mine: mine.includes(id), online: on.has(p.owner || id), score: p.score, answered: s.phase === 'question' ? !!s.answers[id] : undefined}; });
    const v = {t: 'state', now, code: s.code, phase: s.phase, tv: s.tv, host: s.host, me: pid, mine, prize: s.prize, opts: s.opts, total: s.count, qi: s.qi,
      teams: s.teams.map((name, i) => ({name, score: s.teamScore[i], n: s.phase === 'setup' ? 0 : this.members(i).length, aids: s.aids[i]})), players, readMs: MJ.READ, questionMs: MJ.QUESTION, extraMs: MJ.EXTRA};
    if (s.phase === 'countdown') v.countdownTo = s.next;
    if (s.phase === 'wheel') v.wheel = s.wheel;
    if (s.cur && ['question', 'buzz', 'buzzans', 'reveal'].includes(s.phase)) {
      const q = byId.get(s.cur.id), disp = o => s.cur.order.indexOf(o);
      v.q = {index: s.qi, category: q.category, text: q.question, options: s.cur.order.map(i => q.options[i]), at: s.at, end: s.end, qend: s.qend, buzz: s.cur.buzz, double: s.cur.double, extra: Object.keys(s.extra).map(Number),
        cut: Object.fromEntries(mine.map(id => [id, (this.cutFor(id) || []).map(disp)])), mine: Object.fromEntries(mine.filter(id => s.answers[id]).map(id => [id, disp(s.answers[id].option)])),
        answeredCount: Object.keys(s.answers).length, teamAnswered: s.teams.map((_, t) => this.members(t).filter(id => s.answers[id]).length)};
      if (s.cur.buzz) { v.locked = s.locked; if (s.bz) v.bz = {...s.bz, name: s.players[s.bz.who].name, avatar: s.players[s.bz.who].avatar}; if (s.bres) v.bres = {...s.bres, option: s.bres.option >= 0 ? disp(s.bres.option) : -1, name: s.players[s.bres.who].name}; }
      if (s.phase === 'reveal') {
        const h = s.history.at(-1);
        v.reveal = {correct: disp(q.correct), counts: h.counts ? s.cur.order.map(i => h.counts[i]) : null, gains: Object.fromEntries(mine.map(id => [id, h.gains[id] || 0])), teamGains: h.teamGains, buzz: h.buzz || null, explanation: q.explanation, source: q.source?.proofs?.[0]?.label || '', next: s.next};
      }
    }
    if (s.phase === 'final') {
      const ranked = this.playing().map(id => ({id, ...s.players[id]})).sort((a, b) => b.score - a.score || a.joined - b.joined), mvp = ranked[0];
      v.final = {teams: this.teamRanking(), mvp: mvp ? {id: mvp.id, name: mvp.name, avatar: mvp.avatar, team: mvp.team, score: mvp.score, correct: mvp.correct} : null,
        stats: Object.fromEntries(mine.filter(id => s.players[id]).map(id => [id, {correct: s.players[id].correct, score: s.players[id].score, team: s.players[id].team}])), played: s.history.length};
    }
    return v;
  }

  broadcast() {
    if (!this.s) return;
    for (const ws of this.ctx.getWebSockets()) { const pid = (ws.deserializeAttachment() || {}).pid; if (pid) this.send(ws, this.view(pid)); }
  }
}
