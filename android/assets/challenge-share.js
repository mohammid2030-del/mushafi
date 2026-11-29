'use strict';
/* «شارك نتيجتك» for the daily challenge: three story designs (1080×1920) drawn on the phone,
   the player picks one (remembered), then shares or saves it. Uses scImage / scFonts / scDeliver from share-card.js. */
const CS_W = 1080, CS_H = 1920;
const CS_DESIGNS = [['board', 'لوحة النتيجة', 'Scoreboard'], ['night', 'منصة الليل', 'Night podium'], ['card', 'البطاقة الذهبية', 'Golden card']];
const csFlag = cc => { cc = String(cc || '').toUpperCase(); if (cc === 'IL') cc = 'PS'; return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : ''; };
const csNum = n => Number(n || 0).toLocaleString('en-US');
const csPlayers = n => uiLocale() === 'en' ? ' players' : (n >= 3 && n <= 10 ? ' لاعبين' : ' لاعب');
function csRR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function csTopRR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h); g.closePath(); }
function csGold(g, y0, y1, x = 0) { const gr = g.createLinearGradient(x, y0, x, y1); gr.addColorStop(0, '#fff3d1'); gr.addColorStop(.45, '#e6c886'); gr.addColorStop(1, '#b28a44'); return gr; }
function csGoldDiag(g, x, y, s) { const gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, '#fff0c8'); gr.addColorStop(1, '#b28a44'); return gr; }
/** Text centred (or aligned) on a point; shrinks to fit `max` width. */
function csText(g, s, x, y, size, {weight = 400, color = '#f6efe2', align = 'center', dir = 'rtl', max = 940} = {}) {
  g.save(); g.direction = dir; g.textAlign = align; g.textBaseline = 'middle';
  let f = size; do { g.font = `${weight} ${f}px AppArabic, sans-serif`; if (g.measureText(s).width <= max) break; f -= 2; } while (f > 14);
  g.fillStyle = typeof color === 'function' ? color(f) : color; g.fillText(s, x, y); g.restore(); return f;
}
function csAvatar(g, img, cx, cy, r, ring = 10, glow = 'rgba(230,200,134,.45)', ringFill) {
  g.save(); g.shadowColor = glow; g.shadowBlur = 90; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = ringFill || csGoldDiag(g, cx - r, cy - r, 2 * r); g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(cx, cy, r - ring, 0, Math.PI * 2); g.clip(); g.fillStyle = '#2a2622'; g.fill(); if (img) g.drawImage(img, cx - r + ring, cy - r + ring, 2 * (r - ring), 2 * (r - ring)); g.restore();
}
function csBadge(g, cx, cy, r, label, fill, border) {
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = border; g.fill();
  g.beginPath(); g.arc(cx, cy, r - 8, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
  csText(g, label, cx, cy + 2, label.length > 3 ? 40 : 54, {weight: 900, color: '#1b150a', dir: 'ltr', max: 2 * r - 22});
}
const csMedal = (g, rank, cx, cy, r) => rank === 1 ? csGoldDiag(g, cx - r, cy - r, 2 * r) : rank === 2 ? (() => { const x = g.createLinearGradient(0, cy - r, 0, cy + r); x.addColorStop(0, '#f1f1f6'); x.addColorStop(1, '#8f9099'); return x; })() : rank === 3 ? (() => { const x = g.createLinearGradient(0, cy - r, 0, cy + r); x.addColorStop(0, '#f0c39a'); x.addColorStop(1, '#9a6238'); return x; })() : csGoldDiag(g, cx - r, cy - r, 2 * r);
function csBox(g, x, y, w, h, r, fill, stroke) { csRR(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); }
function csBrand(g, icon) {
  g.save(); g.shadowColor = 'rgba(230,200,134,.25)'; g.shadowBlur = 40; g.shadowOffsetY = 10; csRR(g, 670, 1632, 112, 112, 28); g.fillStyle = '#000'; g.fill(); g.restore();
  if (icon) { g.save(); csRR(g, 670, 1632, 112, 112, 28); g.clip(); g.drawImage(icon, 670, 1632, 112, 112); g.restore(); }
  csText(g, 'مصحفي', 647, 1668, 62, {weight: 800, align: 'right'});
  csText(g, ch('تحدّي مصحفي · نافسني اليوم', 'Mushafi Challenge · beat me today'), 647, 1726, 30, {color: '#c9bda6', align: 'right', max: 560});
  csRR(g, 386, 1766, 309, 65, 32); g.lineWidth = 2; g.strokeStyle = 'rgba(230,200,134,.35)'; g.stroke();
  csText(g, 'mushafiapp.com', 540, 1799, 30, {color: '#e6c886', dir: 'ltr'});
}
function csStars(g, n, seed, ymax) { let s = seed; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < n; i++) { g.globalAlpha = .2 + r() * .65; g.fillStyle = '#fff'; g.beginPath(); g.arc(20 + r() * 1040, 30 + r() * (ymax - 30), 2.5, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }

/* ---------- 1: لوحة النتيجة ---------- */
function csBoard(g, d, im) {
  g.fillStyle = '#09090b'; g.fillRect(0, 0, CS_W, CS_H);
  let gr = g.createRadialGradient(540, 422, 0, 540, 422, 660); gr.addColorStop(0, 'rgba(230,200,134,.30)'); gr.addColorStop(1, 'rgba(230,200,134,0)'); g.fillStyle = gr; g.fillRect(0, 0, CS_W, CS_H);
  gr = g.createRadialGradient(540, 2150, 0, 540, 2150, 820); gr.addColorStop(0, 'rgba(230,200,134,.12)'); gr.addColorStop(1, 'rgba(230,200,134,0)'); g.fillStyle = gr; g.fillRect(0, 0, CS_W, CS_H);
  for (let a = 0; a < 360; a += 18) { const rg = g.createRadialGradient(540, 434, 60, 540, 434, 760); rg.addColorStop(0, 'rgba(230,200,134,.10)'); rg.addColorStop(1, 'rgba(230,200,134,0)'); g.fillStyle = rg; g.beginPath(); g.moveTo(540, 434); g.arc(540, 434, 760, a * Math.PI / 180, (a + 6) * Math.PI / 180); g.closePath(); g.fill(); }
  csBox(g, 405, 110, 270, 74, 37, 'rgba(230,200,134,.10)', 'rgba(230,200,134,.35)');
  csText(g, d.title, 540, 148, 34, {color: '#e6c886', max: 240});
  csText(g, d.date, 540, 219, 30, {color: '#a99f8d'});
  csAvatar(g, im.av, 540, 434, 150);
  csBadge(g, 540, 556, 62, '#' + d.rank, csMedal(g, d.rank, 540, 556, 54), '#0f0e0c');
  csText(g, d.name + (d.flag ? ' ' + d.flag : ''), 540, 696, 72, {weight: 800, max: 900});
  csText(g, d.done, 540, 771, 34, {color: '#c9bda6'});
  csText(g, csNum(d.score), 540, 935, 210, {weight: 900, dir: 'ltr', color: () => csGold(g, 830, 1040)});
  csText(g, ch('نقطة', 'points'), 540, 1060, 38, {color: '#c9bda6'});
  const pill = ch('المركز ', 'Rank ') + d.rank + ch(' من ', ' of ') + csNum(d.total) + csPlayers(d.total) + (d.total > 1 ? ch(' · أفضل من ', ' · better than ') + '\u2066' + d.better + '%\u2069' : '');
  g.font = '400 35px AppArabic, sans-serif'; const pw = Math.min(900, g.measureText(pill).width + 80), px = 540 - pw / 2;
  csRR(g, px, 1115, pw, 83, 42); gr = g.createLinearGradient(px, 0, px + pw, 0); gr.addColorStop(0, 'rgba(230,200,134,.06)'); gr.addColorStop(1, 'rgba(230,200,134,.16)'); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(230,200,134,.45)'; g.stroke();
  csText(g, pill, 540, 1157, 35, {color: '#f3d99c', max: pw - 50});
  [[d.correct + '/10', ch('إجابات صحيحة', 'correct')], [d.s2[0], d.s2[1]], [d.avg + (uiLocale() === 'en' ? 's' : 'ث'), ch('متوسط سرعتي', 'avg. speed')]].forEach(([v, l], i) => {
    const x = [706, 398, 90][i]; csBox(g, x, 1233, 284, 161, 34, 'rgba(255,255,255,.04)', 'rgba(230,200,134,.22)');
    csText(g, v, x + 142, 1295, 54, {weight: 700, color: '#f3d99c', dir: 'ltr', max: 250}); csText(g, l, x + 142, 1352, 27, {color: '#a99f8d', max: 250});
  });
  d.answers.forEach((ok, i) => { const cx = 819 - i * 62, cy = 1447; g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.fillStyle = ok ? 'rgba(143,214,165,.18)' : 'rgba(255,120,120,.12)'; g.fill(); g.lineWidth = 2; g.strokeStyle = ok ? 'rgba(143,214,165,.5)' : 'rgba(255,120,120,.4)'; g.stroke(); csText(g, ok ? '✓' : '✗', cx, cy + 1, 24, {color: ok ? '#8fd6a5' : '#ff8f8f', dir: 'ltr'}); });
  csBrand(g, im.icon);
}

/* ---------- 2: منصة الليل ---------- */
function csNight(g, d, im) {
  let gr = g.createLinearGradient(0, 0, 0, CS_H); gr.addColorStop(0, '#141a33'); gr.addColorStop(.48, '#0d0f1c'); gr.addColorStop(1, '#08080a'); g.fillStyle = gr; g.fillRect(0, 0, CS_W, CS_H);
  csStars(g, 70, 7, 880);
  const m = document.createElement('canvas'); m.width = m.height = 200; const mg = m.getContext('2d');
  mg.fillStyle = '#f1dfb2'; mg.beginPath(); mg.arc(92, 108, 70, 0, Math.PI * 2); mg.fill(); mg.globalCompositeOperation = 'destination-out'; mg.beginPath(); mg.arc(122, 88, 62, 0, Math.PI * 2); mg.fill();
  g.drawImage(m, 80, 90);
  gr = g.createRadialGradient(540, 768, 0, 540, 768, 520); gr.addColorStop(0, 'rgba(230,200,134,.30)'); gr.addColorStop(1, 'rgba(230,200,134,0)'); g.fillStyle = gr; g.fillRect(0, 0, CS_W, CS_H);
  csText(g, d.kind === 'daily' ? d.date : d.title + ' · ' + d.date, 990, 142, 34, {color: '#cfc4ae', align: 'right', max: 700});
  csText(g, ch('تحدّي', 'Mushafi'), 990, 222, 86, {weight: 900, align: 'right'}); csText(g, ch('مصحفي', 'Challenge'), 990, 318, 86, {weight: 900, align: 'right'});
  csAvatar(g, im.av, 540, 564, 160, 12, 'rgba(230,200,134,.5)');
  csBadge(g, 540, 698, 60, '#' + d.rank, csMedal(g, d.rank, 540, 698, 52), '#10131f');
  csText(g, d.name + (d.flag ? ' ' + d.flag : ''), 540, 830, 70, {weight: 800, max: 900});
  csText(g, csNum(d.score) + ch(' نقطة', ' points'), 540, 904, 44, {weight: 800, color: '#f3d99c'});
  // podium: 3 (right) · 1 (middle) · 2 (left); the player's block glows when they are in the top three
  [[3, 698, 150], [1, 404, 240], [2, 110, 185]].forEach(([rk, x, h]) => {
    const y = 1270 - h; g.save(); if (rk === d.rank) { g.shadowColor = 'rgba(243,217,156,.65)'; g.shadowBlur = 70; }
    csTopRR(g, x, y, 272, h, 30); const f = g.createLinearGradient(0, y, 0, 1270);
    if (rk === 1) { f.addColorStop(0, '#fff0c8'); f.addColorStop(1, '#b28a44'); } else if (rk === 2) { f.addColorStop(0, '#e9e9ef'); f.addColorStop(1, '#8f9099'); } else { f.addColorStop(0, '#f0c39a'); f.addColorStop(1, '#9a6238'); }
    g.fillStyle = f; g.fill(); g.restore();
    if (rk === d.rank) { csTopRR(g, x - 3, y - 3, 278, h + 3, 32); g.lineWidth = 6; g.strokeStyle = '#f3d99c'; g.stroke(); }
    const pic = im.top[rk - 1]; if (pic) csAvatar(g, pic, x + 136, y - 6, 50, 6, 'rgba(0,0,0,0)', '#10131f');
    csText(g, String(rk), x + 136, y + (pic ? 95 : 70), 76, {weight: 900, color: '#1b150a', dir: 'ltr'});
  });
  gr = g.createLinearGradient(90, 0, 990, 0); gr.addColorStop(0, 'rgba(230,200,134,0)'); gr.addColorStop(.5, '#e6c886'); gr.addColorStop(1, 'rgba(230,200,134,0)'); csRR(g, 90, 1270, 900, 14, 7); g.fillStyle = gr; g.fill();
  const items = [['#' + d.rank, ch('من ', 'of ') + csNum(d.total) + csPlayers(d.total)], [d.correct + '/10', ch('صحيحة', 'correct')], [d.s2[0], d.s2[2]]];
  const ws = items.map(([v, l]) => { g.font = '700 52px AppArabic, sans-serif'; const a = g.measureText(v).width; g.font = '400 27px AppArabic, sans-serif'; return Math.max(a, g.measureText(l).width) + 64; });
  let x = 540 + (ws.reduce((a, b) => a + b, 0) + 22 * 2) / 2;
  items.forEach(([v, l], i) => { x -= ws[i]; csBox(g, x, 1320, ws[i], 143, 30, 'rgba(255,255,255,.05)', 'rgba(230,200,134,.3)'); csText(g, v, x + ws[i] / 2, 1375, 52, {weight: 700, color: '#f3d99c', dir: 'ltr'}); csText(g, l, x + ws[i] / 2, 1428, 27, {color: '#b8ad98'}); x -= 22; });
  csBrand(g, im.icon);
}

/* ---------- 3: البطاقة الذهبية ---------- */
function csCard(g, d, im) {
  g.fillStyle = '#09090b'; g.fillRect(0, 0, CS_W, CS_H);
  let gr = g.createRadialGradient(540, 730, 0, 540, 730, 800); gr.addColorStop(0, 'rgba(230,200,134,.16)'); gr.addColorStop(1, 'rgba(230,200,134,0)'); g.fillStyle = gr; g.fillRect(0, 0, CS_W, CS_H);
  [[110, 80, 40], [230, 970, 30], [980, 50, 36], [1200, 990, 46], [1440, 120, 28], [70, 700, 24]].forEach(([t, l, s]) => { g.save(); g.shadowColor = 'rgba(243,223,174,.9)'; g.shadowBlur = 18; csText(g, '✦', l + s / 2, t + s / 2, s, {color: '#f3dfae', dir: 'ltr'}); g.restore(); });
  g.save(); g.translate(540, 735); g.rotate(-3 * Math.PI / 180); g.translate(-540, -735);
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 120; g.shadowOffsetY = 40; csRR(g, 150, 120, 780, 1230, 60);
  gr = g.createLinearGradient(150, 120, 930, 1350); [[0, '#fff3d1'], [.25, '#c79c52'], [.5, '#7d5a24'], [.75, '#e8c98a'], [1, '#a37a36']].forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fill(); g.restore();
  csRR(g, 164, 134, 752, 1202, 48); g.save(); g.clip();
  gr = g.createRadialGradient(540, 374, 0, 540, 374, 700); gr.addColorStop(0, '#3a2e19'); gr.addColorStop(.7, '#141210'); gr.addColorStop(1, '#141210'); g.fillStyle = gr; g.fillRect(164, 134, 752, 1202);
  gr = g.createLinearGradient(164, 134, 916, 1336); gr.addColorStop(.35, 'rgba(255,240,200,0)'); gr.addColorStop(.48, 'rgba(255,240,200,.14)'); gr.addColorStop(.6, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(164, 134, 752, 1202);
  csText(g, d.title, 872, 196, 32, {color: '#e6c886', align: 'right', max: 400});
  csText(g, d.date, 872, 240, 26, {color: '#a99f8d', align: 'right', max: 400});
  csRR(g, 208, 174, 110, 110, 30); g.fillStyle = csGoldDiag(g, 208, 174, 110); g.fill(); csText(g, '#' + d.rank, 263, 231, d.rank > 99 ? 38 : 56, {weight: 900, color: '#1b150a', dir: 'ltr', max: 96});
  csAvatar(g, im.av, 540, 454, 160, 10, 'rgba(0,0,0,0)');
  csText(g, d.name + (d.flag ? ' ' + d.flag : ''), 540, 684, 66, {weight: 800, max: 680});
  csText(g, ch('بطل تحدّي مصحفي', 'Mushafi Challenge hero'), 540, 752, 30, {color: '#c9bda6'});
  csText(g, csNum(d.score), 540, 864, 140, {weight: 900, dir: 'ltr', color: () => csGold(g, 790, 940), max: 660});
  csText(g, d.unit, 540, 958, 32, {color: '#c9bda6'});
  [[ch('الترتيب', 'Rank'), '#' + d.rank + '/' + csNum(d.total)], [ch('صحيحة', 'Correct'), d.correct + '/10'], [d.s2[2], d.s2[0]], [ch('السلسلة', 'Streak'), '🔥' + d.streak]].forEach(([l, v], i) => {
    const x = i % 2 ? 208 : 549, y = i < 2 ? 1082 : 1198; csBox(g, x, y, 323, 98, 26, 'rgba(0,0,0,.35)', 'rgba(230,200,134,.3)');
    csText(g, l, x + 300, y + 49, 30, {color: '#c9bda6', align: 'right', max: 120}); csText(g, v, x + 22, y + 49, 40, {weight: 700, color: '#f3d99c', align: 'left', dir: 'ltr', max: 170});
  });
  g.restore(); g.restore();
  csBrand(g, im.icon);
}

function csBase() {
  const me = liveProfile() || {name: ch('لاعب', 'Player'), avatar: 'guest', cc: ''}; let streak = 0;
  try { streak = ChallengeCore.stats(challengeProgress(), challengeBank).streak; } catch (e) {}
  const date = new Date().toLocaleDateString(uiLocale() === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', {weekday: 'long', day: 'numeric', month: 'long'});
  return {name: me.name, avatar: me.avatar || 'guest', flag: csFlag(me.cc), streak, date};
}
const csBetter = (rank, total) => total > 1 ? Math.floor(100 * (total - rank) / (total - 1)) : 100;
/** Today's daily challenge result (from the server). */
function csDailyData() {
  const r = lvDailyToday(), f = r?.final; if (!f) return null;
  return {...csBase(), kind: 'daily', title: '🏆 ' + ch('تحدّي اليوم', 'Daily challenge'), done: ch('أكملت تحدّي مصحفي اليوم', 'Finished today’s Mushafi Challenge'), unit: ch('نقطة اليوم', 'points today'),
    score: f.score, rank: f.rank, total: f.total, better: csBetter(f.rank, f.total), correct: f.correct, avg: ((f.avgMs || 0) / 1000).toFixed(1),
    s2: ['⭐ ' + f.stars, ch('نجمة من 30', 'stars of 30'), ch('النجوم', 'Stars')],
    answers: (f.review || []).map(q => q.mine === q.correct), top: (f.top || []).slice(0, 3).map(x => x.avatar || 'guest')};
}
/** A finished live match (quick match or friends' room). */
function csLiveData(st) {
  const me = st?.players?.find(p => p.id === st.me), f = st?.final; if (!me || !f?.stats) return null;
  const quick = !!st.quick, best = f.stats.bestMs != null ? (f.stats.bestMs / 1000).toFixed(1) + (uiLocale() === 'en' ? 's' : 'ث') : '–';
  const b = csBase(); b.avatar = me.avatar || b.avatar; b.name = me.name || b.name; if (me.cc) b.flag = csFlag(me.cc);
  return {...b, kind: quick ? 'quick' : 'friends', title: (quick ? '⚡ ' + ch('منافسة سريعة', 'Quick match') : '👥 ' + ch('مع أصدقائي', 'With friends')),
    done: me.rank === 1 ? ch('فزت بالمركز الأول! 🎉', 'I won first place! 🎉') : ch('أنهيت المنافسة في تحدّي مصحفي', 'Finished a Mushafi Challenge match'), unit: ch('نقطة في المنافسة', 'match points'),
    score: f.stats.score, rank: me.rank, total: st.players.length, better: csBetter(me.rank, st.players.length), correct: f.stats.correct, avg: ((f.stats.avgMs || 0) / 1000).toFixed(1),
    s2: ['⚡ ' + best, ch('أسرع إجابة', 'fastest answer'), ch('أسرع إجابة', 'Fastest')],
    answers: (f.review || []).map(q => q.mine === q.correct), top: st.players.slice(0, 3).map(p => p.avatar || 'guest')};
}
async function csRender(kind, d) {
  await scFonts();
  const [av, icon, ...top] = await Promise.all([scImage('images/avatars/' + d.avatar + '.webp'), scImage('images/mushafi-official-icon.png'), ...d.top.map(a => scImage('images/avatars/' + a + '.webp'))]);
  const c = document.createElement('canvas'); c.width = CS_W; c.height = CS_H; const g = c.getContext('2d');
  ({board: csBoard, night: csNight, card: csCard})[kind](g, d, {av, icon, top});
  return c;
}

/* ---------- the picker sheet ---------- */
async function lvShareSheet(d = csDailyData()) {
  if (!d) return lvDailyShare();
  document.querySelector('.lv-sheet-wrap')?.remove();
  let pick = CS_DESIGNS.some(x => x[0] === localStorage.chShareDesign) ? localStorage.chShareDesign : 'board';
  const w = document.createElement('div'); w.className = 'lv-sheet-wrap';
  w.innerHTML = '<div class="lv-sheet cs-sheet" role="dialog" aria-modal="true"><i class="lv-grab"></i><h3>' + ch('شارك نتيجتك', 'Share your result') + '</h3><p class="cs-sub">' + ch('اختر الشكل اللي يعجبك', 'Pick the look you like') + '</p>' +
    '<div class="cs-prev"><div class="cs-spin"></div><img alt="" id="cs-big"></div>' +
    '<div class="cs-thumbs">' + CS_DESIGNS.map(([id, ar, en]) => '<button type="button" data-cs="' + id + '"><span><img alt=""></span>' + ch(ar, en) + '</button>').join('') + '</div>' +
    '<div class="cs-actions"><button type="button" class="lv-outline" id="cs-save">' + ch('حفظ في الصور', 'Save to photos') + '</button><button type="button" class="lv-gold" id="cs-share">' + ch('مشاركة', 'Share') + '</button></div></div>';
  w.addEventListener('click', e => { if (e.target === w) lvSheetClose(); });
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('up')); lvSound('pop', .7);
  const canvases = {}, big = w.querySelector('#cs-big');
  const show = id => {
    pick = id; localStorage.chShareDesign = id;
    w.querySelectorAll('[data-cs]').forEach(b => b.classList.toggle('on', b.dataset.cs === id));
    if (canvases[id]) { big.classList.remove('in'); void big.offsetWidth; big.src = canvases[id].toDataURL('image/jpeg', .85); big.classList.add('in'); w.querySelector('.cs-prev').classList.add('ready'); }
  };
  w.querySelectorAll('[data-cs]').forEach(b => b.addEventListener('click', () => { lvSound('star1', .6); liveBuzz('tap'); show(b.dataset.cs); }));
  const name = () => 'mushafi-challenge-' + d.kind + '-' + ChallengeCore.day() + '.png';
  w.querySelector('#cs-share').addEventListener('click', async () => { if (canvases[pick]) { await scDeliver(canvases[pick], name(), 'share'); } });
  w.querySelector('#cs-save').addEventListener('click', async () => { if (canvases[pick]) { await scDeliver(canvases[pick], name(), 'save'); } });
  show(pick);
  for (const [id] of [CS_DESIGNS.find(x => x[0] === pick), ...CS_DESIGNS.filter(x => x[0] !== pick)]) {
    canvases[id] = await csRender(id, d); if (!w.isConnected) return;
    w.querySelector('[data-cs="' + id + '"] img').src = canvases[id].toDataURL('image/jpeg', .6);
    if (id === pick) show(id);
  }
}
