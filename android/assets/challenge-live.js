'use strict';
/* «تحدّي مصحفي» v2: new home, player card (avatar + name) and live matches.
   Everyone in a room sees the same question at the same moment; the server keeps time and scores.
   No account needed: a random key stored on this device identifies the player inside a room. */
const LIVE_HOST = 'challenge-test.mushafi.workers.dev'; // TEST worker on the challenge-v2 branch; production: challenge.mushafi.workers.dev
const LIVE_AVATARS = {boys: ['b-ghutra', 'b-shemagh', 'b-kufi', 'b-hair', 'b-curly', 'b-cap'], girls: ['g-purple', 'g-pink', 'g-teal', 'g-white', 'g-mustard', 'g-black']};
const LIVE_REACTIONS = [['ما شاء الله', 'Masha’Allah'], ['👏', '👏'], ['🔥', '🔥'], ['تبارك الله', 'Tabarak Allah']];
let live = null; // {ws, mode, state, offset, timer, picked, closing}
let liveSetupTab = 'boys', liveSetupDraft = null, liveAfterProfile = null;

const lv = s => esc(String(s));
const lvNum = n => '<bdi dir="ltr">' + lv(Number(n).toLocaleString('en-US')) + '</bdi>';
const lvAvatar = (id, size, extra = '') => '<img class="lv-av" src="images/avatars/' + lv(id) + '.webp" alt="" width="' + size + '" height="' + size + '" style="width:' + size + 'px;height:' + size + 'px" ' + extra + '>';
function liveKey() { let k = localStorage.chLiveKey; if (!/^[a-f0-9]{48}$/.test(k || '')) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.chLiveKey = k; } return k; }
function liveProfile() { try { const p = JSON.parse(localStorage.chLiveProfile || 'null'); if (p && typeof p.name === 'string' && [...LIVE_AVATARS.boys, ...LIVE_AVATARS.girls].includes(p.avatar)) return p; } catch {} return null; }
function liveNameOk(name) { const n = name.replace(/\s+/g, ' ').trim(); return [...n].length >= 2 && [...n].length <= 16 && /^[\p{Script=Arabic}A-Za-z0-9 ._-]+$/u.test(n) ? n : null; }

/* ---------- Home ---------- */
async function challengeHome() {
  liveClose();
  if (view !== 'challenge') challengeOrigin = view === 'more' ? 'more' : 'home';
  const root = challengeFrame(ch('تحدّي مصحفي', 'Mushafi Challenge'), ch('نافس أصدقاءك على نفس السؤال في نفس اللحظة', 'Same question, same moment, together'), challengeOrigin === 'more' ? 'moreHome()' : 'home()');
  root.innerHTML = '<div class="ch-loading" role="status">' + ChallengeView.icon('spark') + ch('نجهّز تحدّيك…', 'Preparing your challenge…') + '</div>';
  let p, s; try { await challengeLoad(); p = challengeProgress(); s = ChallengeCore.stats(p, challengeBank); } catch { p = null; }
  if (!root.isConnected) return;
  const me = liveProfile(), done = p && p.daily[ChallengeCore.day()];
  const mode = (id, emoji, title, sub, action) => '<button type="button" class="lv-mode" data-mode="' + id + '" onclick="' + action + '"><span class="lv-mode-icon">' + emoji + '</span><span class="lv-mode-text"><b>' + title + '</b><small>' + sub + '</small></span><span class="lv-chev">' + ChallengeView.icon('arrow') + '</span></button>';
  root.innerHTML = '<div class="lv">' +
    (me ? '<button type="button" class="lv-me" onclick="liveEditProfile()">' + lvAvatar(me.avatar, 52) + '<span><b>' + lv(me.name) + '</b><small>' + ch('غيّر شخصيتك واسمك', 'Change your look and name') + '</small></span>' + ChallengeView.icon('arrow') + '</button>' : '') +
    mode('daily', '☀️', ch('تحدّي اليوم', 'Daily challenge'), done ? ch('أكملته اليوم، أحسنت · يتجدد غدًا', 'Done for today · new set tomorrow') : ch('10 أسئلة جديدة كل يوم', '10 new questions every day'), 'challengeDaily()') +
    mode('friends', '👥', ch('العب مع أصدقائك', 'Play with friends'), ch('أرسل الرمز وابدأوا مع بعض', 'Share a code and start together'), 'liveFriends()') +
    mode('quick', '⚡', ch('منافسة سريعة', 'Quick match'), ch('منافسون خلال ثوانٍ · 10 أسئلة', 'Opponents in seconds · 10 questions'), "liveStart('quick')") +
    (s ? '<div class="lv-stats"><div><b>' + lvNum(s.streak) + '</b><small>' + ch('أيام متتالية', 'Day streak') + '</small></div><div><b>' + lvNum(s.xp) + '</b><small>' + ch('نقاطك', 'Your points') + '</small></div><div><b>' + lvNum(s.level) + '</b><small>' + ch('المستوى', 'Level') + '</small></div></div>' : '') +
    '<div class="lv-links"><button type="button" onclick="challengeProfile()">' + ch('تقدّمي وإنجازاتي', 'Progress & achievements') + '</button><button type="button" onclick="challengeSetup(\'solo\')">' + ch('جولة فردية بإعداداتك', 'Custom solo round') + '</button></div>' +
    '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
}

/* ---------- Player card ---------- */
function liveEnsureProfile(next) { if (liveProfile()) return next(); liveAfterProfile = next; liveEditProfile(true); }
function liveEditProfile(first = false) {
  liveClose();
  const p = liveProfile();
  liveSetupDraft = liveSetupDraft || {name: p?.name || '', avatar: p?.avatar || ''};
  if (liveSetupDraft.avatar) liveSetupTab = LIVE_AVATARS.girls.includes(liveSetupDraft.avatar) ? 'girls' : 'boys';
  const root = challengeFrame(first ? ch('أهلًا بك في التحدّي', 'Welcome to the challenge') : ch('شخصيتك', 'Your player'), ch('اختر شخصيتك واسمك قبل المنافسة', 'Pick your look and name before you compete'), 'liveCancelProfile()');
  liveRenderProfile(root);
}
function liveRenderProfile(root = document.getElementById('challenge-root')) {
  if (!root) return; const d = liveSetupDraft, list = LIVE_AVATARS[liveSetupTab];
  root.innerHTML = '<div class="lv lv-setup">' +
    '<div class="lv-hero">' + (d.avatar ? lvAvatar(d.avatar, 116) : '<span class="lv-hero-empty">' + ChallengeView.icon('users') + '</span>') + '</div>' +
    '<label class="lv-name"><span>' + ch('اسمك', 'Name') + '</span><input id="lv-name" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="' + ch('مثلًا: أبو فهد', 'e.g. Sam') + '" value="' + lv(d.name) + '" oninput="liveSetupDraft.name=this.value;liveSetupCheck()"><bdi dir="ltr" id="lv-count">' + [...d.name].length + '/16</bdi></label>' +
    '<div class="lv-tabs" role="tablist"><button type="button" role="tab" aria-selected="' + (liveSetupTab === 'boys') + '" onclick="liveSetupTab=\'boys\';liveRenderProfile()">' + ch('أولاد', 'Boys') + '</button><button type="button" role="tab" aria-selected="' + (liveSetupTab === 'girls') + '" onclick="liveSetupTab=\'girls\';liveRenderProfile()">' + ch('بنات', 'Girls') + '</button></div>' +
    '<div class="lv-grid">' + list.map(id => '<button type="button" class="lv-pick" aria-pressed="' + (d.avatar === id) + '" onclick="liveSetupDraft.avatar=\'' + id + '\';liveRenderProfile()">' + lvAvatar(id, 88) + '</button>').join('') + '</div>' +
    '<button type="button" class="lv-gold" id="lv-save" onclick="liveSaveProfile()">' + (liveAfterProfile ? ch('ابدأ التحدّي', 'Start') : ch('حفظ', 'Save')) + '</button>' +
    '<p class="lv-note">' + ch('الاسم والشخصية يظهران للمنافسين فقط · تقدر تغيّرها لاحقًا', 'Only other players see your name and look · change them anytime') + '</p>' +
    '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
  liveSetupCheck();
}
function liveSetupCheck() { const d = liveSetupDraft, c = document.getElementById('lv-count'), b = document.getElementById('lv-save'); if (c) c.textContent = [...d.name].length + '/16'; if (b) b.disabled = !(liveNameOk(d.name) && d.avatar); }
function liveSaveProfile() {
  const d = liveSetupDraft, name = liveNameOk(d.name || '');
  if (!name) return challengeError(Error(ch('اكتب اسمًا من 2 إلى 16 حرفًا (حروف وأرقام فقط)', 'Use 2–16 letters or numbers')));
  if (!d.avatar) return challengeError(Error(ch('اختر شخصيتك', 'Pick your look')));
  localStorage.chLiveProfile = JSON.stringify({name, avatar: d.avatar}); liveSetupDraft = null;
  const next = liveAfterProfile; liveAfterProfile = null; if (next) next(); else challengeHome();
}
function liveCancelProfile() { liveSetupDraft = null; liveAfterProfile = null; challengeHome(); }

/* ---------- Friends: create or join ---------- */
function liveFriends() {
  liveEnsureProfile(() => {
    liveClose();
    const root = challengeFrame(ch('العب مع أصدقائك', 'Play with friends'), ch('غرفة برمز، وتبدأون مع بعض', 'A room code, and you start together'), 'challengeHome()');
    root.innerHTML = '<div class="lv">' +
      '<button type="button" class="lv-gold" onclick="liveStart(\'create\')">' + ch('أنشئ غرفة جديدة', 'Create a room') + '</button>' +
      '<div class="lv-or"><span>' + ch('أو انضم برمز', 'or join with a code') + '</span></div>' +
      '<div class="lv-join"><input id="lv-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="ABC234" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,\'\')" onkeydown="if(event.key===\'Enter\')liveJoin()"><button type="button" class="lv-outline" onclick="liveJoin()">' + ch('انضمام', 'Join') + '</button></div>' +
      '<p class="lv-note">' + ch('حتى 16 لاعبًا في الغرفة · لا يحتاج تسجيل دخول', 'Up to 16 players · no sign-in needed') + '</p>' +
      '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
  });
}
function liveJoin() {
  const code = (document.getElementById('lv-code')?.value || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return challengeError(Error(ch('اكتب رمز الغرفة المكوّن من 6 خانات', 'Enter the 6-character room code')));
  liveStart('join', code);
}

/* ---------- Connection ---------- */
function liveClose() {
  if (!live) return; const l = live; live = null; clearInterval(l.timer); clearTimeout(l.toast);
  try { if (l.ws.readyState === 1) l.ws.send(JSON.stringify({t: 'leave'})); l.ws.close(); } catch {}
}
function liveStart(mode, code = '') {
  liveEnsureProfile(() => {
    liveClose();
    if (!navigator.onLine) { showSmallNotice(ch('تحتاج اتصالًا بالإنترنت للمنافسة', 'You need an internet connection to compete')); return; }
    const root = challengeFrame(mode === 'quick' ? ch('منافسة سريعة', 'Quick match') : ch('غرفة الأصدقاء', 'Friends’ room'), '', 'liveLeave()');
    root.innerHTML = '<div class="ch-loading" role="status">' + ChallengeView.icon('spark') + (mode === 'quick' ? ch('نبحث عن منافسين…', 'Finding opponents…') : ch('نجهّز الغرفة…', 'Opening the room…')) + '</div>';
    const q = mode === 'join' ? 'mode=join&code=' + encodeURIComponent(code) : 'mode=' + mode;
    let ws; try { ws = new WebSocket('wss://' + LIVE_HOST + '/v2/live?' + q); } catch { return liveFailed(ch('تعذر الاتصال بالمنافسة', 'Could not connect')); }
    const l = live = {ws, mode, state: null, offset: 0, rtt: 1e9, timer: null, picked: null, sig: '', epoch: challengeViewEpoch};
    ws.onopen = () => { const me = liveProfile(); ws.send(JSON.stringify({t: 'hello', key: liveKey(), name: me.name, avatar: me.avatar})); livePing(l); };
    ws.onmessage = e => { if (live !== l) return; let m; try { m = JSON.parse(e.data); } catch { return; } liveMessage(l, m); };
    ws.onclose = e => { if (live !== l) return; live = null; clearInterval(l.timer); if (l.state?.phase === 'final') return; if (l.error) return liveFailed(l.error.text, l.error.code); liveFailed(e.code === 1006 && !l.state && mode === 'join' ? ch('الغرفة غير موجودة. تأكد من الرمز', 'Room not found. Check the code') : ch('انقطع الاتصال بالمنافسة', 'The match connection was lost')); };
    l.timer = setInterval(() => liveTick(l), 200);
  });
}
function livePing(l) { const c = Date.now(); try { l.ws.send(JSON.stringify({t: 'ping', c})); } catch {} }
function liveFailed(text, code = '') {
  if (view !== 'challenge') return;
  const root = challengeFrame(ch('تحدّي مصحفي', 'Mushafi Challenge'), '', 'challengeHome()');
  root.innerHTML = '<div class="lv lv-center"><div class="lv-big-emoji">' + (code === 'nomatch' ? '🔎' : '📡') + '</div><h2>' + lv(text) + '</h2>' +
    (code === 'nomatch' ? '<button type="button" class="lv-gold" onclick="liveStart(\'quick\')">' + ch('حاول مرة ثانية', 'Try again') + '</button><button type="button" class="lv-outline" onclick="liveFriends()">' + ch('العب مع أصدقائك', 'Play with friends') + '</button>' : '<button type="button" class="lv-gold" onclick="challengeHome()">' + ch('العودة', 'Back') + '</button>') + '</div>';
}
function liveLeave() { liveClose(); challengeHome(); }
function liveMessage(l, m) {
  if (m.t === 'pong') { const rtt = Date.now() - m.c; if (rtt < l.rtt) { l.rtt = rtt; l.offset = m.now + rtt / 2 - Date.now(); } if (!l.pings || l.pings < 3) { l.pings = (l.pings || 0) + 1; setTimeout(() => live === l && livePing(l), 300); } return; }
  if (m.t === 'error') { l.error = m; return; }
  if (m.t === 'notice') return showSmallNotice(m.text);
  if (m.t === 'react') return liveToast(l, m);
  if (m.t !== 'state') return;
  if (m.phase === 'final') liveLastFinal = m;
  if (l.rtt === 1e9) l.offset = m.now - Date.now();
  const prev = l.state; l.state = m;
  if (!prev || prev.phase !== m.phase || prev.q?.index !== m.q?.index) l.picked = m.q?.mine ?? null;
  if (prev && prev.phase !== m.phase && m.phase === 'reveal') liveBuzz(m.reveal.gain > 0 ? 'ok' : 'bad');
  liveRender(l);
}
const liveNow = l => Date.now() + l.offset;

/* ---------- Rendering ---------- */
function liveRender(l) {
  const s = l.state, root = document.getElementById('challenge-root');
  if (!root || view !== 'challenge') return;
  const sig = JSON.stringify([s.phase, s.q?.index, s.players.map(p => [p.id, p.score, p.answered, p.online, p.left]), s.host, s.startAt, l.picked, s.q?.answeredCount]);
  if (sig === l.sig) return; l.sig = sig;
  const head = document.querySelector('.ch-header h1'); if (head) head.textContent = s.quick ? ch('منافسة سريعة', 'Quick match') : ch('غرفة الأصدقاء', 'Friends’ room');
  root.innerHTML = '<div class="lv lv-live" data-phase="' + s.phase + '">' + ({lobby: liveLobby, countdown: liveCountdown, question: liveQuestion, reveal: liveReveal, final: liveFinal}[s.phase] || (() => ''))(s, l) + '</div><div class="lv-toasts" id="lv-toasts" aria-live="polite"></div>';
  liveTick(l);
}
function liveTick(l) {
  if (live === l && view !== 'challenge') return liveClose();
  const s = l.state; if (!s || live !== l) return; const now = liveNow(l);
  const set = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  if (s.phase === 'countdown') set('lv-count3', String(Math.max(1, Math.ceil((s.countdownTo - now) / 1000))));
  if (s.phase === 'lobby' && s.startAt) set('lv-starts', String(Math.max(0, Math.ceil((s.startAt - now) / 1000))));
  if (s.phase === 'question') {
    const left = Math.max(0, s.q.end - Math.max(now, s.q.at)), sec = Math.ceil(left / 1000), ring = document.getElementById('lv-ring');
    set('lv-sec', String(sec)); if (ring) { ring.style.setProperty('--p', String(Math.min(1, left / s.questionMs))); ring.dataset.urgent = String(sec <= 5); }
    const wait = now < s.q.at; document.querySelectorAll('.lv-opt').forEach(b => { b.disabled = wait || l.picked !== null || left <= 0; });
  }
  if (s.phase === 'reveal') set('lv-next', String(Math.max(0, Math.ceil((s.reveal.next - now) / 1000))));
}
function liveLobby(s) {
  const me = s.players.find(p => p.id === s.me), host = s.host === s.me, many = s.players.length >= 2;
  const people = '<div class="lv-people">' + s.players.map(p => '<div class="lv-person' + (p.id === s.host ? ' is-host' : '') + '">' + lvAvatar(p.avatar, 64) + '<span>' + lv(p.name) + '</span>' + (p.id === s.host && !s.quick ? '<small>' + ch('صاحب الغرفة', 'Host') + '</small>' : '') + '</div>').join('') + '</div>';
  if (s.quick) return '<div class="lv-center"><div class="lv-pulse">' + (me ? lvAvatar(me.avatar, 92) : '') + '</div><h2>' + (many ? ch('تبدأ المنافسة خلال', 'Starting in') + ' <b id="lv-starts" class="lv-gold-text"></b> ' + ch('ث', 's') : ch('نبحث عن منافسين…', 'Finding opponents…')) + '</h2><p class="lv-note">' + lvNum(s.players.length) + ' ' + ch('لاعبين في الغرفة', 'players in the room') + '</p></div>' + people;
  return '<div class="lv-code-card"><small>' + ch('رمز الغرفة', 'Room code') + '</small><bdi dir="ltr" class="lv-code">' + lv(s.code) + '</bdi><div class="lv-row"><button type="button" class="lv-outline" onclick="liveCopyCode()">' + ch('نسخ', 'Copy') + '</button><button type="button" class="lv-outline" onclick="liveShareCode()">' + ch('مشاركة', 'Share') + '</button></div></div>' +
    '<h3 class="lv-h3">' + ch('اللاعبون', 'Players') + ' <bdi dir="ltr">' + s.players.length + '/16</bdi></h3>' + people +
    (host ? '<button type="button" class="lv-gold" ' + (many ? '' : 'disabled') + ' onclick="liveSend({t:\'start\'})">' + (many ? ch('ابدأ المباراة', 'Start the match') : ch('بانتظار لاعب آخر…', 'Waiting for another player…')) + '</button>' : '<p class="lv-wait">' + ch('بانتظار صاحب الغرفة يبدأ المباراة…', 'Waiting for the host to start…') + '</p>');
}
function liveCountdown() { return '<div class="lv-center lv-cd"><p>' + ch('استعد! السؤال الأول بعد', 'Get ready! First question in') + '</p><div class="lv-cd-num" id="lv-count3">3</div></div>'; }
function liveProgress(s) { return '<div class="lv-prog">' + Array.from({length: s.total}, (_, i) => '<i class="' + (i < s.q.index ? 'd' : i === s.q.index ? 'c' : '') + '"></i>').join('') + '</div>'; }
function liveQuestion(s, l) {
  const online = s.players.filter(p => p.online && !p.left), answered = s.players.filter(p => p.answered);
  const letters = ch('أبجد', 'ABCD');
  return '<div class="lv-qhead"><div><b>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (s.q.index + 1) + '/' + s.total + '</bdi></b><small>● ' + lvNum(online.length) + ' ' + ch('يجاوبون الآن', 'playing now') + '</small></div><div class="lv-ring" id="lv-ring"><span id="lv-sec"></span></div></div>' + liveProgress(s) +
    '<div class="lv-qcard"><small>' + lv(chLabel(s.q.category)) + '</small><p>' + lv(s.q.text) + '</p></div>' +
    '<div class="lv-opts">' + s.q.options.map((o, i) => '<button type="button" class="lv-opt" aria-pressed="' + (l.picked === i) + '" onclick="liveAnswer(' + i + ')"><span class="lv-letter">' + letters[i] + '</span><span>' + lv(o) + '</span></button>').join('') + '</div>' +
    '<div class="lv-answered"><span class="lv-stack">' + answered.slice(0, 6).map(p => lvAvatar(p.avatar, 30)).join('') + '</span>' + ch('جاوب', 'Answered') + ' ' + lvNum(answered.length) + ' ' + ch('من', 'of') + ' ' + lvNum(online.length) + '</div>' +
    (l.picked !== null ? '<p class="lv-wait">' + ch('اخترت', 'You picked') + ' «' + lv(s.q.options[l.picked]) + '» · ' + ch('ننتظر الباقين…', 'waiting for the others…') + '</p>' : '');
}
function liveAnswer(i) {
  const l = live; if (!l || l.picked !== null || l.state?.phase !== 'question' || liveNow(l) < l.state.q.at) return;
  l.picked = i; liveSend({t: 'answer', qi: l.state.q.index, option: i}); liveBuzz('tap'); l.sig = ''; liveRender(l);
}
function liveBoard(s, withMove) {
  const top = s.players.slice(0, 5), me = s.players.find(p => p.id === s.me), rows = me && me.rank > 5 ? [...top, me] : top, before = withMove ? s.reveal.before : 0;
  return '<div class="lv-board">' + rows.map(p => { let mv = ''; if (p.id === s.me && before && before !== p.rank) mv = before > p.rank ? '<em class="up">▲ ' + (before - p.rank) + '</em>' : '<em class="dn">▼ ' + (p.rank - before) + '</em>'; return '<div class="lv-brow' + (p.id === s.me ? ' me' : '') + '"><span class="n">' + p.rank + '</span>' + lvAvatar(p.avatar, 34) + '<span class="nm">' + lv(p.name) + (p.id === s.me ? ' · ' + ch('أنت', 'you') : '') + '</span>' + mv + '<b>' + lvNum(p.score) + '</b></div>'; }).join('') + '</div>';
}
function liveReveal(s) {
  const r = s.reveal, total = Math.max(1, r.counts.reduce((a, b) => a + b, 0)), me = s.players.find(p => p.id === s.me), letters = ch('أبجد', 'ABCD');
  const card = r.gain > 0 ? '<div class="lv-points"><div><b dir="ltr">+' + r.gain + '</b><small>' + ch('إجابة صحيحة', 'Correct') + '</small></div>' + (me && me.streak >= 2 ? '<div><b>🔥 <bdi dir="ltr">×' + me.streak + '</bdi></b><small>' + ch('صحيحة متتالية', 'in a row') + '</small></div>' : '') + '</div>' : '<div class="lv-points miss"><div><b>' + (s.q.mine === undefined ? ch('فاتك الوقت', 'Time’s up') : ch('إجابة خاطئة', 'Not this time')) + '</b><small>' + ch('السؤال القادم فرصتك', 'The next one is yours') + '</small></div></div>';
  return '<div class="lv-qhead"><b>' + ch('نتيجة السؤال', 'Question') + ' <bdi dir="ltr">' + (s.q.index + 1) + '</bdi></b><small class="lv-gold-text">' + ch('التالي بعد', 'Next in') + ' <bdi id="lv-next" dir="ltr"></bdi> ' + ch('ث', 's') + '</small></div>' + card +
    '<div class="lv-opts">' + s.q.options.map((o, i) => { const pc = Math.round(100 * r.counts[i] / total); return '<div class="lv-opt is-result' + (i === r.correct ? ' ok' : i === s.q.mine ? ' bad' : '') + '"><i style="width:' + pc + '%"></i><span class="lv-letter">' + letters[i] + '</span><span>' + lv(o) + (i === r.correct ? ' ✓' : '') + '</span><small dir="ltr">' + pc + '%</small></div>'; }).join('') + '</div>' +
    (r.source ? '<p class="lv-src">' + lv(r.explanation) + ' · <bdi>' + lv(r.source) + '</bdi></p>' : '') + liveBoard(s, true) +
    '<div class="lv-reacts">' + LIVE_REACTIONS.map((x, i) => '<button type="button" onclick="liveReact(' + i + ')">' + ch(x[0], x[1]) + '</button>').join('') + '</div>';
}
function liveFinal(s) {
  const f = s.final, top = s.players.slice(0, 3), me = s.players.find(p => p.id === s.me);
  const pod = (p, h, big) => p ? '<div class="lv-pod' + (big ? ' first' : '') + '">' + lvAvatar(p.avatar, big ? 76 : 60) + '<span>' + lv(p.name) + '</span><div class="lv-block" style="height:' + h + 'px">' + p.rank + '</div></div>' : '<div class="lv-pod"></div>';
  const avg = f.stats && f.stats.avgMs ? (f.stats.avgMs / 1000).toFixed(1) : '–';
  return '<p class="lv-note lv-center-text">' + ch('مع', 'With') + ' ' + lvNum(s.players.length) + ' ' + ch('لاعبين', 'players') + (me ? ' · ' + ch('ترتيبك', 'your rank') + ' <bdi dir="ltr">' + me.rank + '</bdi>' : '') + '</p>' +
    '<div class="lv-podium">' + pod(top[1], 92, false) + pod(top[0], 128, true) + pod(top[2], 70, false) + '</div>' +
    (f.stats ? '<div class="lv-stats"><div><b><bdi dir="ltr">' + f.stats.correct + '/' + s.total + '</bdi></b><small>' + ch('صحيحة', 'correct') + '</small></div><div><b>' + lvNum(f.stats.score) + '</b><small>' + ch('نقطة', 'points') + '</small></div><div><b><bdi dir="ltr">' + avg + '</bdi> ' + ch('ث', 's') + '</b><small>' + ch('متوسط سرعتك', 'avg. speed') + '</small></div></div>' : '') +
    '<div class="lv-row"><button type="button" class="lv-gold" onclick="liveShareResult()">' + ch('شارك النتيجة', 'Share result') + '</button><button type="button" class="lv-outline" onclick="' + (s.quick ? 'liveStart(\'quick\')' : 'liveFriends()') + '">' + ch('مباراة جديدة', 'New match') + '</button></div>' +
    '<button type="button" class="lv-outline lv-wide" onclick="liveReview()">' + ch('راجع الإجابات مع المصادر', 'Review answers with sources') + '</button>';
}
function liveReview() {
  const s = live?.state || liveLastFinal; if (!s?.final) return; liveLastFinal = s;
  const root = document.getElementById('challenge-root'); if (!root) return;
  root.innerHTML = '<div class="lv">' + s.final.review.map(q => '<div class="lv-rev ' + (q.mine === q.correct ? 'ok' : 'bad') + '"><small>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (q.i + 1) + '</bdi> · ' + (q.mine === q.correct ? ch('صحيحة', 'correct') : q.mine < 0 ? ch('لم تجب', 'no answer') : ch('خاطئة', 'wrong')) + '</small><p>' + lv(q.text) + '</p><div class="lv-rev-a">✓ ' + lv(q.options[q.correct]) + '</div>' + (q.mine >= 0 && q.mine !== q.correct ? '<div class="lv-rev-m">✗ ' + lv(q.options[q.mine]) + '</div>' : '') + '<p class="lv-src">' + lv(q.explanation) + (q.source ? ' · <bdi>' + lv(q.source) + '</bdi>' : '') + '</p></div>').join('') +
    '<button type="button" class="lv-gold" onclick="challengeHome()">' + ch('العودة إلى التحدّي', 'Back to the challenge') + '</button></div>';
  window.scrollTo(0, 0);
}
let liveLastFinal = null;

/* ---------- Actions ---------- */
function liveSend(m) { try { live?.ws.send(JSON.stringify(m)); } catch {} }
function liveReact(i) { liveSend({t: 'react', r: i}); liveBuzz('tap'); }
function liveToast(l, m) {
  const p = l.state?.players.find(x => x.id === m.id), box = document.getElementById('lv-toasts'), x = LIVE_REACTIONS[m.r]; if (!p || !box || !x) return;
  const el = document.createElement('div'); el.className = 'lv-toast'; el.innerHTML = lvAvatar(p.avatar, 28) + '<span>' + lv(p.name) + ': <b>' + lv(ch(x[0], x[1])) + '</b></span>';
  box.appendChild(el); setTimeout(() => el.remove(), 2600); while (box.children.length > 3) box.firstChild.remove();
}
function liveBuzz(kind) { try { if (window.AndroidReader?.haptic) AndroidReader.haptic(kind); else navigator.vibrate?.(kind === 'bad' ? [40, 60, 40] : kind === 'ok' ? 30 : 12); } catch {} }
async function liveCopyCode() { const c = live?.state?.code; if (!c) return; try { if (window.AndroidReader?.copyText) AndroidReader.copyText(c); else await navigator.clipboard.writeText(c); showSmallNotice(ch('نُسخ رمز الغرفة', 'Room code copied')); } catch { showSmallNotice(ch('تعذر النسخ', 'Could not copy')); } }
function liveShareText(text) { try { if (window.AndroidReader?.shareText) return AndroidReader.shareText(text); if (navigator.share) return navigator.share({text}); navigator.clipboard?.writeText(text); showSmallNotice(ch('نُسخ النص', 'Copied')); } catch {} }
function liveShareCode() { const c = live?.state?.code; if (c) liveShareText(ch('تعال نتحدّى في «تحدّي مصحفي»! افتح التحدّي في تطبيق مصحفي واختر «العب مع أصدقائك» واكتب الرمز: ', 'Join my Mushafi Challenge room! Open the challenge in the Mushafi app, choose “Play with friends” and enter: ') + c + '\nhttps://mushafiapp.com'); }
function liveShareResult() {
  const s = live?.state || liveLastFinal; if (!s?.final?.stats) return; const me = s.players.find(p => p.id === s.me);
  liveShareText(ch('حصلت على المركز ', 'I finished #') + me.rank + ch(' من ', ' of ') + s.players.length + ch(' في «تحدّي مصحفي» بـ ', ' in the Mushafi Challenge with ') + s.final.stats.score.toLocaleString('en-US') + ch(' نقطة و', ' points and ') + s.final.stats.correct + '/' + s.total + ch(' إجابات صحيحة 🌟\nتحدّاني: https://mushafiapp.com', ' correct 🌟\nChallenge me: https://mushafiapp.com'));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && live?.ws.readyState === 1) livePing(live); });
