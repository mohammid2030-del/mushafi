'use strict';
/* «تحدّي مصحفي» v2: new home, player card (avatar + name) and live matches.
   Everyone in a room sees the same question at the same moment; the server keeps time and scores.
   No account needed: a random key stored on this device identifies the player inside a room. */
const LIVE_HOST = 'challenge.mushafi.workers.dev';
const LIVE_AVATAR_LIST = ['b-ghutra', 'g-white', 'b-shemagh', 'g-pink', 'b-kufi', 'g-teal', 'b-hair', 'g-purple', 'b-curly', 'g-mustard', 'b-cap', 'g-black', 'm-ghutra', 'm-glasses', 'm-dark', 'e-shemagh', 'e-ghutra', 'e-kufi'];
const LIVE_REACTIONS = [['ما شاء الله', 'Masha’Allah'], ['👏', '👏'], ['🔥', '🔥'], ['تبارك الله', 'Tabarak Allah']];
let live = null; // {ws, mode, state, offset, timer, picked, closing}
let liveSetupDraft = null, liveAfterProfile = null, lvSheetPick = '';

const lv = s => esc(String(s));
// Answer letters: أ ب ج د in Arabic, A B C D in every other language.
const lvLetters = () => typeof uiLocale === 'function' && uiLocale() !== 'ar' ? 'ABCD' : 'أبجد';
// A question the current language has no translation for (a newer or older server bank) stays wholly in Arabic:
// its options, explanation and review lines are not translated around it.
const lvWhole = text => typeof uiLocale === 'function' && uiLocale() !== 'ar' && typeof uiWhole === 'function' && !uiWhole(text) ? ' lang="ar" translate="no"' : '';
const lvNum = n => '<bdi dir="ltr">' + lv(Number(n).toLocaleString('en-US')) + '</bdi>';
const lvAvatar = (id, size, extra = '') => '<img class="lv-av" src="images/avatars/' + lv(id) + '.webp" alt="" width="' + size + '" height="' + size + '" style="width:' + size + 'px;height:' + size + 'px" ' + extra + '>';
function liveKey() { let k = localStorage.chLiveKey; if (!/^[a-f0-9]{48}$/.test(k || '')) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.chLiveKey = k; } return k; }
function liveProfile() { try { const p = JSON.parse(localStorage.chLiveProfile || 'null'); if (p && typeof p.name === 'string' && ['guest', ...LIVE_AVATAR_LIST].includes(p.avatar)) return p; } catch {} return null; }
/** A small flag for a country code (Israel is shown as Palestine). */
const lvFlag = cc => { cc = String(cc || '').toUpperCase(); if (cc === 'IL') cc = 'PS'; return /^[A-Z]{2}$/.test(cc) ? '<span class="lv-flag" aria-hidden="true">' + String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) + '</span>' : ''; };
const lvYou = () => '<span class="lv-you">' + ch('أنت', 'You') + '</span>';
/** Saves the player card on the server: the first name sticks for good, the picture can change, the country comes from the connection. */
async function lvProfileApi(extra) {
  const r = await fetch('https://' + LIVE_HOST + '/v2/profile', {method: 'POST', headers: {'content-type': 'text/plain'}, body: JSON.stringify({key: liveKey(), ...extra})});
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.name) throw Error(j.error || ch('تحتاج اتصالًا بالإنترنت', 'You need an internet connection'));
  const p = {name: j.name, avatar: j.avatar, cc: j.cc || '', reg: 1}; localStorage.chLiveProfile = JSON.stringify(p); return p;
}
/** Cards saved on this phone before names were fixed are registered quietly with the name they already have. */
function lvProfileSync() { const p = liveProfile(); if (p && !p.reg && navigator.onLine) lvProfileApi({name: p.name, avatar: p.avatar}).catch(() => {}); }

/* ---------- Going back: every page returns to the page it was opened from ---------- */
const LV_PAGES = {home: () => challengeHome(), profile: () => challengeProfile(), friends: () => liveFriends(), daily: () => challengeDaily(), board: () => lvDailyBoard(), review: () => lvDailyReviewV2()};
let lvNavStack = [], lvNavCur = 'home', lvNavReturning = false;
function lvGo(key) { if (lvNavCur && lvNavCur !== key) lvNavStack.push(lvNavCur); lvNavCur = key; LV_PAGES[key](); }
function lvBack() {
  if (document.querySelector('.lv-sheet-wrap')) return lvSheetClose();
  liveClose(); const prev = lvNavStack.pop();
  if (!prev) { lvNavCur = 'home'; return challengeOrigin === 'more' ? moreHome() : home(); }
  lvNavCur = prev; lvNavReturning = true; try { LV_PAGES[prev](); } finally { lvNavReturning = false; }
}
/** Re-shows the page that opened a match or a failed connection (home or «play with friends»). */
function lvShowCurrent() { (LV_PAGES[lvNavCur] || LV_PAGES.home)(); }
/** A tap that feels alive: ripple + press + a soft sound, then the page opens. */
function lvTap(el, fn) { lvAudioInit(); if (el) { el.classList.remove('press'); void el.offsetWidth; el.classList.add('press'); el.querySelector('.lv-cal')?.classList.add('flip'); } lvSound('pop', 0.6); setTimeout(fn, 230); }
function lvRipple(e) { const b = e.target.closest('.lv-mode,.lv-me,.lv-progress-card'); if (!b) return; const r = b.getBoundingClientRect(), d = document.createElement('i'); d.className = 'lv-rip'; d.style.left = (e.clientX - r.left) + 'px'; d.style.top = (e.clientY - r.top) + 'px'; b.appendChild(d); setTimeout(() => d.remove(), 650); }
const lvNativeBackBase = window.handleNativeBack;
window.handleNativeBack = function (...args) {
  if (view === 'challenge' && !activeSheet) {
    if (document.querySelector('.lv-sheet-wrap')) { lvSheetClose(); return true; }
    const go = {'lvBack()': lvBack, 'liveLeave()': liveLeave, 'liveCancelProfile()': liveCancelProfile, 'mjBack()': () => mjBack(), 'lvShowCurrent()': lvShowCurrent}[challengeBackAction];
    if (go) { go(); return true; }
  }
  return lvNativeBackBase.apply(this, args);
};
function liveNameOk(name) { const n = name.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\s+/g, ' ').trim(); return [...n].length >= 2 && [...n].length <= 16 && /^[\p{Script=Arabic}A-Za-z0-9 ._-]+$/u.test(n) ? n : null; }

/* ---------- Home ---------- */
const lvCalendar = (size = 30) => '<svg class="lv-cal" viewBox="0 0 48 48" width="' + size + '" height="' + size + '" aria-hidden="true"><rect x="7" y="10" width="34" height="31" rx="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M7 19h34" stroke="currentColor" stroke-width="2.6"/><path d="M16 6v8M32 6v8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><text x="24" y="35.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="currentColor">' + new Date().getDate() + '</text></svg>';
const lvRankTitle = level => level < 4 ? ch('مستكشف المعرفة', 'Knowledge explorer') : level < 9 ? ch('باحث في المعرفة', 'Knowledge seeker') : ch('متابع متمرس', 'Seasoned learner');
function lvUntilTomorrow() { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const t = Math.max(0, Math.floor((m - n) / 1000)); return [Math.floor(t / 3600), Math.floor(t % 3600 / 60), t % 60].map(x => String(x).padStart(2, '0')).join(':'); }
function lvDailyToday() { try { const r = JSON.parse(localStorage.chDailyResult || 'null'); return r && r.day === ChallengeCore.day() ? r : null; } catch { return null; } }
function lvHistory() { try { const h = JSON.parse(localStorage.chLiveHistory || '[]'); return Array.isArray(h) ? h : []; } catch { return []; } }
let lvClockTimer = null;
function lvClock() { clearInterval(lvClockTimer); lvClockTimer = setInterval(() => { const els = document.querySelectorAll('[data-until-tomorrow]'); if (!els.length || view !== 'challenge') return clearInterval(lvClockTimer); const t = lvUntilTomorrow(); els.forEach(e => e.textContent = t); if (t === '00:00:00') setTimeout(() => view === 'challenge' && document.querySelector('.lv-home') && challengeHome(), 1500); }, 1000); }
async function challengeHome() {
  liveClose(); if (typeof mjClose === 'function') mjClose(); lvNavStack = []; lvNavCur = 'home'; lvProfileSync();
  if (view !== 'challenge') challengeOrigin = view === 'more' ? 'more' : 'home';
  // first visit: the player card comes first (name and picture are optional), then the challenge home
  if (!liveProfile()) { liveAfterProfile = () => challengeHome(); return liveEditProfile(true); }
  if (view !== 'challenge') challengeOrigin = view === 'more' ? 'more' : 'home';
  const root = challengeFrame(ch('تحدّي مصحفي', 'Mushafi Challenge'), ch('نافس أصدقاءك على نفس السؤال في نفس اللحظة', 'Same question, same moment, together'), challengeOrigin === 'more' ? 'moreHome()' : 'home()');
  root.innerHTML = '<div class="ch-loading" role="status">' + ChallengeView.icon('spark') + ch('نجهّز تحدّيك…', 'Preparing your challenge…') + '</div>';
  let p = null, s = null; try { await challengeLoad(); p = challengeProgress(); s = ChallengeCore.stats(p, challengeBank); } catch {}
  if (!root.isConnected) return;
  const me = liveProfile(), today = p && p.daily[ChallengeCore.day()], res = lvDailyToday(), hist = lvHistory(), badges = s ? lvBadges(p, s, hist).filter(b => b.on).length : 0;
  const chev = '<span class="lv-chev">' + ChallengeView.icon('arrow') + '</span>';
  let k = 0; const enter = () => ' style="--i:' + (k++) + '"';
  const mode = (id, icon, title, sub, action, cls = '') => '<button type="button" class="lv-mode lv-in ' + cls + '" data-mode="' + id + '"' + enter() + ' onclick="lvTap(this,()=>' + action + ')"><span class="lv-mode-icon">' + icon + '</span><span class="lv-mode-text"><b>' + title + '</b><small>' + sub + '</small></span>' + chev + '</button>';
  root.innerHTML = '<div class="lv lv-home">' +
    '<button type="button" class="lv-me lv-in"' + enter() + ' onclick="lvTap(this,()=>liveEditProfile())">' + lvAvatar(me?.avatar || 'guest', 50, 'id="lv-me-av"') + '<span><b>' + (me ? lv(me.name) + lvFlag(me.cc) : ch('اختر شخصيتك واسمك', 'Pick your look and name')) + '</b><small>' + (me ? ch('غيّر صورتك', 'Change your picture') : ch('اختياري · تقدر تدخل باسم عشوائي', 'Optional · or play with a random name')) + '</small></span>' + chev + '</button>' +
    (today ? mode('daily', lvCalendar() + '<span class="lv-done-mark">✓</span>', ch('تحدّي اليوم', 'Daily challenge'), '<span class="lv-ok">' + ch('أكملته', 'Done') + (res ? ' · <bdi dir="ltr">' + res.correct + '/10</bdi>' : '') + ' · ' + ch('يتجدد بعد', 'new in') + ' <bdi dir="ltr" data-until-tomorrow>' + lvUntilTomorrow() + '</bdi></span>', "lvGo('daily')", 'is-done')
      : mode('daily', lvCalendar(), ch('تحدّي اليوم', 'Daily challenge'), ch('10 أسئلة جديدة كل يوم', '10 new questions every day'), "lvGo('daily')")) +
    mode('friends', '👥', ch('العب مع أصدقائك', 'Play with friends'), ch('أرسل الرمز وابدأوا مع بعض', 'Share a code and start together'), "lvGo('friends')") +
    mode('quick', '⚡', ch('منافسة سريعة', 'Quick match'), ch('منافسون خلال ثوانٍ · 10 أسئلة', 'Opponents in seconds · 10 questions'), "liveStart('quick')") +
    (typeof mjHomeCard === 'function' ? mjHomeCard(enter()) : '') +
    (s ? '<button type="button" class="lv-progress-card lv-in"' + enter() + ' onclick="lvTap(this,()=>lvGo(\'profile\'))"><span class="lv-lvl sm" style="--p:' + ((500 - s.next) / 500) + '"><span>' + s.level + '</span></span><span class="lv-mode-text"><b>' + ch('تقدّمي وإنجازاتي', 'Progress & achievements') + '</b><small>' + lvRankTitle(s.level) + ' · ' + badges + ' ' + ch('أوسمة', 'badges') + ' · ' + hist.length + ' ' + ch('مباراة', 'matches') + '</small></span>' + chev + '</button>' : '') +
    '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
  root.querySelector('.lv-home').addEventListener('pointerdown', lvRipple);
  if (today) lvClock();
}

/* ---------- Player card (optional: a random numbered name and the default look are fine) ---------- */
function liveEnsureProfile(next) { if (liveProfile()) return next(); liveAfterProfile = next; liveEditProfile(true); }
function liveEditProfile(first = false) {
  liveClose();
  if (liveProfile()) return lvAvatarSheet(); // the name is fixed once chosen: only the picture can change
  liveSetupDraft = liveSetupDraft || {name: '', avatar: ''};
  const root = challengeFrame(ch('أهلًا بك في التحدّي', 'Welcome to the challenge'), ch('اختر شخصيتك واسمك، أو ادخل باسم عشوائي', 'Pick a look and name, or play with a random name'), 'liveCancelProfile()');
  liveRenderProfile(root);
}
function liveRenderProfile(root = document.getElementById('challenge-root')) {
  if (!root) return; const d = liveSetupDraft;
  root.innerHTML = '<div class="lv lv-setup lv-enter">' +
    '<div class="lv-hero"><span class="lv-hero-ring"></span>' + lvAvatar(d.avatar || 'guest', 108, 'id="lv-hero-av"') + '<span class="lv-spark" id="lv-spark"></span></div>' +
    '<label class="lv-name"><span>' + ch('اسمك', 'Name') + '</span><input id="lv-name" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="' + ch('اكتب اسمك (اختياري)', 'Your name (optional)') + '" value="' + lv(d.name) + '" oninput="lvNameInput(this)"><bdi dir="ltr" id="lv-count">' + [...d.name].length + '/16</bdi></label>' +
    '<div class="lv-grid lv-grid6">' + LIVE_AVATAR_LIST.map((id, i) => '<button type="button" class="lv-pick" style="--i:' + i + '" aria-label="صورة رمزية ' + (i + 1) + '" aria-pressed="' + (d.avatar === id) + '" onclick="lvPickAvatar(\'' + id + '\',this)">' + lvAvatar(id, 52) + '</button>').join('') + '</div>' +
    '<div class="lv-lock"><span>🔒</span><span>' + ch('الاسم ما يتغير بعدين، تقدر تغيّر صورتك بس. وعلم دولتك يطلع جنب اسمك تلقائيًا.', 'Your name can’t be changed later, only your picture. Your country’s flag shows next to your name automatically.') + '</span></div>' +
    '<button type="button" class="lv-gold" id="lv-save" onclick="liveSaveProfile()">' + ch('ابدأ التحدّي', 'Start') + '</button>' +
    '<button type="button" class="lv-outline lv-wide" onclick="liveSaveProfile(true)">🎲 ' + ch('ادخل بدون صورة وباسم عشوائي', 'Play with no picture and a random name') + '</button>' +
    '<p class="ch-error" id="challenge-error" role="alert"></p></div>';
  liveSetupCheck(); lvSound('pop', 0.6);
}
function lvPickAvatar(id, el) {
  const d = liveSetupDraft; d.avatar = d.avatar === id ? '' : id;
  document.querySelectorAll('.lv-setup .lv-pick').forEach(b => b.setAttribute('aria-pressed', String(b === el && !!d.avatar)));
  const hero = document.getElementById('lv-hero-av'); if (hero) { hero.src = 'images/avatars/' + (d.avatar || 'guest') + '.webp'; hero.classList.remove('swap'); void hero.offsetWidth; hero.classList.add('swap'); }
  const sp = document.getElementById('lv-spark'); if (sp && d.avatar) { sp.classList.remove('go'); void sp.offsetWidth; sp.classList.add('go'); }
  lvAudioInit(); lvSound(d.avatar ? 'star1' : 'pop', 0.8); liveBuzz('tap');
}
function lvNameInput(el) { const v = el.value.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)); if (v !== el.value) el.value = v; liveSetupDraft.name = v; liveSetupCheck(); }
function liveSetupCheck() { const d = liveSetupDraft, c = document.getElementById('lv-count'), b = document.getElementById('lv-save'); if (c) c.textContent = [...d.name].length + '/16'; if (b) b.disabled = !!d.name.trim() && !liveNameOk(d.name); }
async function liveSaveProfile(random = false) {
  const d = liveSetupDraft, typed = random ? '' : (d.name || '').trim();
  const name = typed ? liveNameOk(typed) : null;
  if (typed && !name) return challengeError(Error(ch('اكتب اسمًا من 2 إلى 16 حرفًا (حروف وأرقام فقط)', 'Use 2–16 letters or numbers')));
  const btns = document.querySelectorAll('.lv-setup button'); btns.forEach(b => b.disabled = true);
  try { await lvProfileApi({name: name || '', avatar: random ? 'guest' : (d.avatar || 'guest')}); }
  catch (e) { btns.forEach(b => b.disabled = false); return challengeError(Error(navigator.onLine ? e.message : ch('تحتاج اتصالًا بالإنترنت لحفظ شخصيتك', 'You need an internet connection to save your player'))); }
  liveSetupDraft = null; lvConfetti(); lvSound('confetti'); liveBuzz('ok');
  const next = liveAfterProfile; liveAfterProfile = null; setTimeout(() => { if (view !== 'challenge') return; if (next) next(); else challengeHome(); }, 650);
}
function liveCancelProfile() { liveSetupDraft = null; liveAfterProfile = null; lvBack(); }

/* ---------- Change picture (name stays) ---------- */
function lvAvatarSheet() {
  const p = liveProfile(); if (!p) return liveEditProfile(true);
  document.querySelector('.lv-sheet-wrap')?.remove(); lvSheetPick = p.avatar === 'guest' ? '' : p.avatar;
  const w = document.createElement('div'); w.className = 'lv-sheet-wrap';
  w.innerHTML = '<div class="lv-sheet" role="dialog" aria-modal="true" aria-label="' + ch('غيّر صورتك', 'Change your picture') + '"><i class="lv-grab"></i><h3>' + ch('غيّر صورتك', 'Change your picture') + '</h3>' +
    '<div class="lv-lockname"><span>🔒</span><b>' + lv(p.name) + '</b>' + lvFlag(p.cc) + '<small>' + ch('الاسم ثابت', 'Name is fixed') + '</small></div>' +
    '<div class="lv-grid lv-grid6">' + LIVE_AVATAR_LIST.map((id, i) => '<button type="button" class="lv-pick" style="--i:' + i + '" aria-pressed="' + (lvSheetPick === id) + '" onclick="lvSheetChoose(\'' + id + '\',this)">' + lvAvatar(id, 50) + '</button>').join('') + '</div>' +
    '<button type="button" class="lv-gold" id="lv-sheet-save" onclick="lvSheetSave()">' + ch('حفظ الصورة', 'Save picture') + '</button><p class="ch-error" id="lv-sheet-err" role="alert"></p></div>';
  w.addEventListener('click', e => { if (e.target === w) lvSheetClose(); });
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('up')); lvSound('pop', 0.7);
}
function lvSheetChoose(id, el) { lvSheetPick = lvSheetPick === id ? '' : id; document.querySelectorAll('.lv-sheet .lv-pick').forEach(b => b.setAttribute('aria-pressed', String(b === el && !!lvSheetPick))); lvSound(lvSheetPick ? 'star1' : 'pop', 0.8); liveBuzz('tap'); }
function lvSheetClose() { const w = document.querySelector('.lv-sheet-wrap'); if (!w) return; w.classList.remove('up'); setTimeout(() => w.remove(), 260); }
async function lvSheetSave() {
  const btn = document.getElementById('lv-sheet-save'), err = document.getElementById('lv-sheet-err'); if (btn) btn.disabled = true;
  try {
    const p = await lvProfileApi({avatar: lvSheetPick || 'guest'}); lvSheetClose();
    const av = document.getElementById('lv-me-av'); if (av) { av.src = 'images/avatars/' + p.avatar + '.webp'; av.classList.remove('swap'); void av.offsetWidth; av.classList.add('swap'); }
    lvSound('rank'); liveBuzz('ok'); showSmallNotice(ch('تم تحديث صورتك، وبتظهر في متصدرو اليوم', 'Picture updated, it now shows in today’s leaders'));
  } catch (e) { if (btn) btn.disabled = false; if (err) err.textContent = navigator.onLine ? e.message : ch('تحتاج اتصالًا بالإنترنت لتغيير صورتك', 'You need an internet connection to change your picture'); }
}

/* ---------- Friends: create or join ---------- */
function liveFriends() {
  liveEnsureProfile(() => {
    liveClose();
    const root = challengeFrame(ch('العب مع أصدقائك', 'Play with friends'), ch('غرفة برمز، وتبدأون مع بعض', 'A room code, and you start together'), 'lvBack()');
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
  const root = challengeFrame(ch('تحدّي مصحفي', 'Mushafi Challenge'), '', 'liveLeave()');
  root.innerHTML = '<div class="lv lv-center"><div class="lv-big-emoji">' + (code === 'nomatch' ? '🔎' : '📡') + '</div><h2>' + lv(text) + '</h2>' +
    (code === 'nomatch' ? '<button type="button" class="lv-gold" onclick="liveStart(\'quick\')">' + ch('حاول مرة ثانية', 'Try again') + '</button><button type="button" class="lv-outline" onclick="lvGo(\'friends\')">' + ch('العب مع أصدقائك', 'Play with friends') + '</button>' : '<button type="button" class="lv-gold" onclick="liveLeave()">' + ch('العودة', 'Back') + '</button>') + '</div>';
}
function liveLeave() { liveClose(); lvShowCurrent(); }
function liveMessage(l, m) {
  if (m.t === 'pong') { const rtt = Date.now() - m.c; if (rtt < l.rtt) { l.rtt = rtt; l.offset = m.now + rtt / 2 - Date.now(); } if (!l.pings || l.pings < 3) { l.pings = (l.pings || 0) + 1; setTimeout(() => live === l && livePing(l), 300); } return; }
  if (m.t === 'error') { l.error = m; return; }
  if (m.t === 'notice') return showSmallNotice(m.text);
  if (m.t === 'react') return liveToast(l, m);
  if (m.t !== 'state') return;
  if (m.phase === 'final') { liveLastFinal = m; lvRecordMatch(m); }
  if (l.rtt === 1e9) l.offset = m.now - Date.now();
  const prev = l.state; l.state = m;
  if (!prev || prev.q?.index !== m.q?.index) { l.picked = m.q?.mine ?? null; l.pickedMs = null; } else if (prev.phase !== m.phase && m.phase === 'question') { l.picked = m.q?.mine ?? null; }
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
  const phaseChanged = root.dataset.phase !== s.phase + (s.q?.index ?? '');
  const prevAnswered = Number(root.dataset.answered || 0), nowAnswered = s.phase === 'question' ? s.players.filter(p => p.answered).length : 0;
  root.dataset.phase = s.phase + (s.q?.index ?? ''); root.dataset.answered = nowAnswered;
  root.innerHTML = '<div class="lv lv-live" data-phase="' + s.phase + '">' + ({lobby: liveLobby, countdown: liveCountdown, question: liveQuestion, reveal: liveReveal, final: liveFinal}[s.phase] || (() => ''))(s, l) + '</div><div class="lv-toasts" id="lv-toasts" aria-live="polite"></div>';
  const mark = document.querySelector('.ch-header-mark'); if (mark && !mark.querySelector('.lv-sound')) mark.innerHTML = '<button type="button" class="lv-sound" id="lv-sound" onclick="liveToggleSound()" aria-label="' + ch('الصوت', 'Sound') + '">' + (lvSoundOn() ? '🔊' : '🔇') + '</button>';
  if (s.phase === 'question' && !phaseChanged && nowAnswered > prevAnswered) lvSound('pop');
  if (s.phase === 'reveal' && phaseChanged) lvAnimateReveal(root);
  else if (s.phase === 'reveal') { const b = root.querySelector('.lv-reveal'); if (b) { b.classList.add('go', 'rank-in', 'static'); b.querySelectorAll('.lv-star:not(.off)').forEach(x => x.classList.add('in')); b.querySelectorAll('.lv-chip,.lv-streak').forEach(x => x.classList.add('in')); b.querySelectorAll('.lv-segs i[data-on=true]').forEach(x => x.classList.add('on')); b.querySelectorAll('.lv-opt i[data-w]').forEach(i => i.style.width = i.dataset.w + '%'); const pt = b.querySelector('#lv-pts'); if (pt) pt.textContent = '+' + Number(pt.dataset.to).toLocaleString('en-US'); const rs = b.querySelector('#lv-rank-s'); if (rs) rs.textContent = Number(rs.dataset.to).toLocaleString('en-US'); } }
  liveTick(l);
}
function liveTick(l) {
  if (live === l && view !== 'challenge') return liveClose();
  const s = l.state; if (!s || live !== l) return; const now = liveNow(l);
  const set = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  if (s.phase === 'countdown') { const c = String(Math.max(1, Math.ceil((s.countdownTo - now) / 1000))); if (document.getElementById('lv-count3')?.textContent !== c) lvSound('tick5'); set('lv-count3', c); }
  if (s.phase === 'lobby' && s.startAt) set('lv-starts', String(Math.max(0, Math.ceil((s.startAt - now) / 1000))));
  if (s.phase === 'question') {
    const left = Math.max(0, s.q.end - Math.max(now, s.q.at)), sec = Math.ceil(left / 1000), ring = document.getElementById('lv-ring'), frac = Math.min(1, left / s.questionMs);
    set('lv-sec', String(sec)); if (ring) { ring.style.setProperty('--p', String(frac)); ring.dataset.urgent = String(sec <= 5); }
    const tf = document.getElementById('lv-tfill'), tb = document.getElementById('lv-tbar'); if (tf) tf.style.width = (frac * 100) + '%'; if (tb) tb.classList.toggle('urgent', sec <= 5);
    if (now >= s.q.at && left > 0 && l.lastTick !== s.q.index + ':' + sec) { const first = l.lastTick === undefined || !String(l.lastTick).startsWith(s.q.index + ':'); l.lastTick = s.q.index + ':' + sec; if (!first && l.picked === null) lvSound(sec <= 5 ? 'tick5' : 'tick', sec <= 5 ? 1 : 0.6); }
    const wait = now < s.q.at; document.querySelectorAll('.lv-opt').forEach(b => { b.disabled = wait || l.picked !== null || left <= 0; });
    lvReading(wait, wait ? (s.q.at - now) / (s.readMs || 3000) : 0);
  }
  if (s.phase === 'reveal') set('lv-next', String(Math.max(0, Math.ceil((s.reveal.next - now) / 1000))));
}
function liveLobby(s) {
  const me = s.players.find(p => p.id === s.me), host = s.host === s.me, many = s.players.length >= 2;
  const people = '<div class="lv-people">' + s.players.map(p => '<div class="lv-person' + (p.id === s.host ? ' is-host' : '') + '">' + lvAvatar(p.avatar, 64) + '<span>' + lv(p.name) + lvFlag(p.cc) + '</span>' + (p.id === s.host && !s.quick ? '<small>' + ch('صاحب الغرفة', 'Host') + '</small>' : '') + '</div>').join('') + '</div>';
  if (s.quick) return '<div class="lv-center"><div class="lv-pulse">' + (me ? lvAvatar(me.avatar, 92) : '') + '</div><h2>' + (many ? ch('تبدأ المنافسة خلال', 'Starting in') + ' <b id="lv-starts" class="lv-gold-text"></b> ' + ch('ث', 's') : ch('نبحث عن منافسين…', 'Finding opponents…')) + '</h2><p class="lv-note">' + lvNum(s.players.length) + ' ' + ch('لاعبين في الغرفة', 'players in the room') + '</p></div>' + people;
  return '<div class="lv-code-card"><small>' + ch('رمز الغرفة', 'Room code') + '</small><bdi dir="ltr" class="lv-code">' + lv(s.code) + '</bdi><div class="lv-row"><button type="button" class="lv-outline" onclick="liveCopyCode()">' + ch('نسخ', 'Copy') + '</button><button type="button" class="lv-outline" onclick="liveShareCode()">' + ch('مشاركة', 'Share') + '</button></div></div>' +
    '<h3 class="lv-h3">' + ch('اللاعبون', 'Players') + ' <bdi dir="ltr">' + s.players.length + '/16</bdi></h3>' + people +
    (host ? '<button type="button" class="lv-gold" ' + (many ? '' : 'disabled') + ' onclick="liveSend({t:\'start\'})">' + (many ? ch('ابدأ المباراة', 'Start the match') : ch('بانتظار لاعب آخر…', 'Waiting for another player…')) + '</button>' : '<p class="lv-wait">' + ch('بانتظار صاحب الغرفة يبدأ المباراة…', 'Waiting for the host to start…') + '</p>');
}
function liveCountdown() { return '<div class="lv-center lv-cd"><p>' + ch('استعد! السؤال الأول بعد', 'Get ready! First question in') + '</p><div class="lv-cd-num" id="lv-count3">3</div></div>'; }
function liveProgress(s) { return '<div class="lv-prog">' + Array.from({length: s.total}, (_, i) => '<i class="' + (i < s.q.index ? 'd' : i === s.q.index ? 'c' : '') + '"></i>').join('') + '</div>'; }
const lvStars = ms => ms < 8000 ? 3 : ms < 18000 ? 2 : 1;
const lvStarRow = n => '⭐'.repeat(n);
function liveQuestion(s, l) {
  const online = s.players.filter(p => p.online && !p.left), answered = s.players.filter(p => p.answered), letters = lvLetters();
  const note = l.picked !== null ? ch('لو كانت صح:', 'If it’s right:') + ' <span class="lv-note-stars">' + lvStarRow(lvStars(l.pickedMs || 0)) + '</span>' : '⭐⭐⭐ ' + ch('أقل من 8 ث', 'under 8 s') + ' · ⭐⭐ ' + ch('أقل من 18 ث', 'under 18 s') + ' · ⭐ ' + ch('بعدها', 'later');
  return '<div class="lv-top"><b>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (s.q.index + 1) + '/' + s.total + '</bdi></b><span class="lv-who"><span class="lv-stack">' + answered.slice(-5).map(p => lvAvatar(p.avatar, 26)).join('') + '</span>' + ch('جاوب', 'Answered') + ' <bdi dir="ltr">' + answered.length + '</bdi> ' + ch('من', 'of') + ' <bdi dir="ltr">' + online.length + '</bdi></span></div>' +
    '<div class="lv-tbar" id="lv-tbar"><i id="lv-tfill"></i></div>' + liveProgress(s) +
    '<div class="lv-qcard"><div class="lv-ring" id="lv-ring"><span id="lv-sec"></span></div><small>' + lv(chLabel(s.q.category)) + '</small><p>' + lv(s.q.text) + '</p></div>' +
    '<div class="lv-read" id="lv-read"><span>📖 ' + ch('اقرأ السؤال… الخيارات تظهر بعد لحظات', 'Read the question… choices appear in a moment') + '</span><i id="lv-readbar"></i></div><div class="lv-opts' + (l.picked !== null ? ' locked' : '') + '" id="lv-lopts"' + lvWhole(s.q.text) + '>' + s.q.options.map((o, i) => '<button type="button" class="lv-opt' + (l.picked === i ? ' lock' : '') + '" aria-pressed="' + (l.picked === i) + '" onclick="liveAnswer(' + i + ',this)"><span class="lv-letter">' + letters[i] + '</span><span class="lv-otext">' + lv(o) + '</span>' + (l.picked === i ? '<span class="lv-tail lv-gold-text">✦ ' + ch('تم القفل', 'Locked in') + '</span>' : '') + '</button>').join('') + '</div>' +
    '<p class="lv-star-note">' + note + '</p>';
}
function lvReading(on, frac) { const r = document.getElementById('lv-read'), o = document.getElementById('lv-lopts') || document.getElementById('lv-dopts'); if (r) { r.classList.toggle('on', on); const b = document.getElementById('lv-readbar'); if (b) b.style.width = (Math.max(0, Math.min(1, frac)) * 100) + '%'; } if (o) { if (o.classList.contains('reading') && !on) { lvSound('pop'); } o.classList.toggle('reading', on); } }
function liveAnswer(i, el) {
  const l = live; if (!l || l.picked !== null || l.state?.phase !== 'question' || liveNow(l) < l.state.q.at) return;
  l.picked = i; l.pickedMs = liveNow(l) - l.state.q.at; liveSend({t: 'answer', qi: l.state.q.index, option: i}); liveBuzz('tap'); lvSound('lock');
  if (el) { el.classList.add('press'); setTimeout(() => { l.sig = ''; liveRender(l); }, 110); } else { l.sig = ''; liveRender(l); }
}

const lvOrdinal = n => uiLocale() === 'en' ? '#' + n : (['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'][n - 1] || '#' + n);
function liveReveal(s, l) {
  const r = s.reveal, total = Math.max(1, r.counts.reduce((a, b) => a + b, 0)), me = s.players.find(p => p.id === s.me), letters = lvLetters(), ok = r.gain > 0, mine = s.q.mine;
  const pcs = r.counts.map(c => Math.round(100 * c / total));
  const opts = '<div class="lv-opts revealed"' + lvWhole(s.q.text) + '>' + s.q.options.map((o, i) => '<div class="lv-opt is-result' + (i === r.correct ? ' ok' : i === mine ? ' bad' : '') + '"><i data-w="' + pcs[i] + '"></i><span class="lv-letter">' + letters[i] + '</span><span class="lv-otext">' + lv(o) + '</span><small dir="ltr">' + pcs[i] + '%' + (i === r.correct ? ' ✓' : '') + '</small></div>').join('') + '</div>';
  const streak = me?.streak || 0, bonus = ok ? 20 * Math.max(0, Math.min(streak, 4) - 1) : 0, speed = ok ? r.gain - 100 - bonus : 0, nextBonus = 20 * Math.max(0, Math.min(streak + 1, 4) - 1);
  const stars = ok ? lvStars(l.pickedMs ?? 30000) : 0, secs = l.pickedMs != null ? (l.pickedMs / 1000).toFixed(1) : '';
  const rankMove = me && r.before && r.before !== me.rank ? (r.before > me.rank ? '<em class="up">▲ ' + (r.before - me.rank) + '</em>' : '<em class="dn">▼ ' + (me.rank - r.before) + '</em>') : '';
  const cele = ok ? '<div class="lv-cele"><div class="lv-yes">' + ch('صح!', 'Correct!') + ' 🎉</div><div class="lv-stars">' + [0, 1, 2].map(i => '<span class="lv-star' + (i === 1 ? ' mid' : '') + (i < stars ? '' : ' off') + '" data-i="' + i + '">⭐</span>').join('') + '</div>' +
      '<div class="lv-pts" id="lv-pts" data-to="' + r.gain + '" dir="ltr">+0</div>' +
      '<div class="lv-chips"><span class="lv-chip c1">✓ ' + ch('إجابة صحيحة', 'Correct') + ' <b dir="ltr">+100</b></span>' + (speed > 0 ? '<span class="lv-chip c2">⚡ ' + ch('سرعة', 'Speed') + (secs ? ' <bdi dir="ltr">' + secs + '</bdi> ' + ch('ث', 's') : '') + ' <b dir="ltr">+' + speed + '</b></span>' : '') + (bonus ? '<span class="lv-chip c3">🔥 ' + ch('سلسلة', 'Streak') + ' <bdi dir="ltr">×' + streak + '</bdi> <b dir="ltr">+' + bonus + '</b></span>' : '') + '</div>' +
      (streak >= 2 ? '<div class="lv-streak"><span class="lv-fire">🔥</span><span><b>' + ch('سلسلة', 'Streak of') + ' <bdi dir="ltr">' + streak + '</bdi> ' + ch('صحيحة!', 'in a row!') + '</b><small>' + ch('جاوب السؤال الجاي صح وتاخذ', 'Get the next one right for') + ' <em dir="ltr">+' + nextBonus + '</em></small></span><span class="lv-segs">' + [0, 1, 2, 3].map(i => '<i data-on="' + (i < Math.min(streak, 4)) + '"></i>').join('') + '</span></div>' : '') + '</div>'
    : '<div class="lv-cele miss"><div class="lv-yes miss">' + (mine === undefined ? ch('فاتك الوقت', 'Time’s up') + ' ⏱' : ch('قريبة!', 'So close!')) + '</div><p class="lv-miss-sub">' + ch('السؤال الجاي لك 💪', 'The next one is yours 💪') + '</p></div>';
  return '<div class="lv-reveal' + (ok ? ' win' : ' lose') + '">' + cele + opts +
    (r.source ? '<p class="lv-src"' + lvWhole(s.q.text) + '><span>' + lv(r.explanation) + '</span> · <bdi>' + lv(r.source) + '</bdi></p>' : '') +
    (me ? '<div class="lv-rankbar">' + lvAvatar(me.avatar, 40) + '<span class="lv-rank-t">' + ch('ترتيبك', 'Your rank') + ' <b class="lv-gold-text">' + lvOrdinal(me.rank) + '</b> ' + rankMove + '</span><b class="lv-rank-s" id="lv-rank-s" data-to="' + me.score + '" data-from="' + (me.score - r.gain) + '" dir="ltr">' + (me.score - r.gain).toLocaleString('en-US') + '</b></div>' : '') +
    '<div class="lv-reacts">' + LIVE_REACTIONS.map((x, i) => '<button type="button" onclick="liveReact(' + i + ')">' + ch(x[0], x[1]) + '</button>').join('') + '</div>' +
    '<p class="lv-next-line">' + ch('السؤال التالي بعد', 'Next question in') + ' <bdi id="lv-next" dir="ltr"></bdi> ' + ch('ث', 's') + '</p></div>';
}
/* reveal choreography: bars → (correct) stars one by one, points count up, chips, streak, rank */
function lvAnimateReveal(root) {
  const box = root.querySelector('.lv-reveal'); if (!box) return;
  const t = (ms, f) => setTimeout(() => box.isConnected && f(), ms), win = box.classList.contains('win');
  t(60, () => box.querySelectorAll('.lv-opt i[data-w]').forEach(i => i.style.width = i.dataset.w + '%'));
  if (!win) { lvSound('wrong'); liveBuzz('bad'); box.querySelector('.lv-opt.bad')?.classList.add('shake'); t(300, () => box.classList.add('go')); t(900, () => { box.classList.add('rank-in'); lvCount(box.querySelector('#lv-rank-s')); }); return; }
  lvSound('correct'); liveBuzz('ok');
  t(250, () => { box.classList.add('go'); lvConfetti(); lvSound('confetti'); });
  const stars = [...box.querySelectorAll('.lv-star:not(.off)')];
  stars.forEach((st, k) => t(650 + k * 280, () => { st.classList.add('in'); lvSound('star' + k); }));
  const base = 650 + stars.length * 280 + 100, pts = box.querySelector('#lv-pts'), chips = [...box.querySelectorAll('.lv-chip')];
  const vals = [100]; chips.slice(1).forEach(c => vals.push(vals.at(-1) + Number(c.querySelector('b').textContent.replace(/\D/g, ''))));
  chips.forEach((c, k) => t(base + k * 420, () => { c.classList.add('in'); lvSound('chip'); lvCount(pts, k ? vals[k - 1] : 0, vals[k], 380, true); }));
  const after = base + chips.length * 420 + 120;
  t(after, () => { pts?.classList.add('bump'); lvSound('total'); });
  const sk = box.querySelector('.lv-streak');
  if (sk) { t(after + 250, () => { sk.classList.add('in'); lvSound('fire'); }); sk.querySelectorAll('.lv-segs i[data-on=true]').forEach((i, k) => t(after + 450 + k * 150, () => { i.classList.add('on'); lvSound('seg'); })); }
  t(after + (sk ? 1000 : 400), () => { box.classList.add('rank-in'); lvSound('rank'); lvCount(box.querySelector('#lv-rank-s')); });
}
function lvCount(el, from, to, ms = 700, plus = false) {
  if (!el) return; from = from ?? Number(el.dataset.from || 0); to = to ?? Number(el.dataset.to || 0);
  const t0 = performance.now(); let last = 0;
  const f = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / ms), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); el.textContent = (plus ? '+' : '') + v.toLocaleString('en-US'); if (t - last > 60 && p < 1) { last = t; lvSound('coin', 0.5); } if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function lvConfetti() {
  const c = document.createElement('div'); c.className = 'lv-confetti'; const cols = ['#ead39f', '#9ff0b8', '#ff9a5c', '#e889a8', '#8fb7ff', '#ffffff'];
  for (let i = 0; i < 60; i++) { const d = document.createElement('i'); d.style.left = Math.random() * 100 + '%'; d.style.background = cols[i % cols.length]; d.style.animationDuration = (1.8 + Math.random() * 1.6) + 's'; d.style.animationDelay = Math.random() * .5 + 's'; d.style.transform = 'rotate(' + Math.random() * 360 + 'deg)'; c.appendChild(d); }
  document.body.appendChild(c); setTimeout(() => c.remove(), 4200);
}
/* sounds: short original effects, played with Web Audio; the player can mute them */
const LV_SOUNDS = ['tick', 'tick5', 'pop', 'lock', 'correct', 'star0', 'star1', 'star2', 'coin', 'chip', 'total', 'fire', 'seg', 'rank', 'confetti', 'wrong'];
let lvAudio = null, lvBuffers = {};
const lvSoundOn = () => localStorage.chSound !== 'off';
function lvAudioInit() {
  if (lvAudio || !window.AudioContext && !window.webkitAudioContext) return;
  try { lvAudio = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  LV_SOUNDS.forEach(n => fetch('sounds/challenge/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => lvAudio.decodeAudioData(b)).then(buf => lvBuffers[n] = buf).catch(() => {}));
}
function lvSound(name, vol = 1) {
  if (!lvSoundOn()) return; lvAudioInit(); const buf = lvBuffers[name]; if (!lvAudio || !buf) return;
  try { if (lvAudio.state === 'suspended') lvAudio.resume(); const src = lvAudio.createBufferSource(), g = lvAudio.createGain(); g.gain.value = 0.7 * vol; src.buffer = buf; src.connect(g).connect(lvAudio.destination); src.start(); } catch {}
}
function liveToggleSound() { localStorage.chSound = lvSoundOn() ? 'off' : 'on'; lvAudioInit(); const b = document.getElementById('lv-sound'); if (b) b.textContent = lvSoundOn() ? '🔊' : '🔇'; if (lvSoundOn()) lvSound('pop'); }
function liveFinal(s) {
  const f = s.final, top = s.players.slice(0, 3), me = s.players.find(p => p.id === s.me);
  const pod = (p, h, big) => p ? '<div class="lv-pod' + (big ? ' first' : '') + '">' + lvAvatar(p.avatar, big ? 76 : 60) + '<span>' + lv(p.name) + lvFlag(p.cc) + '</span><div class="lv-block" style="height:' + h + 'px">' + p.rank + '</div></div>' : '<div class="lv-pod"></div>';
  const avg = f.stats && f.stats.avgMs ? (f.stats.avgMs / 1000).toFixed(1) : '–';
  return '<p class="lv-note lv-center-text">' + ch('مع', 'With') + ' ' + lvNum(s.players.length) + ' ' + ch('لاعبين', 'players') + (me ? ' · ' + ch('ترتيبك', 'your rank') + ' <bdi dir="ltr">' + me.rank + '</bdi>' : '') + '</p>' +
    '<div class="lv-podium">' + pod(top[1], 92, false) + pod(top[0], 128, true) + pod(top[2], 70, false) + '</div>' +
    (f.stats ? '<div class="lv-stats"><div><b><bdi dir="ltr">' + f.stats.correct + '/' + s.total + '</bdi></b><small>' + ch('صحيحة', 'correct') + '</small></div><div><b>' + lvNum(f.stats.score) + '</b><small>' + ch('نقطة', 'points') + '</small></div><div><b><bdi dir="ltr">' + avg + '</bdi> ' + ch('ث', 's') + '</b><small>' + ch('متوسط سرعتك', 'avg. speed') + '</small></div></div>' : '') +
    '<div class="lv-row"><button type="button" class="lv-gold" onclick="liveShareResult()">' + ch('شارك نتيجتك', 'Share result') + '</button><button type="button" class="lv-outline" onclick="' + (s.quick ? 'liveStart(\'quick\')' : 'liveFriends()') + '">' + ch('مباراة جديدة', 'New match') + '</button></div>' +
    '<button type="button" class="lv-outline lv-wide" onclick="liveReview()">' + ch('راجع الإجابات مع المصادر', 'Review answers with sources') + '</button>';
}
function liveReview() {
  const s = live?.state || liveLastFinal; if (!s?.final) return; liveLastFinal = s;
  const root = document.getElementById('challenge-root'); if (!root) return;
  root.innerHTML = '<div class="lv">' + s.final.review.map(q => '<div class="lv-rev ' + (q.mine === q.correct ? 'ok' : 'bad') + '"><small>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (q.i + 1) + '</bdi> · ' + (q.mine === q.correct ? ch('صحيحة', 'correct') : q.mine < 0 ? ch('لم تجب', 'no answer') : ch('خاطئة', 'wrong')) + '</small><p>' + lv(q.text) + '</p><div class="lv-rev-a"' + lvWhole(q.text) + '>✓ <span class="lv-ox">' + lv(q.options[q.correct]) + '</span></div>' + (q.mine >= 0 && q.mine !== q.correct ? '<div class="lv-rev-m"' + lvWhole(q.text) + '>✗ <span class="lv-ox">' + lv(q.options[q.mine]) + '</span></div>' : '') + '<p class="lv-src"' + lvWhole(q.text) + '><span>' + lv(q.explanation) + '</span>' + (q.source ? ' · <bdi>' + lv(q.source) + '</bdi>' : '') + '</p></div>').join('') +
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
function liveBuzz(kind) { try { if (window.AndroidReader?.haptic) { AndroidReader.haptic(kind === 'tap' ? 0 : 1); if (kind === 'bad') setTimeout(() => AndroidReader.haptic(1), 140); } else navigator.vibrate?.(kind === 'bad' ? [40, 60, 40] : kind === 'ok' ? 30 : 12); } catch {} }
async function liveCopyCode() { const c = live?.state?.code; if (!c) return; try { if (window.AndroidReader?.copyText) AndroidReader.copyText(c); else await navigator.clipboard.writeText(c); showSmallNotice(ch('نُسخ رمز الغرفة', 'Room code copied')); } catch { showSmallNotice(ch('تعذر النسخ', 'Could not copy')); } }
function liveShareText(text) { try { if (window.AndroidReader?.shareText) return AndroidReader.shareText(text); if (navigator.share) return navigator.share({text}); navigator.clipboard?.writeText(text); showSmallNotice(ch('نُسخ النص', 'Copied')); } catch {} }
function liveShareCode() { const c = live?.state?.code; if (c) liveShareText(ch('تعال نتحدّى في «تحدّي مصحفي»! افتح التحدّي في تطبيق مصحفي واختر «العب مع أصدقائك» واكتب الرمز: ', 'Join my Mushafi Challenge room! Open the challenge in the Mushafi app, choose “Play with friends” and enter: ') + c + '\nhttps://mushafiapp.com'); }
function liveShareResult() {
  const s = live?.state || liveLastFinal; if (!s?.final?.stats) return; liveLastFinal = s;
  if (typeof lvShareSheet === 'function') { const d = csLiveData(s); if (d) { challengeLoad().catch(() => {}).finally(() => lvShareSheet(d)); return; } }
  const me = s.players.find(p => p.id === s.me);
  liveShareText(ch('حصلت على المركز ', 'I finished #') + me.rank + ch(' من ', ' of ') + s.players.length + ch(' في «تحدّي مصحفي» بـ ', ' in the Mushafi Challenge with ') + s.final.stats.score.toLocaleString('en-US') + ch(' نقطة', ' points') + ' 🌟\nhttps://mushafiapp.com');
}
document.addEventListener('pointerdown', () => { if (view === 'challenge') lvAudioInit(); }, {passive: true});
document.addEventListener('visibilitychange', () => { if (!document.hidden && live?.ws.readyState === 1) livePing(live); });

/* ---------- Match record (kept on this device) ---------- */
function lvRecordMatch(s) {
  const me = s.players.find(p => p.id === s.me); if (!me || !s.final?.stats) return;
  const h = lvHistory(), id = s.code + ':' + s.players.map(p => p.id).join(','); if (h.some(x => x.id === id)) return;
  h.unshift({id, t: Date.now(), quick: !!s.quick, players: s.players.length, rank: me.rank, score: s.final.stats.score, correct: s.final.stats.correct, avgMs: s.final.stats.avgMs, bestMs: s.final.stats.bestMs, opp: s.players.filter(p => p.id !== s.me).map(p => p.id)});
  localStorage.chLiveHistory = JSON.stringify(h.slice(0, 100));
}
function lvBestStreak(p) { const days = Object.keys(p.daily).sort(); let best = 0, run = 0, prev = null; for (const d of days) { run = prev && ChallengeCore.previousDay(d) === prev ? run + 1 : 1; best = Math.max(best, run); prev = d; } return best; }
function lvBadges(p, s, h) {
  const best = lvBestStreak(p), month = Object.keys(p.daily).filter(d => d.startsWith(ChallengeCore.day().slice(0, 7))).length, days = Object.keys(p.daily).length;
  const wins = h.filter(x => x.rank === 1 && x.players > 1).length, opp = new Set(h.flatMap(x => x.opp || [])).size, fast = h.some(x => x.bestMs != null && x.bestMs < 1000), perfect = h.some(x => x.correct === 10) || p.history.some(x => x.total === 10 && x.correct === 10) || localStorage.chPerfect === '1';
  if (perfect) localStorage.chPerfect = '1'; // both records keep the last 100 rounds only; the badge stays
  const b = (e, n, d, on, cur, goal) => ({e, n, d, on, prog: on || goal == null ? '' : Math.min(cur, goal) + '/' + goal});
  return [
    b('✨', ch('المستكشف', 'Explorer'), ch('أتقن أول سؤال', 'Master a question'), s.mastered > 0),
    b('🔥', ch('أسبوع معرفة', 'Learning week'), ch('7 أيام متتالية', '7 days in a row'), best >= 7, best, 7),
    b('🥇', ch('البطل', 'Champion'), ch('أول مركز أول', 'Your first win'), wins >= 1),
    b('⚡', ch('البرق', 'Lightning'), ch('إجابة صحيحة في أقل من ثانية', 'Right answer in under 1 s'), fast),
    b('👥', ch('الاجتماعي', 'Social'), ch('العب مع 10 لاعبين', 'Play with 10 players'), opp >= 10, opp, 10),
    b('🌙', ch('رفيق الشهر', 'Monthly companion'), ch('28 يومًا هذا الشهر', '28 days this month'), month >= 28, month, 28),
    b('💯', ch('العلامة الكاملة', 'Perfect score'), ch('10 من 10 في جولة', '10 of 10 in a round'), perfect),
    b('📚', ch('العالِم', 'Scholar'), ch('أتقن 100 سؤال', 'Master 100 questions'), s.mastered >= 100, s.mastered, 100),
    b('📅', ch('المواظب', 'Steadfast'), ch('30 تحدّيًا يوميًا', '30 daily challenges'), days >= 30, days, 30),
  ];
}

/* ---------- Daily challenge: once a day; afterwards show the result and the time to the next one ---------- */
const lvDailyPlay = window.challengeDaily;
window.challengeDaily = async function () {
  try { await challengeLoad(); } catch (e) { return challengeError(e); }
  if (challengeProgress().daily[ChallengeCore.day()]) return liveDailyDone();
  const k = 'chDailyStart'; try { const st = JSON.parse(localStorage[k] || 'null'); if (!st || st.day !== ChallengeCore.day()) localStorage[k] = JSON.stringify({day: ChallengeCore.day(), t: Date.now()}); } catch { localStorage[k] = JSON.stringify({day: ChallengeCore.day(), t: Date.now()}); }
  return lvDailyPlay();
};
window.challengeResults = function () {
  const r = challengeRound;
  if (r?.kind === 'daily' && r.completed) { lvSaveDaily(r); return liveDailyDone(); }
  // every round a player can start from this page is a daily one; anything else returns to the challenge home instead of the retired results page
  return challengeHome();
};
function lvSaveDaily(r) {
  const old = lvDailyToday(); if (old && old.round?.id === r.id) return;
  const correct = r.items.filter((x, i) => challengeBank.find(q => q.id === x.id)?.correct === r.answers[i]).length;
  let ms = 0; try { const st = JSON.parse(localStorage.chDailyStart || 'null'); if (st?.day === r.day) ms = Math.min(3600000, Math.max(0, Date.now() - st.t)); } catch {}
  localStorage.chDailyResult = JSON.stringify({day: r.day, correct, ms, xp: r.xpEarned || 0, round: r, rank: null});
  lvSubmitDaily();
}
async function lvSubmitDaily() {
  const res = lvDailyToday(); if (!res || res.rank) return res;
  try {
    const me = liveProfile() || {};
    const r = await fetch('https://' + LIVE_HOST + '/v2/daily', {method: 'POST', headers: {'content-type': 'text/plain'}, body: JSON.stringify({key: liveKey(), name: me.name || '', avatar: me.avatar || 'guest', day: res.day, correct: res.correct, ms: res.ms})});
    const j = await r.json(); if (r.ok && j.rank) { res.rank = j.rank; res.total = j.total; localStorage.chDailyResult = JSON.stringify(res); }
  } catch {}
  return res;
}
async function liveDailyDone() {
  liveClose();
  const root = challengeFrame(ch('تحدّي اليوم', 'Daily challenge'), '', 'lvBack()');
  try { await challengeLoad(); } catch {}
  let res = lvDailyToday(); const p = challengeProgress(), s = ChallengeCore.stats(p, challengeBank);
  if (!res && p.daily[ChallengeCore.day()]) { const v = p.daily[ChallengeCore.day()]; res = {day: ChallengeCore.day(), correct: typeof v === 'object' && Number.isInteger(v.correct) ? v.correct : null, xp: null, round: null}; }
  const date = new Date().toLocaleDateString(uiLocale() === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', {weekday: 'long', day: 'numeric', month: 'long'});
  const render = () => {
    if (!root.isConnected) return; const c = res?.correct;
    root.innerHTML = '<div class="lv lv-daily">' +
      '<div class="lv-center"><div class="lv-big-emoji">🌟</div><h2>' + ch('أكملت تحدّي اليوم', 'You finished today’s challenge') + '</h2><p class="lv-note">' + lv(date) + ' · ' + ch('أسئلة جديدة كل يوم', 'New questions every day') + '</p></div>' +
      '<div class="lv-score-ring" style="--p:' + (c == null ? 1 : c / 10) + '"><span><b><bdi dir="ltr">' + (c == null ? '✓' : c + '/10') + '</bdi></b><small>' + ch('إجابات صحيحة', 'correct') + '</small></span></div>' +
      '<div class="lv-stats"><div><b><bdi dir="ltr">' + (res?.xp ? '+' + res.xp : '–') + '</bdi></b><small>' + ch('نقطة اليوم', 'points today') + '</small></div><div><b><bdi dir="ltr">' + s.streak + '</bdi> 🔥</b><small>' + ch('أيام متتالية', 'day streak') + '</small></div><div><b><bdi dir="ltr" id="lv-daily-rank">' + (res?.rank ? '#' + res.rank : '–') + '</bdi></b><small>' + (res?.total ? ch('ترتيبك من', 'of') + ' <bdi dir="ltr">' + res.total + '</bdi>' : ch('ترتيبك اليوم', 'your rank today')) + '</small></div></div>' +
      '<div class="lv-next-card"><small>' + ch('التحدّي القادم بعد', 'Next challenge in') + '</small><bdi dir="ltr" data-until-tomorrow>' + lvUntilTomorrow() + '</bdi></div>' +
      (res?.round ? '<button type="button" class="lv-outline lv-wide" onclick="lvDailyReview()">' + ch('راجع إجاباتك مع المصادر', 'Review your answers with sources') + '</button>' : '') +
      '<button type="button" class="lv-gold" onclick="lvGo(\'friends\')">' + ch('نافس أصدقاءك الآن', 'Challenge your friends now') + '</button></div>';
    lvClock();
  };
  render();
  if (res && res.round && !res.rank) { const r2 = await lvSubmitDaily(); if (r2?.rank) { res = r2; render(); } }
}
function lvDailyReview() { const res = lvDailyToday(); if (!res?.round) return; challengeRound = res.round; challengeReview(); }

/* ---------- Progress & achievements ---------- */
window.challengeProfile = async function () {
  liveClose();
  const root = challengeFrame(ch('تقدّمي وإنجازاتي', 'Progress & achievements'), '', 'lvBack()');
  try { await challengeLoad(); } catch (e) { return challengeError(e); }
  if (!root.isConnected) return;
  const p = challengeProgress(), s = ChallengeCore.stats(p, challengeBank), h = lvHistory(), me = liveProfile() || {name: ch('لاعب', 'Player'), avatar: 'guest'};
  const wins = h.filter(x => x.rank === 1 && x.players > 1).length, best = lvBestStreak(p), badges = lvBadges(p, s, h), got = badges.filter(b => b.on).length;
  const speeds = h.filter(x => x.avgMs).map(x => x.avgMs), avg = speeds.length ? (speeds.reduce((a, b) => a + b, 0) / speeds.length / 1000).toFixed(1) : '–';
  const today = ChallengeCore.day(), days = []; { const n = new Date(); n.setHours(12, 0, 0, 0); n.setDate(n.getDate() - n.getDay()); for (let i = 0; i < 7; i++) { days.push(ChallengeCore.day(n)); n.setDate(n.getDate() + 1); } }
  const wk = days.map(x => { const dt = new Date(x + 'T12:00:00'), name = dt.toLocaleDateString(uiLocale() === 'en' ? 'en-GB' : 'ar-SA', {weekday: 'short'}); return '<div class="' + (x > today ? 'future' : '') + '"><i class="' + (p.daily[x] ? 'on' : x === today ? 'today' : '') + '">' + (p.daily[x] ? '✓' : '') + '</i>' + lv(name) + '</div>'; }).join('');
  const done = days.filter(x => p.daily[x]).length;
  const icons = {quran: '📖', sira: '🕌', hadith: '📜', prophets: '⭐', sahaba: '🤝', history: '🏛️', fiqh: '🕋', general: '💡', scholars: '🔭'};
  const cats = Object.keys(icons).map(c => { const all = challengeBank.filter(q => q.category === c), m = all.filter(q => p.mastered[q.id]).length; return {c, m, n: all.length}; }).sort((a, b) => b.m / b.n - a.m / a.n);
  const recRow = x => '<div class="lv-rec"><span class="lv-medal">' + (x.rank <= 3 && x.players > 1 ? ['🥇', '🥈', '🥉'][x.rank - 1] : '<bdi dir="ltr">' + x.rank + '</bdi>') + '</span><span class="lv-mode-text"><b>' + (x.quick ? ch('منافسة سريعة', 'Quick match') : ch('مع الأصدقاء', 'With friends')) + ' · <bdi dir="ltr">' + x.players + '</bdi> ' + ch('لاعبين', 'players') + '</b><small>' + lv(new Date(x.t).toLocaleDateString(uiLocale() === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', {day: 'numeric', month: 'long'})) + '</small></span><span class="lv-rec-p">' + ch('المركز', 'Place') + ' <bdi dir="ltr">' + x.rank + '</bdi><small>' + lvNum(x.score) + ' ' + ch('نقطة', 'pts') + '</small></span></div>';
  root.innerHTML = '<div class="lv lv-prof lv-anim">' +
    '<div class="lv-prof-card">' + lvAvatar(me.avatar, 64) + '<span class="lv-mode-text"><b>' + lv(me.name) + lvFlag(me.cc) + '</b><small class="lv-gold-text">' + lvRankTitle(s.level) + '</small><span class="lv-bar"><b style="width:' + Math.round((500 - s.next) / 5) + '%"></b></span><small><bdi dir="ltr">' + s.next + '</bdi> ' + ch('نقطة للمستوى', 'points to level') + ' <bdi dir="ltr">' + (s.level + 1) + '</bdi></small></span><span class="lv-lvl" style="--p:' + ((500 - s.next) / 500) + '"><span>' + s.level + '<small>' + ch('المستوى', 'Level') + '</small></span></span></div>' +
    '<div class="lv-sg"><div><span>🔥</span><span><b>' + s.streak + '</b><small>' + ch('أيام متتالية', 'day streak') + '</small></span></div><div><span>🏅</span><span><b>' + best + '</b><small>' + ch('أطول سلسلة', 'best streak') + '</small></span></div><div><span>⚔️</span><span><b>' + h.length + '</b><small>' + ch('مباراة لعبتها', 'matches played') + '</small></span></div><div><span>🥇</span><span><b>' + wins + '</b><small>' + ch('مرات المركز الأول', 'first places') + '</small></span></div></div>' +
    '<h3 class="lv-sec">' + ch('هذا الأسبوع', 'This week') + '<small>' + done + ' ' + ch('من 7 أيام', 'of 7 days') + '</small></h3><div class="lv-week">' + wk + '</div>' +
    '<h3 class="lv-sec">' + ch('إتقانك للمجالات', 'Your mastery') + '<small><bdi dir="ltr">' + s.mastered + '</bdi> ' + ch('من', 'of') + ' <bdi dir="ltr">' + challengeBank.length + '</bdi> ' + ch('سؤال', 'questions') + '</small></h3><div class="lv-box">' + cats.map(x => '<div class="lv-cat"><span class="lv-cat-ic">' + icons[x.c] + '</span><span class="lv-mode-text"><span class="lv-cat-row">' + lv(chLabel(x.c)) + '<bdi dir="ltr">' + x.m + '/' + x.n + '</bdi></span><span class="lv-bar"><b style="width:' + Math.round(100 * x.m / x.n) + '%"></b></span></span></div>').join('') + '</div>' +
    '<h3 class="lv-sec">' + ch('الأوسمة', 'Badges') + '<small>' + got + ' ' + ch('من', 'of') + ' ' + badges.length + '</small></h3><div class="lv-badges">' + badges.map(b => '<div class="' + (b.on ? 'on' : 'lock') + '"><span class="lv-badge-m">' + b.e + '</span><b>' + b.n + '</b><small>' + b.d + (b.prog ? ' · <bdi dir="ltr">' + b.prog + '</bdi>' : '') + '</small></div>').join('') + '</div>' +
    '<h3 class="lv-sec">' + ch('سجل المنافسات', 'Match record') + (h.length > 5 ? '<button type="button" class="lv-link" onclick="this.closest(\'.lv-prof\').classList.toggle(\'show-all\')">' + ch('عرض الكل', 'Show all') + '</button>' : '') + '</h3>' +
    (h.length ? '<div class="lv-box lv-records">' + h.map(recRow).join('') + '</div><div class="lv-stats"><div><b>' + h.length + '</b><small>' + ch('مباراة', 'matches') + '</small></div><div><b><bdi dir="ltr">' + Math.round(100 * wins / h.length) + '%</bdi></b><small>' + ch('نسبة الفوز', 'win rate') + '</small></div><div><b><bdi dir="ltr">' + avg + '</bdi> ' + ch('ث', 's') + '</b><small>' + ch('متوسط سرعتك', 'avg. speed') + '</small></div></div>'
      : '<div class="lv-box lv-empty"><span>⚔️</span><p>' + ch('ما لعبت أي مباراة للحين. نافس أصدقاءك أو جرّب منافسة سريعة، وبتظهر نتائجك هنا.', 'No matches yet. Play with friends or try a quick match and your results will show here.') + '</p><button type="button" class="lv-gold" onclick="lvGo(\'friends\')">' + ch('العب مع أصدقائك', 'Play with friends') + '</button></div>') +
    '</div>';
  lvProgressEnter(root);
};
/** The progress page comes alive: the level ring fills, numbers count up, the week's days pop in, bars fill and badges flip. */
function lvProgressEnter(root) {
  const box = root.querySelector('.lv-prof'); if (!box) return;
  const t = (ms, fn) => setTimeout(() => root.isConnected && fn(), ms);
  const ring = box.querySelector('.lv-prof-card .lv-lvl'), goal = Number(getComputedStyle(ring).getPropertyValue('--p')) || 0, num = ring.querySelector('span');
  ring.style.setProperty('--p', 0); const lvl = Number(num.firstChild.textContent) || 1; num.firstChild.textContent = '1';
  box.querySelectorAll('.lv-bar b').forEach(b => { b.dataset.w = b.style.width; b.style.width = '0%'; });
  const nums = [...box.querySelectorAll('.lv-sg b')].map(b => { const v = Number(b.textContent); if (Number.isFinite(v)) b.textContent = '0'; return [b, v]; });
  requestAnimationFrame(() => box.classList.add('go')); lvSound('pop', 0.7);
  t(250, () => { const t0 = performance.now(); const f = n => { if (!ring.isConnected) return; const p = Math.min(1, (n - t0) / 1100), e = 1 - Math.pow(1 - p, 3); ring.style.setProperty('--p', goal * e); num.firstChild.textContent = String(Math.max(1, Math.round(lvl * e))); if (p < 1) requestAnimationFrame(f); else ring.classList.add('done'); }; requestAnimationFrame(f); lvSound('seg', 0.7); });
  t(400, () => box.querySelectorAll('.lv-prof-card .lv-bar b').forEach(b => b.style.width = b.dataset.w));
  nums.forEach(([b, v], i) => Number.isFinite(v) && t(500 + i * 120, () => lvCount(b, 0, v, 700)));
  [...box.querySelectorAll('.lv-week i.on, .lv-week i.today')].forEach((d, i) => t(900 + i * 120, () => { d.classList.add('pop'); lvSound('seg', 0.6); }));
  t(1300, () => box.querySelectorAll('.lv-cat .lv-bar b').forEach((b, i) => setTimeout(() => { b.style.width = b.dataset.w; }, i * 70)));
  [...box.querySelectorAll('.lv-badges>div')].forEach((d, i) => t(1700 + i * 110, () => { d.classList.add('flip'); if (d.classList.contains('on')) lvSound('star' + Math.min(2, i % 3), 0.55); }));
}

/* ---------- Daily, solo and review rounds in the same lively style ---------- */
let lvSoloAnimated = '';
window.challengeQuestion = function () {
  const r = challengeRound; if (!r) return;
  const item = r.items[r.index], q = challengeBank.find(x => x.id === item.id), mine = r.answers[r.index], answered = mine !== undefined, letters = lvLetters();
  const root = challengeFrame(r.kind === 'daily' ? ch('تحدّي اليوم', 'Daily challenge') : r.kind === 'review' ? ch('اختبر أخطاءك', 'Retry your mistakes') : ch('جولتك الفردية', 'Your solo round'), '', 'lvBack()');
  const shown = item.order.map(i => q.options[i]), correctShown = item.order.indexOf(q.correct), mineShown = answered ? item.order.indexOf(mine) : -1, ok = answered && mine === q.correct;
  const prog = '<div class="lv-prog">' + r.items.map((_, i) => '<i class="' + (i < r.index ? 'd' : i === r.index ? 'c' : '') + '"></i>').join('') + '</div>';
  const proof = q.source?.proofs?.[0]?.label || '';
  root.innerHTML = '<div class="lv lv-live lv-solo">' +
    '<div class="lv-top"><b>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (r.index + 1) + '/' + r.items.length + '</bdi></b><span class="lv-who">' + lv(chLabel(q.category)) + '</span></div>' + prog +
    '<div class="lv-qcard solo"><span class="lv-qbadge">' + (r.kind === 'daily' ? lvCalendar(26) : '✦') + '</span><p>' + lv(q.question) + '</p></div>' +
    (answered ? '<div class="lv-reveal solo ' + (ok ? 'win' : 'lose') + '"><div class="lv-cele' + (ok ? '' : ' miss') + '"><div class="lv-yes' + (ok ? '' : ' miss') + '">' + (ok ? ch('صح!', 'Correct!') + ' 🎉' : mine === -1 ? ch('فاتك الوقت', 'Time’s up') + ' ⏱' : ch('قريبة!', 'So close!')) + '</div></div>' : '') +
    '<div class="lv-opts' + (answered ? ' revealed' : '') + '">' + shown.map((o, i) => answered
      ? '<div class="lv-opt is-result' + (i === correctShown ? ' ok' : i === mineShown ? ' bad' : '') + '"><span class="lv-letter">' + letters[i] + '</span><span class="lv-otext">' + lv(o) + '</span>' + (i === correctShown ? '<small>✓</small>' : i === mineShown ? '<small>✗</small>' : '') + '</div>'
      : '<button type="button" class="lv-opt" onclick="lvSoloAnswer(' + i + ',this)"><span class="lv-letter">' + letters[i] + '</span><span class="lv-otext">' + lv(o) + '</span></button>').join('') + '</div>' +
    (answered ? '<p class="lv-src"' + lvWhole(q.question) + '><span>' + lv(q.explanation) + '</span>' + (proof ? ' · <bdi>' + lv(proof) + '</bdi>' : '') + '</p><button type="button" class="lv-gold" onclick="challengeNext()">' + (r.index === r.items.length - 1 ? ch('النتيجة', 'See result') : ch('السؤال التالي', 'Next question')) + '</button></div>' : '<p class="lv-star-note">' + ch('اختر إجابة واحدة، وتُحفظ إجابتك الأولى', 'Pick one answer; your first choice counts') + '</p>') +
    '</div>';
  const key = r.id + ':' + r.index;
  if (answered && lvSoloAnimated !== key) {
    lvSoloAnimated = key; const box = root.querySelector('.lv-reveal'); box.classList.add('go');
    if (ok) { lvSound('correct'); liveBuzz('ok'); } else { lvSound('wrong'); liveBuzz('bad'); root.querySelector('.lv-opt.bad')?.classList.add('shake'); }
  } else if (answered) root.querySelector('.lv-reveal')?.classList.add('go', 'static');
};
function lvSoloAnswer(i, el) { lvAudioInit(); el?.classList.add('press'); lvSound('lock'); setTimeout(() => challengeAnswer(i), 120); }

/* ---------- Daily challenge v2: server-timed, 20 s per question, ranked among all of today's players ---------- */
let lvD = null;
async function lvDailyApi(path, extra = {}) {
  const r = await fetch('https://' + LIVE_HOST + '/v2/daily/' + path, {method: 'POST', headers: {'content-type': 'text/plain'}, body: JSON.stringify({key: liveKey(), day: ChallengeCore.day(), ...extra})});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'daily'), {status: r.status}); return j;
}
window.challengeDaily = async function () {
  liveClose(); lvAudioInit();
  try { await challengeLoad(); } catch (e) { return challengeError(e); }
  const local = challengeProgress().daily[ChallengeCore.day()], res = lvDailyToday();
  if (local && !res?.server) return liveDailyDone(); // finished offline earlier today
  const root = challengeFrame(ch('تحدّي اليوم', 'Daily challenge'), '', 'lvBack()');
  root.innerHTML = '<div class="lv lv-dload" role="status"><div class="lv-dcal">' + lvCalendar(64) + '</div><p class="lv-shimmer">' + ch('نجهّز أسئلة اليوم…', 'Getting today’s questions…') + '</p><div class="lv-dots"><i></i><i></i><i></i></div></div>';
  let me = liveProfile();
  try {
    if (!me) me = await lvProfileApi({name: '', avatar: 'guest'});
    const pk = await lvDailyApi('start', {peek: true});
    if (!root.isConnected) return;
    if (!pk.done && !pk.started) { await lvDailyIntro(root, pk.players); if (!root.isConnected) return; }
    const j = await lvDailyApi('start', {name: me.name, avatar: me.avatar});
    if (!root.isConnected) return;
    if (j.done) return lvDailyFinish(j.final, false);
    lvD = {players: j.players, q: j.q, score: j.score, streak: j.streak, epoch: challengeViewEpoch};
    lvDailyQuestion();
  } catch (e) {
    if (!root.isConnected) return;
    if (e.status === 409) return challengeDaily();
    if (local) return liveDailyDone();
    root.innerHTML = '<div class="lv lv-center"><div class="lv-big-emoji">📡</div><h2>' + ch('ما قدرنا نوصل لتحدّي اليوم', 'Couldn’t reach today’s challenge') + '</h2><p class="lv-note">' + ch('تقدر تلعبه بدون إنترنت، لكن نتيجتك ما تنحسب في ترتيب اليوم.', 'You can play offline, but your score won’t count in today’s ranking.') + '</p><button type="button" class="lv-gold" onclick="challengeDaily()">' + ch('حاول مرة ثانية', 'Try again') + '</button><button type="button" class="lv-outline lv-wide" onclick="lvDailyOffline()">' + ch('العب بدون ترتيب', 'Play without ranking') + '</button></div>';
  }
};
/** «أسئلة اليوم جاهزة!»: the calendar pops, today's players count up, the rules slide in, then 3-2-1-يلا. */
function lvDailyIntro(root, players) {
  return new Promise(done => {
    root.innerHTML = '<div class="lv lv-dintro"><div class="lv-dcal big">' + lvCalendar(76) + '</div><h2>' + ch('أسئلة اليوم جاهزة!', 'Today’s questions are ready!') + '</h2>' +
      '<div class="lv-dplayers">' + (players ? '👥 <b id="lv-dpn" dir="ltr">0</b> ' + ch('لعبوه اليوم', 'played today') : '🌟 ' + ch('كن أول من يلعبه اليوم!', 'Be the first to play today!')) + '</div>' +
      '<div class="lv-dchips"><span>📝 ' + ch('10 أسئلة', '10 questions') + '</span><span>⏱ ' + ch('30 ثانية لكل سؤال', '30 s per question') + '</span><span>🌍 ' + ch('نفس الأسئلة للجميع', 'Same questions for all') + '</span></div>' +
      '<div class="lv-dcount" id="lv-dcount" aria-live="assertive"></div></div>';
    const t = (ms, fn) => setTimeout(() => root.isConnected ? fn() : done(), ms), box = root.querySelector('.lv-dintro');
    lvSound('pop'); requestAnimationFrame(() => box.classList.add('go'));
    if (players) t(450, () => lvCount(root.querySelector('#lv-dpn'), 0, players, 900));
    [...root.querySelectorAll('.lv-dchips span')].forEach((c, i) => t(1100 + i * 180, () => { c.classList.add('in'); lvSound('chip', 0.7); }));
    const cd = root.querySelector('#lv-dcount'), show = (txt, go) => { cd.textContent = txt; cd.classList.remove('on'); void cd.offsetWidth; cd.classList.add('on'); if (go) cd.classList.add('go'); };
    t(2000, () => { box.classList.add('counting'); show('3'); lvSound('tick'); liveBuzz('tap'); });
    t(2800, () => { show('2'); lvSound('tick'); liveBuzz('tap'); });
    t(3600, () => { show('1'); lvSound('tick'); liveBuzz('tap'); });
    t(4400, () => { show(ch('يلا!', 'Go!'), true); lvSound('tick5'); liveBuzz('ok'); });
    t(5000, done);
  });
}
function lvDailyOffline() { const k = 'chDailyStart'; localStorage[k] = JSON.stringify({day: ChallengeCore.day(), t: Date.now()}); lvDailyPlay(); }
function lvDailyQuestion() {
  const d = lvD; if (!d) return; d.picked = null; d.pickedMs = null; d.sent = false; d.readUntil = Date.now() + (d.q.read || 0); d.deadline = d.readUntil + d.q.left; d.shownAt = d.readUntil - (d.q.ms - d.q.left);
  const root = challengeFrame(ch('تحدّي اليوم', 'Daily challenge'), '', 'lvBack()'), q = d.q, letters = lvLetters();
  d.epoch = challengeViewEpoch;
  root.innerHTML = '<div class="lv lv-live" data-phase="question">' +
    '<div class="lv-top"><b>' + lvCalendar(18) + ' ' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (q.index + 1) + '/' + q.total + '</bdi></b><span class="lv-who">👥 <bdi dir="ltr">' + Number(d.players).toLocaleString('en-US') + '</bdi> ' + ch('لعبوه اليوم', 'played today') + '</span></div>' +
    '<div class="lv-tbar" id="lv-tbar"><i id="lv-tfill"></i></div><div class="lv-prog">' + Array.from({length: q.total}, (_, i) => '<i class="' + (i < q.index ? 'd' : i === q.index ? 'c' : '') + '"></i>').join('') + '</div>' +
    '<div class="lv-qcard"><div class="lv-ring" id="lv-ring"><span id="lv-sec"></span></div><small>' + lv(chLabel(q.category)) + '</small><p>' + lv(q.text) + '</p></div>' +
    '<div class="lv-read" id="lv-read"><span>📖 ' + ch('اقرأ السؤال… الخيارات تظهر بعد لحظات', 'Read the question… choices appear in a moment') + '</span><i id="lv-readbar"></i></div><div class="lv-opts" id="lv-dopts"' + lvWhole(q.text) + '>' + q.options.map((o, i) => '<button type="button" class="lv-opt" onclick="lvDailyAnswer(' + i + ',this)"><span class="lv-letter">' + letters[i] + '</span><span class="lv-otext">' + lv(o) + '</span></button>').join('') + '</div>' +
    '<p class="lv-star-note" id="lv-dnote">⏱ ' + ch('30 ثانية لكل سؤال', '30 s per question') + ' · ⭐⭐⭐ ' + ch('أقل من 8 ث', 'under 8 s') + ' · ⭐⭐ ' + ch('أقل من 18 ث', 'under 18 s') + '</p></div>';
  const mark = document.querySelector('.ch-header-mark'); if (mark) mark.innerHTML = '<button type="button" class="lv-sound" id="lv-sound" onclick="liveToggleSound()" aria-label="' + ch('الصوت', 'Sound') + '">' + (lvSoundOn() ? '🔊' : '🔇') + '</button>';
  clearInterval(d.timer); let lastSec = null;
  const tick = () => {
    if (lvD !== d || d.epoch !== challengeViewEpoch || view !== 'challenge') return clearInterval(d.timer);
    const reading = Date.now() < d.readUntil; lvReading(reading, reading ? (d.readUntil - Date.now()) / (q.read || 3000) : 0);
    const left = Math.min(q.ms, Math.max(0, d.deadline - Date.now())), sec = Math.ceil(left / 1000), frac = left / q.ms;
    const ring = document.getElementById('lv-ring'), tf = document.getElementById('lv-tfill'), tb = document.getElementById('lv-tbar'), sc = document.getElementById('lv-sec');
    if (sc && sc.textContent !== String(sec)) sc.textContent = String(sec); if (ring) { ring.style.setProperty('--p', String(frac)); ring.dataset.urgent = String(sec <= 5); }
    if (tf) tf.style.width = (frac * 100) + '%'; if (tb) tb.classList.toggle('urgent', sec <= 5);
    if (lastSec !== null && sec < lastSec && d.picked === null && left > 0) lvSound(sec <= 5 ? 'tick5' : 'tick', sec <= 5 ? 1 : 0.6); lastSec = sec;
    if (left <= 0 && !d.sent) lvDailySend(-1);
  };
  d.timer = setInterval(tick, 150); tick();
}
function lvDailyAnswer(i, el) {
  const d = lvD; if (!d || d.picked !== null || d.sent || Date.now() > d.deadline || Date.now() < d.readUntil) return;
  d.picked = i; d.pickedMs = Math.min(d.q.ms, Date.now() - d.shownAt); lvSound('lock'); liveBuzz('tap');
  el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 120);
  el.classList.add('lock'); document.getElementById('lv-dopts')?.classList.add('locked');
  el.insertAdjacentHTML('beforeend', '<span class="lv-tail lv-gold-text">✦ ' + ch('تم القفل', 'Locked in') + '</span>');
  const note = document.getElementById('lv-dnote'); if (note) note.innerHTML = ch('لو كانت صح:', 'If it’s right:') + ' <span class="lv-note-stars">' + lvStarRow(lvStars(d.pickedMs)) + '</span>';
  lvDailySend(i);
}
async function lvDailySend(option) {
  const d = lvD; if (!d || d.sent) return; d.sent = true; clearInterval(d.timer);
  try {
    const j = await lvDailyApi('answer', {index: d.q.index, option});
    if (lvD !== d || view !== 'challenge') return;
    d.final = j.final || null; lvDailyReveal(j.reveal);
  } catch (e) { if (lvD === d) { if (e.status === 409) return challengeDaily(); d.sent = false; challengeError(Error(ch('انقطع الاتصال، نعيد المحاولة…', 'Connection lost, retrying…'))); setTimeout(() => lvD === d && lvDailySend(option), 1500); } }
}
function lvDailyReveal(r) {
  const d = lvD, me = liveProfile() || {avatar: 'guest'};
  d.streak = r.streak; d.score = r.score;
  const s = {q: {text: d.q.text, options: d.q.options, mine: r.mine >= 0 ? r.mine : (r.late || d.picked === null ? undefined : d.picked), index: d.q.index}, me: 'me',
    reveal: {correct: r.correct, counts: r.counts, gain: r.gain, explanation: r.explanation, source: r.source, before: r.before},
    players: [{id: 'me', avatar: me.avatar, rank: r.rank, score: r.score, streak: r.streak}]};
  const l = {pickedMs: r.ms};
  let html = liveReveal(s, l);
  html = html.replace(/<div class="lv-reacts">[\s\S]*?<\/div><p class="lv-next-line">[\s\S]*?<\/p>/, '')
    .replace(/ترتيبك <b/, ch('ترتيبك بين لاعبي اليوم', 'Your rank today') + ' <b');
  const root = challengeFrame(ch('تحدّي اليوم', 'Daily challenge'), '', 'lvBack()'); d.epoch = challengeViewEpoch;
  const last = !!d.final;
  root.innerHTML = '<div class="lv lv-live" data-phase="reveal">' + html.replace(/<\/div>$/, '') + '<button type="button" class="lv-gold" id="lv-dnext" onclick="lvDailyNext()">' + (last ? ch('النتيجة', 'See result') : ch('السؤال التالي', 'Next question')) + ' <bdi dir="ltr" id="lv-dcount"></bdi></button></div></div>';
  if (r.rank && r.total) { const t = root.querySelector('.lv-rank-t'); if (t) t.insertAdjacentHTML('beforeend', ' <small class="lv-note">' + ch('من', 'of') + ' <bdi dir="ltr">' + Number(r.total).toLocaleString('en-US') + '</bdi></small>'); }
  lvAnimateReveal(root);
  let n = last ? 0 : 7; const c = document.getElementById('lv-dcount');
  if (!last) { const iv = setInterval(() => { if (lvD !== d || d.epoch !== challengeViewEpoch || !c.isConnected) return clearInterval(iv); n--; c.textContent = '(' + n + ')'; if (n <= 0) { clearInterval(iv); lvDailyNext(); } }, 1000); c.textContent = '(' + n + ')'; }
}
async function lvDailyNext() {
  const d = lvD; if (!d || d.loading) return;
  if (d.final) return lvDailyFinish(d.final, true);
  d.loading = true;
  try { const j = await lvDailyApi('start'); if (lvD !== d) return; d.loading = false; if (j.done) return lvDailyFinish(j.final, true); d.q = j.q; d.players = j.players; lvDailyQuestion(); }
  catch (e) { d.loading = false; challengeError(Error(ch('تعذر تحميل السؤال، حاول مرة ثانية', 'Couldn’t load the question, try again'))); }
}
function lvDailySaveLocal(f) {
  const day = ChallengeCore.day();
  try {
    const p = challengeProgress();
    if (!p.daily[day]) {
      const round = {version: 1, id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(), kind: 'daily', day, items: f.review.map(x => ({id: x.id, order: [0, 1, 2, 3]})), index: f.review.length - 1, answers: f.review.map(x => x.mine), timer: false, deadline: 0, completed: true};
      // The server's questions may be newer or older than the ones in this version of the app, so the day is judged by the
      // answers the server sent with the result: a question this app does not know still counts.
      const sent = new Set(f.review.map(x => x.id)), judged = [...challengeBank.filter(q => !sent.has(q.id)), ...f.review.map(x => ({id: x.id, correct: x.correct}))];
      const before = ChallengeCore.stats(p, challengeBank), next = ChallengeCore.complete(p, round, judged); challengeSave(next);
      f.xp = ChallengeCore.stats(next, challengeBank).xp - before.xp;
    }
  } catch {}
  localStorage.chDailyResult = JSON.stringify({day, server: true, correct: f.correct, score: f.score, rank: f.rank, total: f.total, xp: f.xp ?? lvDailyToday()?.xp ?? 0, final: f});
}
function lvDailyFinish(f, animate) {
  lvDailySaveLocal(f); lvD = null;
  const p = challengeProgress(), s = ChallengeCore.stats(p, challengeBank), me = liveProfile() || {name: ch('أنت', 'You'), avatar: 'guest'};
  const root = challengeFrame(ch('تحدّي اليوم', 'Daily challenge'), '', 'lvBack()');
  const pct = f.total > 1 ? Math.round(100 * (f.total - f.rank) / (f.total - 1)) : 100;
  const row = (x, rank, cls = '') => '<div class="lv-drow ' + cls + '"><span class="r">' + (rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : '<bdi dir="ltr">' + rank + '</bdi>') + '</span>' + lvAvatar(x.avatar, 32) + '<span class="nm">' + lv(x.name) + lvFlag(x.cc) + (cls ? lvYou() : '') + '</span><b dir="ltr">' + Number(x.score).toLocaleString('en-US') + '</b></div>';
  const top3 = (f.top || []).slice(0, 3), meIn = f.rank <= 3;
  let rows = top3.map(x => row(x, x.rank, x.me ? 'me' : '')).join('');
  if (!meIn) rows += '<div class="lv-dgap">⋮</div>' + (f.above && f.rank - 1 > 3 ? row(f.above, f.rank - 1) : '') + row({name: me.name, avatar: me.avatar, cc: me.cc, score: f.score}, f.rank, 'me') + (f.below ? row(f.below, f.rank + 1) : '');
  root.innerHTML = '<div class="lv lv-dfin' + (animate ? '' : ' static') + '">' +
    '<div class="lv-dtitle">🌟 ' + ch('أكملت تحدّي اليوم!', 'Daily challenge complete!') + '</div>' +
    '<div class="lv-dtotal"><b id="lv-dt" dir="ltr">' + (animate ? '0' : Number(f.score).toLocaleString('en-US')) + '</b><small>' + ch('مجموع نقاطك اليوم', 'your points today') + '</small></div>' +
    '<div class="lv-dmini"><div><b dir="ltr">' + f.correct + '/10</b><small>' + ch('صحيحة', 'correct') + '</small></div><div><b dir="ltr">⭐ ' + f.stars + '/30</b><small>' + ch('نجومك', 'stars') + '</small></div><div><b><bdi dir="ltr">' + (f.avgMs / 1000).toFixed(1) + '</bdi> ' + ch('ث', 's') + '</b><small>' + ch('متوسط سرعتك', 'avg. speed') + '</small></div><div><b><bdi dir="ltr">' + s.streak + '</bdi> 🔥</b><small>' + ch('أيام متتالية', 'day streak') + '</small></div></div>' +
    '<div class="lv-drank"><span class="n" id="lv-drn" dir="ltr">#' + f.rank + '</span><span><b>' + ch('ترتيبك بين', 'Your rank among') + ' <bdi dir="ltr">' + Number(f.total).toLocaleString('en-US') + '</bdi> ' + ch('لاعب اليوم', 'players today') + '</b><small>' + (f.total <= 1 ? ch('أول لاعب اليوم! 🎉', 'First player today! 🎉') : pct >= 1 ? ch('أفضل من', 'Better than') + ' <bdi dir="ltr">' + pct + '%</bdi> ' + ch('من اللاعبين 🎉', 'of players 🎉') : ch('كمّل بكرة وتقدّم 💪', 'Come back tomorrow and climb 💪')) + '</small></span></div>' +
    '<div class="lv-dboard"><div class="lv-dbh"><b>🏆 ' + ch('متصدرو اليوم', 'Today’s leaders') + '</b><span>' + ch('يتحدّث مباشرة', 'live') + '</span></div>' + rows + '</div>' +
    '<div class="lv-dnext"><small>' + ch('التحدّي القادم بعد', 'Next challenge in') + '</small><b dir="ltr" data-until-tomorrow>' + lvUntilTomorrow() + '</b></div>' +
    '<div class="lv-row"><button type="button" class="lv-outline" onclick="lvGo(\'board\')">' + ch('الترتيب الكامل', 'Full ranking') + '</button><button type="button" class="lv-gold" onclick="lvShareSheet()">' + ch('شارك نتيجتك', 'Share') + '</button></div>' +
    '<button type="button" class="lv-link lv-center-text" onclick="lvGo(\'review\')">' + ch('راجع إجاباتك مع المصادر', 'Review your answers with sources') + '</button></div>';
  lvClock();
  if (!animate) return;
  const t = (ms, fn) => setTimeout(() => root.isConnected && fn(), ms), box = root.querySelector('.lv-dfin');
  lvSound('correct'); liveBuzz('ok'); t(150, () => { box.classList.add('go'); lvConfetti(); lvSound('confetti'); });
  t(500, () => lvCount(root.querySelector('#lv-dt'), 0, f.score, 1500));
  t(2050, () => { lvSound('total'); root.querySelector('#lv-dt').parentElement.classList.add('bump'); });
  [...root.querySelectorAll('.lv-dmini>div')].forEach((c, i) => t(2200 + i * 220, () => { c.classList.add('in'); lvSound(i === 1 ? 'star2' : i === 3 ? 'fire' : 'chip'); }));
  t(3200, () => { root.querySelector('.lv-drank').classList.add('in'); lvSound('pop'); });
  t(3500, () => { root.querySelector('.lv-dboard').classList.add('in'); lvSound('chip'); });
  t(4000, () => { const m = root.querySelector('.lv-drow.me'); if (m) { m.classList.add('glow'); lvSound('rank'); } });
  t(4500, () => root.querySelectorAll('.lv-dnext,.lv-dfin .lv-row,.lv-dfin .lv-link').forEach(x => x.classList.add('in')));
}
async function lvDailyBoard() {
  const root = challengeFrame(ch('ترتيب اليوم', 'Today’s ranking'), '', 'lvBack()');
  root.innerHTML = '<div class="ch-loading">' + ChallengeView.icon('spark') + '</div>';
  try {
    const b = await lvDailyApi('board'), me = liveProfile() || {};
    root.innerHTML = '<div class="lv"><div class="lv-drank in"><span class="n" dir="ltr">#' + b.rank + '</span><span><b>' + ch('ترتيبك بين', 'Your rank among') + ' <bdi dir="ltr">' + Number(b.total).toLocaleString('en-US') + '</bdi> ' + ch('لاعب اليوم', 'players today') + '</b></span></div><div class="lv-dboard in">' +
      b.top.map(x => '<div class="lv-drow' + (x.me ? ' me' : '') + '"><span class="r">' + (x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : '<bdi dir="ltr">' + x.rank + '</bdi>') + '</span>' + lvAvatar(x.avatar, 32) + '<span class="nm">' + lv(x.name) + lvFlag(x.cc) + (x.me ? lvYou() : '') + '</span><b dir="ltr">' + Number(x.score).toLocaleString('en-US') + '</b></div>').join('') +
      (b.rank > b.top.length ? '<div class="lv-dgap">⋮</div><div class="lv-drow me"><span class="r"><bdi dir="ltr">' + b.rank + '</bdi></span>' + lvAvatar(me.avatar || 'guest', 32) + '<span class="nm">' + lv(me.name || '') + lvFlag(me.cc) + lvYou() + '</span><b dir="ltr">' + (lvDailyToday()?.score || 0).toLocaleString('en-US') + '</b></div>' : '') + '</div></div>';
  } catch { root.innerHTML = '<div class="lv lv-center"><h2>' + ch('تعذر تحميل الترتيب', 'Couldn’t load the ranking') + '</h2></div>'; }
}
function lvDailyShare() { const r = lvDailyToday(); if (!r) return; liveShareText(ch('حصلت على ', 'I scored ') + Number(r.score).toLocaleString('en-US') + ch(' نقطة في «تحدّي اليوم» من مصحفي وترتيبي #', ' points in Mushafi’s daily challenge, rank #') + r.rank + ch(' من ', ' of ') + r.total + ' 🌟\n' + ch('تحدّاني: ', 'Beat me: ') + 'https://mushafiapp.com'); }
function lvDailyReviewV2() {
  const f = lvDailyToday()?.final; if (!f) return; const root = challengeFrame(ch('مراجعة الإجابات', 'Review answers'), '', 'lvBack()');
  root.innerHTML = '<div class="lv">' + f.review.map((q, i) => '<div class="lv-rev ' + (q.mine === q.correct ? 'ok' : 'bad') + '"><small>' + ch('السؤال', 'Question') + ' <bdi dir="ltr">' + (i + 1) + '</bdi> · ' + (q.mine === q.correct ? ch('صحيحة', 'correct') + (q.ms != null ? ' · <bdi dir="ltr">' + (q.ms / 1000).toFixed(1) + '</bdi> ' + ch('ث', 's') : '') : q.mine < 0 ? ch('لم تجب', 'no answer') : ch('خاطئة', 'wrong')) + '</small><p>' + lv(q.text) + '</p><div class="lv-rev-a"' + lvWhole(q.text) + '>✓ <span class="lv-ox">' + lv(q.options[q.correct]) + '</span></div>' + (q.mine >= 0 && q.mine !== q.correct ? '<div class="lv-rev-m"' + lvWhole(q.text) + '>✗ <span class="lv-ox">' + lv(q.options[q.mine]) + '</span></div>' : '') + '<p class="lv-src"' + lvWhole(q.text) + '><span>' + lv(q.explanation) + '</span>' + (q.source ? ' · <bdi>' + lv(q.source) + '</bdi>' : '') + '</p></div>').join('') + '</div>';
}
