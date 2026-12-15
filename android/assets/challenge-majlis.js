/* «وضع المجلس»: team play for family and friends gatherings.
   The host names the teams (required), everyone joins from the app or from a browser link / QR,
   one phone can carry extra players who have no phone ("pass the phone"), and the host's phone can be
   mirrored to the TV as the majlis screen. */
const MJ_COLORS = ['#e6c886', '#5fd3a6', '#7aa7ff', '#ff8fa3'], MJ_SHAPES = ['◆', '●', '▲', '■'];
const MJ_TEAM_HINTS = [['اسم الفريق الأول', 'First team name'], ['اسم الفريق الثاني', 'Second team name'], ['اسم الفريق الثالث', 'Third team name'], ['اسم الفريق الرابع', 'Fourth team name']];
let mj = null; // {ws, state, offset, rtt, timer, picked:{id:option}, ready:{id:true}, sig, error, backAt}
let mjDraft = null;
/* Majlis mode is not open yet: the card says «قريبًا» and nothing leads into it until MJ_SOON is false. */
const MJ_SOON = true;
function mjSoon() { try { liveBuzz('tap'); } catch {} showSmallNotice(ch('وضع المجلس قريبًا بإذن الله، نجهّزه لكم بأفضل صورة', 'Majlis mode is coming soon, we are polishing it for you')); }
LV_PAGES.majlis = () => { if (MJ_SOON) { mjSoon(); lvNavCur = 'home'; return challengeHome(); } mjSetup(); };
// while typing in the challenge, hide the bottom bar so it never sits on top of the fields above the keyboard
document.addEventListener('focusin', e => { if (e.target.matches?.('.challenge input[type=text],.challenge input:not([type]),.lv-sheet input')) document.documentElement.classList.add('ch-typing'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input')) document.documentElement.classList.remove('ch-typing'); }, 60));

const mjLink = code => 'https://' + LIVE_HOST + '/m/' + code;
const mjDot = t => '<i class="mj-dot" style="background:' + MJ_COLORS[t] + '"></i>';
const mjTeamName = (s, t) => s.teams[t] ? lv(s.teams[t].name) : '';

/* ---------- Home card ---------- */
function mjHomeCard(style) {
  if (MJ_SOON) return '<button type="button" class="mj-card mj-soon lv-in"' + style + ' aria-disabled="true" onclick="mjSoon()"><span class="mj-new">' + ch('قريبًا', 'Soon') + '</span><span class="mj-ic">👨‍👩‍👧‍👦</span><span class="lv-mode-text"><b>' + ch('وضع المجلس', 'Majlis mode') + '</b><small>' + ch('للجمعات العائلية والأصدقاء · قريبًا بإذن الله', 'For family & friends gatherings · coming soon') + '</small></span></button>';
  return '<button type="button" class="mj-card lv-in"' + style + ' onclick="lvTap(this,()=>lvGo(\'majlis\'))"><span class="mj-new">' + ch('جديد', 'New') + '</span><span class="mj-ic">👨‍👩‍👧‍👦</span><span class="lv-mode-text"><b>' + ch('وضع المجلس', 'Majlis mode') + '</b><small>' + ch('للجمعات العائلية والأصدقاء · فرق وحماس', 'For family & friends gatherings · teams') + '</small></span><span class="mj-tv">📺</span></button>';
}

/* ---------- Setup (team names are empty and required) ---------- */
function mjLoadDraft() {
  if (mjDraft) return mjDraft;
  let saved = {}; try { saved = JSON.parse(localStorage.chMajlisSetup || '{}') || {}; } catch {}
  const o = saved.opts || {};
  mjDraft = {teams: ['', ''], count: [5, 10, 15, 20].includes(saved.count) ? saved.count : 10, prize: '', opts: {wheel: o.wheel !== false, buzz: o.buzz !== false, aids: o.aids !== false, double: o.double !== false, age: o.age !== false}};
  return mjDraft;
}
function mjTeamsValid(d) { const t = d.teams.map(x => liveNameOk(x || '')); return t.every(Boolean) && new Set(t.map(x => x.toLowerCase())).size === t.length; }
function mjSetup() {
  liveEnsureProfile(() => {
    mjClose(); liveClose();
    const d = mjLoadDraft(), root = challengeFrame(ch('وضع المجلس', 'Majlis mode'), ch('جهّز التحدي لجمعتكم', 'Set up your gathering'), 'lvBack()');
    const tg = (k, icon, title, sub) => '<button type="button" class="mj-tg" onclick="mjToggle(\'' + k + '\')"><span class="mj-tg-ic">' + icon + '</span><span class="mj-t">' + title + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="mj-sw' + (d.opts[k] ? '' : ' off') + '" role="switch" aria-checked="' + d.opts[k] + '"></span></button>';
    root.innerHTML = '<div class="lv mj">' +
      '<div class="mj-sec">' + ch('أسماء الفرق', 'Team names') + ' <b class="mj-req-star">*</b></div><div class="mj-teams-in">' +
      d.teams.map((t, i) => '<label class="mj-tin" style="--c:' + MJ_COLORS[i] + '">' + mjDot(i) + '<input type="text" maxlength="16" autocomplete="off" data-team="' + i + '" placeholder="' + ch(...MJ_TEAM_HINTS[i]) + '" value="' + lv(t) + '" oninput="mjTeamInput(this)">' + (i >= 2 ? '<button type="button" class="mj-x" onclick="mjDelTeam(' + i + ')" aria-label="' + ch('حذف', 'Remove') + '">✕</button>' : '') + '</label>').join('') +
      (d.teams.length < 4 ? '<button type="button" class="mj-add" onclick="mjAddTeam()">＋ ' + ch('أضف فريق (حتى 4)', 'Add a team (up to 4)') + '</button>' : '') + '</div>' +
      '<p class="mj-req" id="mj-req"></p>' +
      '<div class="mj-sec">' + ch('عدد الأسئلة', 'Questions') + '</div><div class="mj-seg">' + [5, 10, 15, 20].map(n => '<button type="button" class="' + (d.count === n ? 'on' : '') + '" onclick="mjCount(' + n + ')"><bdi dir="ltr">' + n + '</bdi></button>').join('') + '</div>' +
      '<div class="mj-sec">' + ch('الإعدادات', 'Settings') + '</div><div class="mj-box">' +
      tg('wheel', '🎯', ch('عجلة المجالات', 'Category wheel'), ch('تختار مجال كل 3 أسئلة', 'Picks the category every 3 questions')) +
      tg('buzz', '⚡', ch('جولة السرعة', 'Buzzer round'), ch('أول من يضغط الجرس يجاوب', 'First to buzz answers')) +
      tg('aids', '✂️', ch('المساعدات', 'Lifelines'), ch('احذف إجابتين · وقت إضافي (مرة لكل فريق)', 'Remove two · extra time (once per team)')) +
      tg('double', '<bdi dir="ltr" class="mj-x2i">×2</bdi>', ch('السؤال الأخير مضاعف', 'Last question counts double'), '') +
      tg('age', '👶', ch('وضع الصغار', 'Little ones mode'), ch('الصغير يشوف خيارين بس', 'Kids see only two choices')) + '</div>' +
      '<label class="mj-prize">🎁<input type="text" maxlength="60" id="mj-prize" placeholder="' + ch('جائزة المجلس (اختياري)… مثلًا: الفائز يختار العشاء', 'Prize (optional)… e.g. winners pick dinner') + '" value="' + lv(d.prize) + '" oninput="mjDraft.prize=this.value"></label>' +
      '<button type="button" class="lv-gold mj-go" onclick="mjTvSheet()">📺 ' + ch('اعرض على التلفزيون', 'Show on the TV') + '</button>' +
      '<button type="button" class="lv-outline lv-wide mj-go" onclick="mjCreate(false)">' + ch('العب بدون تلفزيون', 'Play without a TV') + '</button>' +
      '<div class="lv-or"><span>' + ch('أو انضم لمجلس برمز', 'or join a majlis with a code') + '</span></div>' +
      '<div class="lv-join"><input id="mj-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="ABC234" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,\'\')" onkeydown="if(event.key===\'Enter\')mjJoinCode()"><button type="button" class="lv-outline" onclick="mjJoinCode()">' + ch('انضمام', 'Join') + '</button></div>' +
      '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
    mjCheck();
  });
}
function mjTeamInput(el) { mjDraft.teams[+el.dataset.team] = el.value; mjCheck(); }
function mjCheck() {
  const d = mjDraft, ok = mjTeamsValid(d), req = document.getElementById('mj-req');
  document.querySelectorAll('.mj-go').forEach(b => b.classList.toggle('dis', !ok));
  document.querySelectorAll('.mj-tin').forEach((l, i) => l.classList.toggle('filled', !!liveNameOk(d.teams[i] || '')));
  if (req) { const names = d.teams.map(x => liveNameOk(x || '')); req.textContent = ok ? '' : names.some(x => !x) ? ch('اكتب اسم لكل فريق عشان تقدر تبدأ', 'Name every team to start') : ch('أسماء الفرق لازم تكون مختلفة', 'Team names must differ'); }
  return ok;
}
function mjAddTeam() { if (mjDraft.teams.length < 4) { mjDraft.teams.push(''); mjSetup(); setTimeout(() => document.querySelector('[data-team="' + (mjDraft.teams.length - 1) + '"]')?.focus(), 50); } }
function mjDelTeam(i) { mjDraft.teams.splice(i, 1); mjSetup(); }
function mjCount(n) { mjDraft.count = n; liveBuzz('tap'); document.querySelectorAll('.mj-seg button').forEach(b => b.classList.toggle('on', b.textContent === String(n))); }
function mjToggle(k) { mjDraft.opts[k] = !mjDraft.opts[k]; liveBuzz('tap'); const sw = document.querySelector('[onclick="mjToggle(\'' + k + '\')"] .mj-sw'); if (sw) { sw.classList.toggle('off', !mjDraft.opts[k]); sw.setAttribute('aria-checked', String(mjDraft.opts[k])); } }
function mjTvSheet() {
  if (!mjCheck()) return mjNudge();
  lvSheetClose();
  const w = document.createElement('div'); w.className = 'lv-sheet-wrap';
  w.innerHTML = '<div class="lv-sheet mj-sheet" role="dialog"><div class="lv-sheet-grip"></div><h3>📺 ' + ch('اعرض المجلس على التلفزيون', 'Show the majlis on your TV') + '</h3>' +
    '<ol class="mj-steps"><li>' + ch('افتح «انعكاس الشاشة» من جوالك: Smart View في سامسونج، أو AirPlay في الآيفون، أو Screen Cast في أجهزة أندرويد الأخرى', 'Turn on screen mirroring: Smart View on Samsung, AirPlay on iPhone, or Screen Cast on other Android phones') + '</li><li>' + ch('اختر تلفزيونكم، وجوالك يصير شاشة المجلس', 'Pick your TV — your phone becomes the majlis screen') + '</li><li>' + ch('الحضور يمسحون الرمز من جوالاتهم ويلعبون، وأنت تدير التحدي', 'Everyone scans the code and plays; you run the show') + '</li></ol>' +
    '<p class="lv-note">' + ch('العرض المباشر بضغطة (Chromecast وAirPlay) قادم في التحديث الجاي', 'One-tap casting (Chromecast & AirPlay) is coming next') + '</p>' +
    '<button type="button" class="lv-gold" onclick="lvSheetClose();mjCreate(true)">' + ch('تم، جهّز المجلس', 'Done, open the majlis') + '</button><button type="button" class="lv-outline lv-wide" onclick="lvSheetClose()">' + ch('رجوع', 'Back') + '</button></div>';
  w.addEventListener('click', e => { if (e.target === w) lvSheetClose(); });
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('up'));
}
function mjNudge() { const r = document.getElementById('mj-req'); if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } liveBuzz('bad'); const first = document.querySelector('.mj-tin:not(.filled) input'); first?.focus(); }
function mjCreate(tv) {
  if (!mjCheck()) return mjNudge();
  const d = mjDraft;
  try { localStorage.chMajlisSetup = JSON.stringify({count: d.count, opts: d.opts}); } catch {}
  mjConnect('mode=create', {setup: {teams: d.teams.map(t => liveNameOk(t)), count: d.count, prize: (d.prize || '').trim(), tv, opts: d.opts}});
}
function mjJoinCode() {
  const code = (document.getElementById('mj-code')?.value || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return challengeError(Error(ch('اكتب رمز المجلس المكوّن من 6 خانات', 'Enter the 6-character majlis code')));
  mjConnect('mode=join&code=' + code, {});
}

/* ---------- Connection ---------- */
function mjClose() {
  if (!mj) return; const m = mj; mj = null; clearInterval(m.timer);
  try { if (m.ws.readyState === 1 && m.state?.host !== m.state?.me) m.ws.send(JSON.stringify({t: 'leave'})); m.ws.close(); } catch {}
}
function mjConnect(q, extra) {
  liveEnsureProfile(() => {
    mjClose(); liveClose();
    if (!navigator.onLine) return showSmallNotice(ch('تحتاج اتصالًا بالإنترنت', 'You need an internet connection'));
    const root = challengeFrame(ch('وضع المجلس', 'Majlis mode'), '', 'mjBack()');
    root.innerHTML = '<div class="ch-loading" role="status">' + ChallengeView.icon('spark') + ch('نجهّز المجلس…', 'Opening the majlis…') + '</div>';
    let ws; try { ws = new WebSocket('wss://' + LIVE_HOST + '/v2/majlis?' + q); } catch { return mjFailed(ch('تعذر الاتصال', 'Could not connect')); }
    const m = mj = {ws, state: null, offset: 0, rtt: 1e9, timer: null, picked: {}, ready: {}, sig: '', q, hello: extra};
    ws.onopen = () => { const me = liveProfile(); ws.send(JSON.stringify({t: 'hello', key: liveKey(), name: me.name, avatar: me.avatar, ...extra})); mjPing(m); };
    ws.onmessage = e => { if (mj !== m) return; let x; try { x = JSON.parse(e.data); } catch { return; } mjMessage(m, x); };
    ws.onclose = e => {
      if (mj !== m) return;
      if (m.state?.phase === 'final') return clearInterval(m.timer);
      if (m.error) { clearInterval(m.timer); mj = null; return mjFailed(m.error.text, m.error.code); }
      // a dropped connection mid-game: come back quietly with the same device key
      if (m.state && (m.retries = (m.retries || 0) + 1) <= 5) { setTimeout(() => { if (mj === m) mjReconnect(m); }, 700 * m.retries); return; }
      clearInterval(m.timer); mj = null; mjFailed(e.code === 1006 && !m.state && q.includes('join') ? ch('المجلس غير موجود. تأكد من الرمز', 'Majlis not found. Check the code') : ch('انقطع الاتصال بالمجلس', 'The majlis connection was lost'));
    };
    m.timer = setInterval(() => mjTick(m), 150);
  });
}
function mjReconnect(m) {
  const ws = new WebSocket('wss://' + LIVE_HOST + '/v2/majlis?mode=join&code=' + m.state.code); m.ws = ws;
  ws.onopen = () => { m.retries = 0; const me = liveProfile(); ws.send(JSON.stringify({t: 'hello', key: liveKey(), name: me.name, avatar: me.avatar})); mjPing(m); };
  ws.onmessage = e => { if (mj !== m) return; let x; try { x = JSON.parse(e.data); } catch { return; } mjMessage(m, x); };
  ws.onclose = () => { if (mj !== m || m.state?.phase === 'final') return; if (m.error) { clearInterval(m.timer); mj = null; return mjFailed(m.error.text, m.error.code); } if ((m.retries = (m.retries || 0) + 1) <= 5) setTimeout(() => { if (mj === m) mjReconnect(m); }, 700 * m.retries); else { clearInterval(m.timer); mj = null; mjFailed(ch('انقطع الاتصال بالمجلس', 'The majlis connection was lost')); } };
}
function mjPing(m) { try { m.ws.send(JSON.stringify({t: 'ping', c: Date.now()})); } catch {} }
const mjNow = m => Date.now() + m.offset;
function mjSend(x) { try { mj?.ws.send(JSON.stringify(x)); } catch {} }
function mjFailed(text, code = '') {
  if (view !== 'challenge') return;
  const root = challengeFrame(ch('وضع المجلس', 'Majlis mode'), '', 'lvShowCurrent()');
  root.innerHTML = '<div class="lv lv-center"><div class="lv-big-emoji">' + (code === 'kicked' ? '🚪' : code === 'ended' ? '🌙' : '📡') + '</div><h2>' + lv(text) + '</h2><button type="button" class="lv-gold" onclick="lvShowCurrent()">' + ch('العودة', 'Back') + '</button></div>';
}
function mjBack() {
  const s = mj?.state;
  if (s && s.phase !== 'lobby' && s.phase !== 'final' && Date.now() - (mj.backAt || 0) > 2500) { mj.backAt = Date.now(); return showSmallNotice(ch('اضغط رجوع مرة ثانية للخروج من المجلس', 'Press back again to leave the majlis')); }
  mjClose(); lvShowCurrent();
}
function mjMessage(m, x) {
  if (x.t === 'pong') { const rtt = Date.now() - x.c; if (rtt < m.rtt) { m.rtt = rtt; m.offset = x.now + rtt / 2 - Date.now(); } if ((m.pings = (m.pings || 0) + 1) < 4) setTimeout(() => mj === m && mjPing(m), 300); return; }
  if (x.t === 'error') { m.error = x; return; }
  if (x.t === 'notice') return showSmallNotice(x.text);
  if (x.t !== 'state') return;
  if (m.rtt === 1e9) m.offset = x.now - Date.now();
  const prev = m.state; m.state = x;
  if (!prev || prev.qi !== x.qi || (prev.phase !== x.phase && ['question', 'buzz'].includes(x.phase))) { m.picked = {}; m.ready = {}; }
  if (prev && prev.phase !== x.phase) mjPhaseSound(prev, x);
  mjRender(m);
}
function mjPhaseSound(prev, s) {
  if (s.phase === 'reveal') { const mine = Object.values(s.reveal.gains || {}); const ok = mine.some(g => g > 0); if (!mjPresenter(s)) { lvSound(ok ? 'correct' : 'wrong', 0.9); liveBuzz(ok ? 'ok' : 'bad'); } else lvSound('correct', 0.7); }
  else if (s.phase === 'wheel') lvSound('seg', 0.7);
  else if (s.phase === 'buzzans') { lvSound('fire'); liveBuzz('ok'); }
  else if (s.phase === 'final') { lvSound('confetti'); setTimeout(lvConfetti, 200); }
}
const mjPresenter = s => { const me = s.players.find(p => p.id === s.me); return !!me && me.team === -1; };
/** People who answer on this phone: me (unless I present on the TV) and my pass-the-phone players. */
const mjPeople = s => s.players.filter(p => p.mine && p.team >= 0).sort((a, b) => (a.local ? 1 : 0) - (b.local ? 1 : 0));

/* ---------- Rendering ---------- */
function mjRender(m) {
  const s = m.state, root = document.getElementById('challenge-root');
  if (!root || view !== 'challenge') return;
  const sig = JSON.stringify([s.phase, s.qi, s.teams.map(t => [t.name, t.score, t.n, t.aids]), s.players.map(p => [p.id, p.team, p.kid, p.online, p.answered]), m.picked, m.ready, s.q && [s.q.extra, s.q.cut, s.q.mine, s.q.answeredCount], s.bz && s.bz.who, s.locked, s.bres && s.bres.who]);
  if (sig === m.sig) return mjTick(m); m.sig = sig;
  const head = document.querySelector('.ch-header h1'); if (head) head.textContent = s.phase === 'lobby' ? ch('مجلس', 'Majlis of') + ' ' + (s.players.find(p => p.id === s.host)?.name || '') : ch('وضع المجلس', 'Majlis mode');
  const sub = document.querySelector('.ch-header p'); if (sub) sub.textContent = s.tv ? ch('معروض على التلفزيون', 'On the TV') : ch('بدون تلفزيون', 'No TV');
  const fn = {lobby: mjLobby, countdown: mjCountdown, wheel: mjWheel, question: mjQuestion, buzz: mjBuzz, buzzans: mjBuzzAnswer, reveal: mjReveal, final: mjFinal}[s.phase];
  root.innerHTML = '<div class="lv mj mj-live' + (mjPresenter(s) ? ' mj-screen' : '') + '" data-phase="' + s.phase + '">' + (fn ? fn(s, m) : '') + '</div>';
  const mark = document.querySelector('.ch-header-mark'); if (mark && !mark.querySelector('.lv-sound')) mark.innerHTML = '<button type="button" class="lv-sound" id="lv-sound" onclick="liveToggleSound()" aria-label="' + ch('الصوت', 'Sound') + '">' + (lvSoundOn() ? '🔊' : '🔇') + '</button>';
  mjTick(m);
}
function mjTeamsStrip(s, gains) {
  const order = s.teams.map((t, i) => ({t, i})).sort((a, b) => b.t.score - a.t.score || a.i - b.i), top = Math.max(1, ...s.teams.map(t => t.score));
  return '<div class="mj-standings">' + order.map((r, k) => '<div class="mj-st" style="--c:' + MJ_COLORS[r.i] + ';--w:' + Math.max(4, Math.round(100 * r.t.score / top)) + '%"><span class="mj-st-n">' + (k + 1) + '</span>' + mjDot(r.i) + '<span class="mj-st-name">' + lv(r.t.name) + '</span>' + (gains && gains[r.i] ? '<em dir="ltr">+' + Number(gains[r.i]).toLocaleString('en-US') + '</em>' : '') + '<b>' + lvNum(r.t.score) + '</b><i class="mj-st-bar"></i></div>').join('') + '</div>';
}
function mjLobby(s) {
  const presenter = mjPresenter(s), host = s.host === s.me, me = s.players.find(p => p.id === s.me), link = mjLink(s.code);
  const playing = s.players.filter(p => p.team >= 0), ready = s.teams.filter((_, i) => playing.some(p => p.team === i)).length >= 2;
  const code = '<div class="mj-code' + (presenter ? ' big' : '') + '"><div class="mj-qr-box">' + mjQrSvg(link, presenter ? 168 : 104) + '</div><div class="mj-code-t"><small>' + ch('امسح الرمز أو ادخل من التطبيق بالرمز', 'Scan, or enter the code in the app') + '</small><bdi dir="ltr" class="mj-code-v">' + lv(s.code) + '</bdi><small>' + ch('بدون تطبيق: يفتح من المتصفح', 'No app needed: opens in the browser') + '</small></div></div>' +
    (presenter ? '' : '<div class="lv-row"><button type="button" class="lv-outline" onclick="mjShare()">' + ch('مشاركة الرابط', 'Share link') + '</button><button type="button" class="lv-outline" onclick="mjCopy()">' + ch('نسخ الرمز', 'Copy code') + '</button></div>');
  const cols = '<div class="mj-cols n' + s.teams.length + '">' + s.teams.map((t, i) => {
    const ps = s.players.filter(p => p.team === i);
    return '<div class="mj-col' + (me && me.team === i ? ' mine' : '') + '" style="--c:' + MJ_COLORS[i] + '"' + (!presenter && me && me.team !== -1 ? ' onclick="mjPickTeam(' + i + ')"' : '') + '><h4>' + mjDot(i) + '<span>' + lv(t.name) + '</span><bdi dir="ltr">' + ps.length + '</bdi></h4>' +
      (ps.length ? '<div class="mj-pls">' + ps.map(p => '<div class="mj-pl">' + lvAvatar(p.avatar, 26) + '<span class="nm">' + lv(p.name) + lvFlag(p.cc) + '</span>' + (p.id === s.host ? '<em>' + ch('المضيف', 'Host') + '</em>' : p.web ? '<em>🌐</em>' : p.local ? '<em>🔄</em>' : '') + (p.kid ? '<em>👶</em>' : '') + (p.local && p.mine ? '<button type="button" class="mj-x" onclick="event.stopPropagation();mjSend({t:\'dellocal\',id:\'' + p.id + '\'})">✕</button>' : host && p.id !== s.me && !p.local ? '<button type="button" class="mj-x" onclick="event.stopPropagation();mjKick(\'' + p.id + '\')">✕</button>' : '') + '</div>').join('') + '</div>' : '<p class="mj-empty">' + ch('بانتظار لاعبين…', 'Waiting for players…') + '</p>') + '</div>';
  }).join('') + '</div>';
  const pick = !presenter && me && me.team === null ? '<div class="mj-pick"><b>' + ch('اختر فريقك', 'Pick your team') + '</b><div class="mj-pick-row">' + s.teams.map((t, i) => '<button type="button" style="--c:' + MJ_COLORS[i] + '" onclick="mjPickTeam(' + i + ')">' + mjDot(i) + lv(t.name) + '</button>').join('') + '</div></div>' : '';
  const kid = !presenter && me && s.opts.age && me.team !== null ? '<button type="button" class="mj-tg mj-box1" onclick="mjSend({t:\'kid\',on:' + !me.kid + '})"><span class="mj-tg-ic">👶</span><span class="mj-t">' + ch('أنا صغير', 'I’m a little one') + '<small>' + ch('أشوف خيارين بس', 'Show me two choices') + '</small></span><span class="mj-sw' + (me.kid ? '' : ' off') + '"></span></button>' : '';
  const local = '<button type="button" class="mj-tg mj-box1" onclick="mjLocalSheet()"><span class="mj-tg-ic">🔄</span><span class="mj-t">' + ch('أضف لاعب بدون جوال', 'Add a player without a phone') + '<small>' + ch('يلعب من جوالك بالدور', 'Plays on your phone, taking turns') + '</small></span>' + ChallengeView.icon('arrow') + '</button>';
  const prize = s.prize ? '<p class="mj-prize-line">🎁 ' + lv(s.prize) + '</p>' : '';
  const start = host ? '<button type="button" class="lv-gold' + (ready ? '' : ' dis') + '" onclick="mjStart()">' + '<span>' + (ready ? ch('ابدأ المجلس', 'Start the majlis') + ' · <bdi dir="ltr">' + playing.length + '</bdi> ' + ch('لاعبين', 'players') : ch('يحتاج لاعب في فريقين على الأقل', 'Needs players in two teams')) + '</span>' + '</button>' : '<p class="lv-wait">' + ch('بانتظار المضيف يبدأ المجلس…', 'Waiting for the host to start…') + '</p>';
  return pick + code + prize + cols + kid + local + '<p class="mj-legend">🌐 ' + ch('من المتصفح', 'browser') + ' · 🔄 ' + ch('يلعب من جوال يدور', 'pass the phone') + (s.opts.age ? ' · 👶 ' + ch('صغير', 'little one') : '') + '</p>' + start;
}
function mjPickTeam(i) { const s = mj?.state, me = s?.players.find(p => p.id === s.me); if (!me || me.team === i || (s.phase !== 'lobby' && me.team !== null)) return; mjSend({t: 'team', team: i}); liveBuzz('tap'); lvSound('pop'); }
function mjStart() { const s = mj?.state; if (!s) return; const playing = s.players.filter(p => p.team >= 0); if (s.teams.filter((_, i) => playing.some(p => p.team === i)).length < 2) return showSmallNotice(ch('يحتاج كل فريقين على الأقل لاعبًا واحدًا', 'At least two teams need a player')); mjSend({t: 'start'}); lvAudioInit(); }
function mjKick(id) { const p = mj?.state?.players.find(x => x.id === id); if (!p) return; if (mj.kickAsk === id) { mj.kickAsk = null; return mjSend({t: 'kick', id}); } mj.kickAsk = id; showSmallNotice(ch('اضغط ✕ مرة ثانية لإخراج ', 'Tap ✕ again to remove ') + p.name); }
function mjShare() { const s = mj?.state; if (s) liveShareText(ch('تعال العب معنا «وضع المجلس» في مصحفي 👨‍👩‍👧‍👦\nافتح الرابط واختر فريقك (بدون تطبيق):\n', 'Join our Mushafi majlis 👨‍👩‍👧‍👦\nOpen the link and pick your team (no app needed):\n') + mjLink(s.code) + '\n' + ch('أو من التطبيق: تحدّي مصحفي ← وضع المجلس ← الرمز ', 'Or in the app: Mushafi Challenge → Majlis → code ') + s.code); }
async function mjCopy() { const c = mj?.state?.code; if (!c) return; try { if (window.AndroidReader?.copyText) AndroidReader.copyText(c); else await navigator.clipboard.writeText(c); showSmallNotice(ch('نُسخ الرمز', 'Code copied')); } catch {} }
function mjLocalSheet() {
  const s = mj?.state; if (!s) return; lvSheetClose();
  const w = document.createElement('div'); w.className = 'lv-sheet-wrap'; mj.localDraft = {name: '', team: null, kid: false};
  w.innerHTML = '<div class="lv-sheet mj-sheet" role="dialog"><div class="lv-sheet-grip"></div><h3>🔄 ' + ch('لاعب بدون جوال', 'A player without a phone') + '</h3><p class="lv-note">' + ch('يجاوب من جوالك بالدور: بعد إجابتك يطلع لك «سلّم الجوال لـ…»', 'Answers on your phone in turn: after you answer you’ll see “Pass the phone to…”') + '</p>' +
    '<input type="text" id="mj-lname" class="mj-inp" maxlength="16" placeholder="' + ch('اسمه، مثلًا: الجد صالح', 'Name, e.g. Grandpa Saleh') + '" oninput="mj.localDraft.name=this.value">' +
    '<div class="mj-pick-row">' + s.teams.map((t, i) => '<button type="button" data-lt="' + i + '" style="--c:' + MJ_COLORS[i] + '" onclick="mj.localDraft.team=' + i + ';document.querySelectorAll(\'[data-lt]\').forEach(b=>b.classList.toggle(\'on\',b===this))">' + mjDot(i) + lv(t.name) + '</button>').join('') + '</div>' +
    (s.opts.age ? '<button type="button" class="mj-tg mj-box1" onclick="mj.localDraft.kid=!mj.localDraft.kid;this.querySelector(\'.mj-sw\').classList.toggle(\'off\',!mj.localDraft.kid)"><span class="mj-tg-ic">👶</span><span class="mj-t">' + ch('صغير', 'Little one') + '<small>' + ch('يشوف خيارين بس', 'Sees only two choices') + '</small></span><span class="mj-sw off"></span></button>' : '') +
    '<button type="button" class="lv-gold" onclick="mjAddLocal()">' + ch('أضفه', 'Add') + '</button><button type="button" class="lv-outline lv-wide" onclick="lvSheetClose()">' + ch('إلغاء', 'Cancel') + '</button></div>';
  w.addEventListener('click', e => { if (e.target === w) lvSheetClose(); });
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('up'));
}
function mjAddLocal() {
  const d = mj?.localDraft; if (!d) return; const name = liveNameOk(d.name || '');
  if (!name) return showSmallNotice(ch('اكتب اسمًا من 2 إلى 16 حرفًا', 'Enter a 2–16 character name'));
  if (d.team === null) return showSmallNotice(ch('اختر فريقه', 'Pick a team'));
  mjSend({t: 'addlocal', name, team: d.team, kid: d.kid}); lvSheetClose(); lvSound('pop');
}
function mjCountdown() { return '<div class="lv-center lv-cd"><p>' + ch('استعدوا! يبدأ المجلس بعد', 'Get ready! Starting in') + '</p><div class="lv-cd-num" id="mj-cd">3</div></div>'; }
function mjWheel(s) {
  return '<div class="lv-center mj-wheel-wrap"><div class="mj-wheel-ic">🎯</div><h2>' + ch('عجلة المجالات', 'Category wheel') + '</h2><p class="lv-note">' + ch('مجال الأسئلة الثلاثة الجاية', 'The category of the next three questions') + '</p><div class="mj-wheel">' + s.wheel.cats.map((c, i) => '<span data-w="' + i + '">' + lv(chLabel(c)) + '</span>').join('') + '</div></div>';
}
function mjHeadLine(s) {
  return '<div class="lv-top"><b>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (s.q.index + 1) + '/' + s.total + '</bdi>' + (s.q.double ? ' <span class="mj-x2">×2</span>' : '') + (s.q.buzz ? ' <span class="mj-x2 bz">⚡ ' + ch('جولة السرعة', 'Buzzer') + '</span>' : '') + '</b><span class="lv-who">' + lv(chLabel(s.q.category)) + '</span></div>';
}
function mjOptions(s, cut, cls, attr) {
  return '<div class="mj-pad">' + s.q.options.map((o, i) => '<button type="button" class="mj-op o' + i + (cut.includes(i) ? ' cut' : '') + (cls ? cls(i) : '') + '" ' + (attr ? attr(i) : 'disabled') + '><span class="mj-shape">' + MJ_SHAPES[i] + '</span><span class="mj-ot">' + lv(o) + '</span></button>').join('') + '</div>';
}
/** Whose turn it is on this phone, or null when everyone here has answered. */
function mjTurn(s, m) { return mjPeople(s).find(p => s.q.mine[p.id] === undefined && m.picked[p.id] === undefined) || null; }
function mjQuestion(s, m) {
  const qcard = '<div class="mj-tbar"><i id="mj-tfill"></i></div><div class="lv-qcard mj-qcard"><div class="lv-ring" id="mj-ring"><span id="mj-sec"></span></div><p>' + lv(s.q.text) + '</p></div>';
  if (mjPresenter(s)) {
    return mjHeadLine(s) + qcard + mjOptions(s, []) + '<div class="mj-answered">' + s.teams.map((t, i) => '<span style="--c:' + MJ_COLORS[i] + '">' + mjDot(i) + lv(t.name) + ' <bdi dir="ltr">' + (s.q.teamAnswered?.[i] || 0) + '/' + t.n + '</bdi></span>').join('') + '</div>' + mjTeamsStrip(s);
  }
  const people = mjPeople(s), turn = mjTurn(s, m);
  if (!people.length) return mjHeadLine(s) + qcard + mjOptions(s, []) + '<p class="lv-note">' + ch('اختر فريقك عشان تلعب من السؤال الجاي', 'Pick a team to play from the next question') + '</p>' + mjTeamPicker(s);
  if (!turn) return mjHeadLine(s) + qcard + '<div class="mj-done"><span>✓</span><b>' + (people.length > 1 ? ch('تم تسجيل إجابات الجميع', 'Everyone’s answers are in') : ch('تم تسجيل إجابتك', 'Your answer is in')) + '</b><small>' + ch('انتظروا النتيجة…', 'Waiting for the result…') + '</small></div>' + mjTeamsStrip(s);
  const multi = people.length > 1, first = people[0].id === turn.id;
  if (multi && !first && !m.ready[turn.id]) {
    return mjHeadLine(s) + '<div class="mj-hand"><div class="mj-hand-av">' + lvAvatar(turn.avatar, 84) + '</div><p>' + ch('سلّم الجوال لـ', 'Pass the phone to') + '</p><h2>' + lv(turn.name) + '</h2><small>' + ch('فريق', 'Team') + ' <b style="color:' + MJ_COLORS[turn.team] + '">' + mjTeamName(s, turn.team) + '</b> · <span id="mj-sec2" dir="ltr"></span></small><button type="button" class="lv-gold" onclick="mjReady(\'' + turn.id + '\')">' + ch('أنا', 'I’m') + ' ' + lv(turn.name) + ' · ' + ch('جاهز', 'ready') + '</button></div>';
  }
  const cut = s.q.cut[turn.id] || [], aids = s.teams[turn.team].aids;
  return mjHeadLine(s) + (multi ? '<div class="mj-turn" style="--c:' + MJ_COLORS[turn.team] + '">' + lvAvatar(turn.avatar, 30) + '<span>' + ch('الدور على', 'Turn:') + ' <b>' + lv(turn.name) + '</b></span>' + mjDot(turn.team) + '</div>' : '') + qcard +
    '<div class="lv-read" id="mj-read"><span>📖 ' + ch('اقرأ السؤال… الخيارات تظهر بعد لحظات', 'Read the question… choices appear in a moment') + '</span><i id="mj-readbar"></i></div>' +
    mjOptions(s, cut, null, i => 'data-op="' + i + '" onclick="mjAnswer(' + i + ',\'' + turn.id + '\',this)"') +
    (s.opts.aids ? '<div class="mj-aids"><button type="button"' + (aids.cut ? ' disabled' : '') + ' onclick="mjAid(\'cut\',\'' + turn.id + '\',this)">✂️ ' + ch('احذف إجابتين', 'Remove two') + (aids.cut ? '<small>' + lv(aids.cut) + '</small>' : '') + '</button><button type="button"' + (aids.time ? ' disabled' : '') + ' onclick="mjAid(\'time\',\'' + turn.id + '\',this)">⏱ ' + ch('+10 ثوانٍ', '+10 seconds') + (aids.time ? '<small>' + lv(aids.time) + '</small>' : '') + '</button></div><p class="mj-aid-note">' + ch('كل مساعدة مرة واحدة لفريقك في المجلس كله', 'Each lifeline once per team for the whole majlis') + '</p>' : '');
}
function mjTeamPicker(s) { return '<div class="mj-pick-row">' + s.teams.map((t, i) => '<button type="button" style="--c:' + MJ_COLORS[i] + '" onclick="mjPickTeam(' + i + ')">' + mjDot(i) + lv(t.name) + '</button>').join('') + '</div>'; }
function mjReady(id) { if (!mj) return; mj.ready[id] = true; lvSound('pop'); mj.sig = ''; mjRender(mj); }
function mjAnswer(i, id, el) {
  const m = mj, s = m?.state; if (!s || s.phase !== 'question' || m.picked[id] !== undefined || mjNow(m) < s.q.at) return;
  m.picked[id] = i; mjSend({t: 'answer', qi: s.qi, option: i, as: id === s.me ? undefined : id}); liveBuzz('tap'); lvSound('lock');
  el?.classList.add('press'); setTimeout(() => { if (mj === m) { m.sig = ''; mjRender(m); } }, 160);
}
function mjAid(kind, id, el) { const s = mj?.state; if (!s || el.disabled) return; mjSend({t: 'aid', kind, as: id === s.me ? undefined : id}); el.disabled = true; lvSound(kind === 'cut' ? 'chip' : 'coin'); liveBuzz('ok'); }
function mjBuzz(s) {
  const q = '<div class="lv-qcard mj-qcard"><small>⚡ ' + ch('جولة السرعة', 'Buzzer round') + ' · <span id="mj-sec" dir="ltr"></span></small><p>' + lv(s.q.text) + '</p></div>';
  const miss = s.bres && !s.bres.ok ? '<p class="mj-miss">' + lv(s.bres.name) + ' ' + ch('جاوب غلط · الفرصة للفرق الثانية!', 'got it wrong · other teams can steal!') + '</p>' : '';
  if (mjPresenter(s)) return mjHeadLine(s) + q + miss + mjOptions(s, []) + '<div class="mj-big-bell">🔔</div><p class="lv-note">' + ch('أول من يضغط الجرس من جواله يجاوب', 'First to hit the buzzer answers') + '</p>' + mjLockedTeams(s);
  const all = mjPeople(s), people = all.filter(p => !(s.locked || []).includes(p.team));
  const bells = people.length ? '<div class="mj-bells' + (people.length > 1 ? ' many' : '') + '">' + people.map(p => '<button type="button" class="mj-bell" data-bell onclick="mjBuzzPress(\'' + p.id + '\',this)"><span>🔔</span>' + (all.length > 1 ? '<b>' + lv(p.name) + '</b>' : '') + '</button>').join('') + '</div><p class="lv-note">' + ch('أول من يضغط الجرس يجاوب · الجواب الصح', 'First to buzz answers · correct =') + ' <b class="lv-gold-text" dir="ltr">+' + (s.q.double ? 400 : 200) + '</b> ' + ch('لفريقه', 'for the team') + '</p>' : '<div class="mj-done"><span>🔒</span><b>' + ch('فريقك جاوب', 'Your team answered') + '</b><small>' + ch('انتظروا الفرق الثانية', 'Waiting for the other teams') + '</small></div>';
  return mjHeadLine(s) + q + miss + bells + mjLockedTeams(s);
}
function mjLockedTeams(s) { return (s.locked || []).length ? '<p class="mj-locked">🔒 ' + s.locked.map(t => mjTeamName(s, t)).join(' · ') + '</p>' : ''; }
function mjBuzzPress(id, el) { const s = mj?.state; if (!s || s.phase !== 'buzz' || mjNow(mj) < s.q.at) return; mjSend({t: 'buzz', as: id === s.me ? undefined : id}); document.querySelectorAll('[data-bell]').forEach(b => b.disabled = true); el.classList.add('press'); liveBuzz('ok'); }
function mjBuzzAnswer(s) {
  const bz = s.bz, mine = mjPeople(s).some(p => p.id === bz.who);
  const q = '<div class="lv-qcard mj-qcard"><small>⚡ ' + ch('جولة السرعة', 'Buzzer round') + ' · <span id="mj-sec" dir="ltr"></span></small><p>' + lv(s.q.text) + '</p></div>';
  if (!mine || mjPresenter(s)) return mjHeadLine(s) + q + '<div class="mj-buzzer"><div class="mj-hand-av">' + lvAvatar(bz.avatar, 76) + '<span>🔔</span></div><h2>' + lv(bz.name) + '</h2><p>' + ch('من فريق', 'from team') + ' <b style="color:' + MJ_COLORS[bz.team] + '">' + mjTeamName(s, bz.team) + '</b> ' + ch('يجاوب الحين…', 'is answering…') + '</p></div>' + (mjPresenter(s) ? mjOptions(s, []) : '');
  return mjHeadLine(s) + '<div class="mj-turn" style="--c:' + MJ_COLORS[bz.team] + '">🔔 <span>' + ch('ضغطت الجرس! جاوب بسرعة', 'You buzzed! Answer fast') + ' · <b>' + lv(bz.name) + '</b></span></div>' + q + mjOptions(s, [], null, i => 'data-bop="' + i + '" onclick="mjBuzzAnswerPick(' + i + ',\'' + bz.who + '\')"');
}
function mjBuzzAnswerPick(i, who) { const s = mj?.state; if (!s || s.phase !== 'buzzans') return; mjSend({t: 'banswer', option: i, as: who === s.me ? undefined : who}); document.querySelectorAll('[data-bop]').forEach(b => b.disabled = true); lvSound('lock'); }
function mjReveal(s) {
  const r = s.reveal, b = r.buzz, people = mjPeople(s);
  let title;
  if (b) title = b.none ? ch('محد ضغط الجرس ⏱', 'Nobody buzzed ⏱') : b.ok ? ch('جابها فريق', 'Got it: team') + ' ' + mjTeamName(s, b.team) + ' 🎉' : ch('ما أحد جابها', 'Nobody got it');
  else if (mjPresenter(s)) title = ch('الإجابة الصحيحة', 'The right answer');
  else { const ok = people.filter(p => r.gains[p.id] > 0).length; title = !people.length ? ch('الإجابة الصحيحة', 'The right answer') : people.length === 1 ? (ok ? ch('صح!', 'Correct!') + ' 🎉' : s.q.mine[people[0].id] === undefined ? ch('فاتك الوقت', 'Time’s up') + ' ⏱' : ch('قريبة!', 'So close!') + ' 💪') : ok + ' ' + ch('من', 'of') + ' ' + people.length + ' ' + ch('جاوبوا صح', 'got it right'); }
  const total = r.counts ? Math.max(1, r.counts.reduce((a, c) => a + c, 0)) : 1;
  const opts = mjOptions(s, [], i => (i === r.correct ? ' ok' : ' dim'), () => 'disabled');
  const counts = r.counts && mjPresenter(s) ? '<div class="mj-counts">' + r.counts.map((c, i) => '<span class="o' + i + '"><i style="height:' + Math.round(100 * c / total) + '%"></i><b dir="ltr">' + c + '</b>' + MJ_SHAPES[i] + '</span>').join('') + '</div>' : '';
  const mine = !mjPresenter(s) && people.length && !b ? '<div class="mj-mine">' + people.map(p => '<span class="' + (r.gains[p.id] > 0 ? 'ok' : 'no') + '">' + lvAvatar(p.avatar, 26) + lv(p.name) + '<b dir="ltr">' + (r.gains[p.id] > 0 ? '+' + Number(r.gains[p.id]).toLocaleString('en-US') : '0') + '</b></span>').join('') + '</div>' : '';
  return '<div class="mj-rv-title' + (title.includes('🎉') ? ' win' : '') + '">' + title + '</div>' + opts + counts + mine +
    (r.explanation ? '<p class="lv-src">' + lv(r.explanation) + (r.source ? ' · <bdi>' + lv(r.source) + '</bdi>' : '') + '</p>' : '') + mjTeamsStrip(s, r.teamGains) +
    '<p class="lv-next-line">' + (s.q.index + 1 >= s.total ? ch('النتيجة النهائية بعد', 'Final result in') : ch('السؤال التالي بعد', 'Next question in')) + ' <bdi id="mj-next" dir="ltr"></bdi> ' + ch('ث', 's') + '</p>' + (s.host === s.me ? '<button type="button" class="mj-endbtn" onclick="mjEnd()">' + ch('إنهاء المجلس الآن', 'End the majlis now') + '</button>' : '');
}
function mjEnd() { if (!mj) return; if (Date.now() - (mj.endAsk || 0) < 3000) return mjSend({t: 'end'}); mj.endAsk = Date.now(); showSmallNotice(ch('اضغط مرة ثانية لإنهاء المجلس وإعلان النتيجة', 'Tap again to end and show the result')); }
function mjFinal(s) {
  const f = s.final, w = f.teams[0], tie = f.teams.length > 1 && f.teams[1].score === w.score, people = mjPeople(s);
  const pod = '<div class="mj-podium">' + f.teams.map((t, k) => '<div class="mj-pod p' + (k + 1) + '" style="--c:' + MJ_COLORS[t.i] + ';--k:' + k + '"><span class="mj-medal">' + ['👑', '🥈', '🥉', '🎖️'][k] + '</span><b>' + lv(t.name) + '</b><bdi dir="ltr">' + Number(t.score).toLocaleString('en-US') + '</bdi><i></i></div>').join('') + '</div>';
  const mvp = f.mvp && f.mvp.score > 0 ? '<div class="mj-mvp">' + lvAvatar(f.mvp.avatar, 52) + '<span><small>⭐ ' + ch('نجم المجلس', 'Star of the majlis') + '</small><b>' + lv(f.mvp.name) + '</b><small>' + ch('فريق', 'Team') + ' ' + mjTeamName(s, f.mvp.team) + ' · <bdi dir="ltr">' + Number(f.mvp.score).toLocaleString('en-US') + '</bdi> ' + ch('نقطة', 'pts') + '</small></span></div>' : '';
  const mine = people.length ? '<div class="mj-mine">' + people.map(p => { const st = f.stats[p.id] || {correct: 0, score: 0}; return '<span class="ok">' + lvAvatar(p.avatar, 26) + lv(p.name) + '<small>' + st.correct + '/' + f.played + '</small><b dir="ltr">' + Number(st.score).toLocaleString('en-US') + '</b></span>'; }).join('') + '</div>' : '';
  const tied = tie ? f.teams.filter(t => t.score === w.score).map(t => lv(t.name)).join(' · ') : '';
  return '<div class="mj-win" style="--c:' + (tie ? 'var(--ch-accent)' : MJ_COLORS[w.i]) + '"><span>' + (tie ? '🤝' : '🏆') + '</span><small>' + (tie ? ch('تعادل!', 'It’s a tie!') : ch('الفريق الفائز', 'The winners')) + '</small><h2>' + (tie ? tied : lv(w.name)) + '</h2>' + (s.prize && !tie ? '<p>🎁 ' + lv(s.prize) + '</p>' : '') + '</div>' + pod + mvp + mine +
    '<button type="button" class="lv-gold" onclick="mjAgain()">' + ch('مجلس جديد', 'New majlis') + '</button><button type="button" class="lv-outline lv-wide" onclick="mjClose();lvShowCurrent()">' + ch('خروج', 'Exit') + '</button>';
}
function mjAgain() { const s = mj?.state; mjClose(); mjDraft = null; const d = mjLoadDraft(); if (s && s.host === s.me) { d.teams = s.teams.map(t => t.name); d.prize = s.prize || ''; } lvNavCur = 'majlis'; mjSetup(); }

/* ---------- Clock-driven bits ---------- */
function mjTick(m) {
  if (mj === m && view !== 'challenge') return mjClose();
  const s = m.state; if (!s || mj !== m) return; const now = mjNow(m);
  const set = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  if (s.phase === 'countdown') { const c = String(Math.max(1, Math.ceil((s.countdownTo - now) / 1000))); if (document.getElementById('mj-cd') && document.getElementById('mj-cd').textContent !== c) lvSound('tick5'); set('mj-cd', c); }
  if (s.phase === 'wheel' && s.wheel) {
    const left = s.wheel.end - now, total = 5500, k = s.wheel.cats.length, el = total - left;
    const idx = left > 1800 ? Math.floor(el / Math.max(70, 260 - el / 18)) % k : s.wheel.pick;
    const cur = document.querySelector('.mj-wheel .on'); if (!cur || +cur.dataset.w !== idx) { document.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', +x.dataset.w === idx)); if (cur) lvSound(left > 1800 ? 'tick' : 'rank', left > 1800 ? 0.35 : 0.9); }
    document.querySelector('.mj-wheel')?.classList.toggle('done', left <= 1800);
  }
  if (s.phase === 'question' && s.q) {
    const people = mjPeople(s), turn = mjTurn(s, m), team = turn ? turn.team : people[0]?.team;
    const extra = s.q.extra.includes(team) ? s.extraMs : 0, dl = s.q.qend + extra, win = s.questionMs + extra;
    const left = Math.max(0, (mjPresenter(s) ? s.q.end : dl) - Math.max(now, s.q.at)), sec = Math.ceil(left / 1000), frac = Math.min(1, left / win);
    set('mj-sec', String(sec)); set('mj-sec2', sec + ' ' + ch('ث', 's'));
    const ring = document.getElementById('mj-ring'); if (ring) { ring.style.setProperty('--p', String(frac)); ring.dataset.urgent = String(sec <= 5); }
    const tf = document.getElementById('mj-tfill'); if (tf) { tf.style.width = (frac * 100) + '%'; tf.parentElement.classList.toggle('urgent', sec <= 5); }
    const wait = now < s.q.at; document.querySelectorAll('[data-op]').forEach(b => { b.disabled = wait || left <= 0; });
    const rd = document.getElementById('mj-read'); if (rd) { rd.classList.toggle('on', wait); const bar = document.getElementById('mj-readbar'); if (bar) bar.style.width = (wait ? 100 * (s.q.at - now) / s.readMs : 0) + '%'; }
    document.querySelector('.mj-pad')?.classList.toggle('reading', wait && !!rd);
    if (!wait && left > 0 && turn && m.lastTick !== s.qi + ':' + sec) { const first = !String(m.lastTick || '').startsWith(s.qi + ':'); m.lastTick = s.qi + ':' + sec; if (!first) lvSound(sec <= 5 ? 'tick5' : 'tick', sec <= 5 ? 1 : 0.5); }
  }
  if (s.phase === 'buzz' && s.q) { const wait = now < s.q.at; set('mj-sec', wait ? ch('استعد…', 'Get ready…') : Math.ceil(Math.max(0, s.q.end - now) / 1000) + ' ' + ch('ث', 's')); document.querySelectorAll('[data-bell]').forEach(b => { if (!b.classList.contains('press')) b.disabled = wait; }); }
  if (s.phase === 'buzzans' && s.bz) set('mj-sec', Math.ceil(Math.max(0, s.bz.until - now) / 1000) + ' ' + ch('ث', 's'));
  if (s.phase === 'reveal' && s.reveal) set('mj-next', String(Math.max(0, Math.ceil((s.reveal.next - now) / 1000))));
}
