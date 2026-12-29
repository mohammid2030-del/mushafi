// «تحدّي اليوم» v2: the same ten questions for everyone each day, timed by the server (20 s each),
// scored like live matches (500 + speed up to 500 + streak bonus) and ranked among all of today's players.
import bank from './bank.json' with {type:'json'};
import bankRetired from './bank-retired.json' with {type:'json'}; // earlier bank: looked up by id only (stored days, rooms, reviews), never picked

export const DAILY = {QUESTIONS: 10, MS: 30000, READ: 3000, GRACE: 2500};
const DIFF = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
const byId = new Map([...bankRetired, ...bank].map(q => [q.id, q]));
/** Picks a day's ten questions: never-used questions first (oldest-used once the bank runs out), the usual difficulty mix,
 *  at most two from one category. `history` maps question id -> the day it was last used (other days only). Deterministic per day. */
export function pickDaily(day, history = new Map()) {
  const r = seeded('mushafi-daily-v3:' + day), used = new Set(), perCat = {};
  const rank = q => history.has(q.id) ? history.get(q.id) : '';            // '' (never used) sorts first, then the oldest day
  const shuffled = bank.map(q => [r(), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return DIFF.map(d => {
    const fresh = q => !used.has(q.id) && !history.has(q.id), spread = q => (perCat[q.category] || 0) < 2;
    const near = [d, d === 2 ? 1 : 2, d === 2 ? 3 : (d === 1 ? 3 : 1)];   // prefer the slot's difficulty, then the nearest one
    let pick = null;
    for (const dd of near) { pick = shuffled.find(q => q.difficulty === dd && fresh(q) && spread(q)); if (pick) break; }
    pick ||= shuffled.find(fresh);                                          // near the end of the bank: unused beats category spread
    pick ||= shuffled.filter(q => !used.has(q.id)).sort((a, b) => rank(a).localeCompare(rank(b)) || spread(b) - spread(a) || (b.difficulty === d) - (a.difficulty === d))[0];
    used.add(pick.id); perCat[pick.category] = (perCat[pick.category] || 0) + 1;
    const order = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return {id: pick.id, order};
  });
}
const hydrate = items => items.map(({id, order}) => ({q: byId.get(id), order}));
/** The stored set for `day`, created on first request. Concurrent first requests agree because INSERT OR IGNORE keeps the first row. */
export async function dailySet(DB, day) {
  let row = await DB.prepare('SELECT items FROM live_daily_sets WHERE day=?').bind(day).first();
  if (!row) {
    const history = new Map();
    for (const x of ((await DB.prepare('SELECT day, items FROM live_daily_sets WHERE day<>? ORDER BY day').bind(day).all()).results || []))
      for (const it of JSON.parse(x.items)) history.set(it.id, x.day);
    await DB.prepare('INSERT OR IGNORE INTO live_daily_sets(day, items, created_at) VALUES(?, ?, ?)').bind(day, JSON.stringify(pickDaily(day, history)), Date.now()).run();
    row = await DB.prepare('SELECT items FROM live_daily_sets WHERE day=?').bind(day).first();
  }
  const set = hydrate(JSON.parse(row.items));
  if (set.length !== DAILY.QUESTIONS || set.some(x => !x.q)) throw Error('daily set refers to a removed question');
  return set;
}
export const dailyPoints = (ok, ms, streak) => ok ? 100 + Math.round(100 * Math.max(0, DAILY.MS - ms) / DAILY.MS) + 20 * Math.max(0, Math.min(streak, 4) - 1) : 0;
export const starsFor = ms => ms < 8000 ? 3 : ms < 18000 ? 2 : 1;

const question = (set, idx) => { const {q, order} = set[idx]; return {index: idx, total: DAILY.QUESTIONS, category: q.category, text: q.question, options: order.map(i => q.options[i]), ms: DAILY.MS}; };

async function rank(DB, day, run) {
  const r = await DB.prepare('SELECT SUM(CASE WHEN score>?1 OR (score=?1 AND ms<?2) THEN 1 ELSE 0 END) AS ahead, COUNT(*) AS total FROM live_daily_runs WHERE day=?3').bind(run.score, run.ms, day).first();
  return {rank: (r.ahead || 0) + 1, total: r.total || 1};
}
async function board(DB, day, run) {
  const top = (await DB.prepare('SELECT pid, name, avatar, cc, score FROM live_daily_runs WHERE day=? ORDER BY score DESC, ms ASC LIMIT 50').bind(day).all()).results || [];
  const me = await rank(DB, day, run);
  const around = (await DB.prepare('SELECT pid, name, avatar, cc, score, ms FROM live_daily_runs WHERE day=?1 AND pid<>?2 AND (score>?3 OR (score=?3 AND ms<?4)) ORDER BY score ASC, ms DESC LIMIT 1').bind(day, run.pid, run.score, run.ms).first());
  const below = (await DB.prepare('SELECT pid, name, avatar, cc, score, ms FROM live_daily_runs WHERE day=?1 AND pid<>?2 AND (score<?3 OR (score=?3 AND ms>=?4)) ORDER BY score DESC, ms ASC LIMIT 1').bind(day, run.pid, run.score, run.ms).first());
  const strip = x => x && {name: x.name, avatar: x.avatar, cc: x.cc || '', score: x.score, me: x.pid === run.pid};
  return {...me, top: top.slice(0, 50).map((x, i) => ({rank: i + 1, ...strip(x)})), above: strip(around), below: strip(below)};
}
function summary(run, set) {
  const answers = JSON.parse(run.answers);
  return {score: run.score, correct: run.correct, stars: run.stars, avgMs: answers.length ? Math.round(run.ms / answers.length) : 0, streak: run.streak,
    review: set.map(({q}, i) => ({id: q.id, text: q.question, options: q.options, correct: q.correct, mine: answers[i]?.o ?? -1, ms: answers[i]?.ms ?? null, explanation: q.explanation, source: q.source?.proofs?.[0]?.label || ''}))};
}

/** Routes under /v2/daily/*. `pid`, `cleanName`, `AVATARS` and `json` come from the live module. */
export async function handleDaily(path, b, env, {pid, cleanName, AVATARS, json, utcDay, cc = ''}) {
  const now = Date.now(), DB = env.DB;
  if (!pid || typeof b?.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.day) || ![utcDay(now - 864e5), utcDay(now), utcDay(now + 864e5)].includes(b.day)) return json({error: 'طلب غير صالح'}, 400);
  const day = b.day, set = await dailySet(DB, day);
  let run = await DB.prepare('SELECT * FROM live_daily_runs WHERE day=? AND pid=?').bind(day, pid).first();
  if (path === '/v2/daily/board') { if (!run) return json({error: 'العب تحدّي اليوم أولًا'}, 404); return json(await board(DB, day, run)); }
  if (path === '/v2/daily/start') {
    if (b.peek) { // the intro screen: how many played today, without starting the clock
      const players = (await DB.prepare('SELECT COUNT(*) AS n FROM live_daily_runs WHERE day=?').bind(day).first()).n;
      const avatars = ((await DB.prepare("SELECT avatar FROM live_daily_runs WHERE day=? AND avatar<>'guest' ORDER BY score DESC, ms ASC LIMIT 3").bind(day).all()).results || []).map(r => r.avatar);
      return json({players, started: !!run, done: !!run?.finished, avatars});
    }
    if (!run) {
      const card = await DB.prepare('SELECT name, avatar, cc FROM live_players WHERE pid=?').bind(pid).first().catch(() => null);
      const name = card?.name || cleanName(b.name) || 'لاعب', avatar = card?.avatar || (AVATARS.includes(b.avatar) ? b.avatar : 'guest');
      await DB.prepare('INSERT OR IGNORE INTO live_daily_runs(day, pid, name, avatar, cc, created_at) VALUES(?, ?, ?, ?, ?, ?)').bind(day, pid, name, avatar, card?.cc || cc, now).run();
      run = await DB.prepare('SELECT * FROM live_daily_runs WHERE day=? AND pid=?').bind(day, pid).first();
    }
    const players = (await DB.prepare('SELECT COUNT(*) AS n FROM live_daily_runs WHERE day=?').bind(day).first()).n;
    if (run.finished) return json({done: true, players, final: {...summary(run, set), ...await board(DB, day, run)}});
    // a question already on screen keeps its clock (closing the app does not reset the timer)
    if (run.q_at && run.idx === run.answered) return json({players, q: {...question(set, run.idx), read: Math.max(0, run.q_at - now), left: Math.min(DAILY.MS, Math.max(0, run.q_at + DAILY.MS - now))}, score: run.score, streak: run.streak});
    // the clock starts after a short reading time, when the choices appear
    await DB.prepare('UPDATE live_daily_runs SET q_at=? WHERE day=? AND pid=?').bind(now + DAILY.READ, day, pid).run();
    return json({players, q: {...question(set, run.idx), read: DAILY.READ, left: DAILY.MS}, score: run.score, streak: run.streak});
  }
  if (path === '/v2/daily/answer') {
    if (!run || run.finished) return json({error: 'انتهى تحدّي اليوم'}, 409);
    if (b.index !== run.idx || !run.q_at || run.answered > run.idx) return json({error: 'السؤال غير متاح'}, 409);
    if (now < run.q_at - 300) return json({error: 'انتظر ظهور الخيارات'}, 425);
    const {q, order} = set[run.idx], picked = Number.isInteger(b.option) && b.option >= 0 && b.option <= 3 ? order[b.option] : -1;
    const ms = Math.min(DAILY.MS, Math.max(0, now - run.q_at)), late = now - run.q_at > DAILY.MS + DAILY.GRACE, ok = !late && picked === q.correct;
    const streak = ok ? run.streak + 1 : 0, gain = dailyPoints(ok, ms, streak), bonus = ok ? 20 * Math.max(0, Math.min(streak, 4) - 1) : 0, stars = ok ? starsFor(ms) : 0;
    const answers = JSON.parse(run.answers); answers[run.idx] = {o: late ? -1 : picked, ms};
    const finished = run.idx + 1 >= DAILY.QUESTIONS ? 1 : 0;
    const res = await DB.prepare('UPDATE live_daily_runs SET answered=answered+1, idx=?, q_at=0, score=score+?, correct=correct+?, ms=ms+?, stars=stars+?, streak=?, answers=?, finished=? WHERE day=? AND pid=? AND answered=? AND finished=0')
      .bind(run.idx + 1, gain, ok ? 1 : 0, ms, stars, streak, JSON.stringify(answers), finished, day, pid, run.answered).run();
    if (!res.meta?.changes && res.meta?.changes !== undefined) return json({error: 'تم تسجيل الإجابة'}, 409);
    if (picked >= 0 && !late) await DB.prepare('INSERT INTO live_daily_counts(day, qi, opt, n) VALUES(?, ?, ?, 1) ON CONFLICT(day, qi, opt) DO UPDATE SET n=n+1').bind(day, run.idx, picked).run();
    const counts = [0, 0, 0, 0]; for (const r of ((await DB.prepare('SELECT opt, n FROM live_daily_counts WHERE day=? AND qi=?').bind(day, run.idx).all()).results || [])) counts[r.opt] = r.n;
    run = await DB.prepare('SELECT * FROM live_daily_runs WHERE day=? AND pid=?').bind(day, pid).first();
    const before = await rank(DB, day, {...run, score: run.score - gain, ms: run.ms - ms}), now2 = await rank(DB, day, run);
    const reveal = {index: run.idx - 1, correct: order.indexOf(q.correct), mine: picked >= 0 && !late ? order.indexOf(picked) : -1, counts: order.map(i => counts[i]), gain, base: ok ? 100 : 0, speed: ok ? gain - 100 - bonus : 0, bonus, streak, stars, ms, late,
      explanation: q.explanation, source: q.source?.proofs?.[0]?.label || '', score: run.score, rank: now2.rank, before: before.rank, total: now2.total, nextBonus: 20 * Math.max(0, Math.min(streak + 1, 4) - 1)};
    if (finished) return json({reveal, final: {...summary(run, set), ...await board(DB, day, run)}});
    return json({reveal});
  }
  return json({error: 'مسار غير موجود'}, 404);
}
