'use strict';
/* «المناسبات الإسلامية» — the year as a night sky. Drag the time ruler and the moon follows the hijri day,
   the sky takes the month's colour, and each occasion changes the scene: lanterns in Ramadan, light in the
   last ten, fireworks on the two Eids, the Kaaba in the ten days of Dhul-Hijjah, Arafah's mount, the full
   moon on the white days. Tapping the moon jumps to the next occasion. The virtues and their sources are the
   prayer page's own (PP_INFO); nothing religious is written here. Hijri dates follow ppHijri, so the user's
   hijri adjustment applies. */
(function () {
  const $ = id => document.getElementById(id);
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  // Dates and Hijri month names follow the app language; Arabic stays as it was.
  const ocLang = () => typeof uiLocale === 'function' ? uiLocale() : 'ar';
  const ocLocale = () => ocLang() !== 'ar' ? ocLang() + '-u-ca-gregory' : 'ar-SA-u-ca-gregory-nu-arab';
  const monthName = m => ocLang() !== 'ar' && typeof uiTranslate === 'function' ? uiTranslate(MONTHS[m - 1]) : MONTHS[m - 1];
  const I = n => { try { return uiIcon(n) } catch (e) { return '' } };
  const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  const MIN = -40, MAX = 400, SP = 15; // days shown before/after today, ruler px per day
  // Which of PP_INFO's points each occasion shows
  const PICK = { ramadan: 1, lastten: 1, fitr: 1, adha: 1 };
  const S = { raf: 0, pos: 0, vel: 0, drag: false, target: null, last: null, days: null, occ: null, story: '', col: null, par: [0, 0], L: null, fw: [], fwT: 0, W: 0, H: 0, dpr: 1 };

  function hijri(date) {
    if (typeof ppHijri === 'function') { const h = ppHijri(date); if (h && h.d) return h }
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)));
    const g = k => +(p.find(x => x.type === k)?.value || '').replace(/\D/g, ''); return { d: g('day'), m: g('month'), y: g('year') };
  }
  // What a hijri day is: the occasion its story tells, and the scene it paints. star: 2 major, 1 minor.
  function dayInfo(h) {
    const { d, m } = h;
    if (m === 1 && d === 1) return { id: 'newyear', n: 'رأس السنة الهجرية', kick: 'عام هجري جديد', scene: 'newyear', star: 1 };
    if (m === 1 && d === 9) return { id: 'tasua', n: 'تاسوعاء', kick: 'صيام', scene: 'fast', star: 1 };
    if (m === 1 && d === 10) return { id: 'ashura', n: 'يوم عاشوراء', kick: 'صيام', scene: 'fast', star: 2 };
    if (m === 9) {
      if (d === 1) return { id: 'ramadan', n: 'أهلًا رمضان', kick: 'أول يوم من الشهر الكريم', scene: 'ramadan', star: 2 };
      if (d === 21) return { id: 'lastten', n: 'العشر الأواخر', kick: 'تحرَّ ليلة القدر', scene: 'qadr', star: 2 };
      return d > 21 ? { id: 'lastten', n: 'العشر الأواخر', kick: `اليوم ${AR(d)} من رمضان`, scene: 'qadr', soft: 1 } : { id: 'ramadan', n: 'رمضان', kick: `اليوم ${AR(d)} من رمضان`, scene: 'ramadan', soft: 1 };
    }
    if (m === 10 && d === 1) return { id: 'fitr', n: 'عيد الفطر', kick: 'عيدكم مبارك', scene: 'eid', star: 2 };
    if (m === 10 && d === 2) return { id: 'shawwal', n: 'ست من شوال', kick: 'صيام', scene: 'fast', star: 1 };
    if (m === 12 && d <= 13) {
      if (d === 8) return { id: 'tarwiyah', n: 'يوم التروية', kick: 'الحجاج إلى منى', scene: 'hajj', star: 1 };
      if (d === 9) return { id: 'arafah', n: 'يوم عرفة', kick: 'خير يوم طلعت عليه الشمس للحاج', scene: 'arafah', star: 2 };
      if (d === 10) return { id: 'adha', n: 'عيد الأضحى', kick: 'عيدكم مبارك', scene: 'eid', star: 2 };
      if (d >= 11) return { id: 'tashreeq', n: 'أيام التشريق', kick: `اليوم ${AR(d - 10)} من أيام التشريق`, scene: 'eid', star: d === 11 ? 1 : 0, soft: d > 11 };
      return { id: 'dhul10', n: 'عشر ذي الحجة', kick: d === 1 ? 'أفضل أيام الدنيا تبدأ' : `اليوم ${AR(d)} من العشر`, scene: 'hajj', star: d === 1 ? 1 : 0, soft: d > 1 };
    }
    if (d >= 13 && d <= 15) return { id: 'white', n: 'الأيام البيض', kick: `اليوم ${AR(d - 12)} من ثلاثة`, scene: 'white', star: d === 13 ? 1 : 0, soft: d > 13 };
    return null;
  }
  // Sky colour of the month: Ramadan indigo, Dhul-Hijjah warm amber, Muharram teal, the Eid days warm, else deep night
  function tint(h) { if (h.m === 9) return [[34, 28, 78], [10, 8, 30]]; if (h.m === 12) return [[78, 48, 22], [22, 12, 6]]; if (h.m === 1) return [[18, 56, 66], [5, 16, 22]]; if (h.m === 10 && h.d <= 3) return [[70, 46, 30], [20, 10, 12]]; return [[26, 36, 70], [6, 8, 20]] }

  function buildDays() {
    const n = new Date(), days = [];
    for (let k = MIN; k <= MAX; k++) { const date = new Date(n.getFullYear(), n.getMonth(), n.getDate() + k, 12), h = hijri(date); days.push({ k, date, h, o: dayInfo(h) }) }
    S.days = days; S.occ = days.filter(x => x.o && x.o.star && x.k > 0);
  }
  const at = k => S.days[Math.max(0, Math.min(S.days.length - 1, Math.round(k) - MIN))];
  const wd = (date, o) => new Intl.DateTimeFormat(ocLocale(), Object.assign({ weekday: 'long' }, o || {})).format(date);
  // The shared text stays Arabic, whatever the app language.
  const wdAr = (date, o) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', Object.assign({ weekday: 'long' }, o || {})).format(date);
  // Lines worked out from the calendar only
  function smart(x) {
    const o = x.o; if (!o) return null;
    if (o.id === 'ramadan' && x.h.d === 1 && x.k >= 10) { const p = Math.ceil(604 / x.k); return [`لتختم القرآن قبل رمضان: ${AR(p)} ${p > 10 ? 'صفحة' : 'صفحات'} يوميًا من اليوم`, '📖'] }
    if (o.id === 'white' && x.h.d === 13) return [`تبدأ ${wd(x.date)}، وتنتهي ${wd(new Date(x.date.getTime() + 2 * 864e5))}`, '🌕'];
    if (o.id === 'lastten' && x.h.d === 21) return ['ليالي الوتر: ٢١ · ٢٣ · ٢٥ · ٢٧ · ٢٩', '✨'];
    if (o.star) return [`يوافق ${wd(x.date, { day: 'numeric', month: 'long' })}`, '📅'];
    return null;
  }
  function virtue(id) { const v = typeof PP_INFO === 'object' && PP_INFO[id]; if (!v) return null; return v.points[PICK[id] || 0] || v.points[0] }

  /* ---------- Drawing ---------- */
  let g = null, moonTex = null;
  const STARS = Array.from({ length: 240 }, () => ({ x: Math.random(), y: Math.random() * .75, z: Math.random(), p: Math.random() * 6 }));
  function texture() {
    if (moonTex) return; moonTex = document.createElement('canvas'); moonTex.width = moonTex.height = 512;
    const m = moonTex.getContext('2d'), c = 256, gr = m.createRadialGradient(c - 60, c - 70, 20, c, c, 256);
    gr.addColorStop(0, '#fbf3df'); gr.addColorStop(.7, '#e9dcbd'); gr.addColorStop(1, '#cdbd98'); m.fillStyle = gr; m.beginPath(); m.arc(c, c, 256, 0, 7); m.fill();
    let s = 7; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    m.globalCompositeOperation = 'multiply';
    for (const [x, y, r] of [[-.25, -.25, .32], [.2, -.1, .26], [-.05, .3, .22], [.35, .3, .15], [-.4, .15, .14]]) { const q = m.createRadialGradient(c + x * 256, c + y * 256, 0, c + x * 256, c + y * 256, r * 256); q.addColorStop(0, 'rgba(150,135,110,.55)'); q.addColorStop(1, 'rgba(150,135,110,0)'); m.fillStyle = q; m.beginPath(); m.arc(c + x * 256, c + y * 256, r * 256, 0, 7); m.fill() }
    for (let i = 0; i < 70; i++) { const a = R() * 7, rr = Math.sqrt(R()) * 230, x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr, r = R() * 14 + 2; m.strokeStyle = 'rgba(120,105,85,.35)'; m.lineWidth = 1.5; m.beginPath(); m.arc(x, y, r, 0, 7); m.stroke(); m.fillStyle = 'rgba(140,125,100,.2)'; m.fill() }
  }
  function drawMoon(cx, cy, R, day, glow) {
    const age = Math.max(.045, Math.min(.98, day / 29.53)), waxing = age < .5, lit = (1 - Math.cos(age * 2 * Math.PI)) / 2;
    const halo = g.createRadialGradient(cx, cy, R * .9, cx, cy, R * (2.4 + glow));
    halo.addColorStop(0, `rgba(255,238,200,${.08 + lit * .3})`); halo.addColorStop(1, 'rgba(255,238,200,0)'); g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, R * (2.4 + glow), 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    g.globalAlpha = .13; g.drawImage(moonTex, cx - R, cy - R, R * 2, R * 2); g.globalAlpha = 1; // earthshine
    // the lit part lies between the limb and the terminator; waxing is lit on the right
    const c2 = Math.cos(age * 2 * Math.PI); g.beginPath();
    for (let i = 0; i <= 40; i++) { const y = -R + 2 * R * i / 40, w = Math.sqrt(Math.max(0, R * R - y * y)); g.lineTo(cx + (waxing ? w : -w), cy + y) }
    for (let i = 40; i >= 0; i--) { const y = -R + 2 * R * i / 40, w = Math.sqrt(Math.max(0, R * R - y * y)); g.lineTo(cx + (waxing ? c2 * w : -c2 * w), cy + y) }
    g.closePath(); g.clip(); g.drawImage(moonTex, cx - R, cy - R, R * 2, R * 2); g.restore();
  }
  function lantern(x, y, s, t, ph) {
    const d = S.dpr; g.save(); g.translate(x, y); g.rotate(Math.sin(t / 900 + ph) * .06);
    g.strokeStyle = 'rgba(255,215,140,.4)'; g.lineWidth = d; g.beginPath(); g.moveTo(0, -y); g.lineTo(0, 0); g.stroke();
    const gl = g.createRadialGradient(0, s * .7, 0, 0, s * .7, s * 2.2); gl.addColorStop(0, `rgba(255,190,90,${.38 + .12 * Math.sin(t / 260 + ph)})`); gl.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, s * .7, s * 2.2, 0, 7); g.fill();
    g.fillStyle = '#d9a64e'; g.beginPath(); g.moveTo(-s * .3, 0); g.lineTo(s * .3, 0); g.lineTo(s * .48, s * .26); g.lineTo(-s * .48, s * .26); g.fill();
    const body = g.createLinearGradient(0, s * .26, 0, s * 1.1); body.addColorStop(0, '#ffe2a6'); body.addColorStop(1, '#f2b45c'); g.fillStyle = body;
    g.beginPath(); g.moveTo(-s * .48, s * .26); g.lineTo(s * .48, s * .26); g.lineTo(s * .36, s * 1.1); g.lineTo(-s * .36, s * 1.1); g.fill();
    g.strokeStyle = 'rgba(140,95,35,.8)'; g.lineWidth = s * .045; for (const f of [-.16, .16]) { g.beginPath(); g.moveTo(f * s, s * .26); g.lineTo(f * s * .8, s * 1.1); g.stroke() }
    g.fillStyle = '#d9a64e'; g.fillRect(-s * .4, s * 1.1, s * .8, s * .14); g.beginPath(); g.arc(0, s * 1.3, s * .08, 0, 7); g.fill(); g.restore();
  }
  function kaaba(x, y, s, glow) {
    g.save(); const gl = g.createRadialGradient(x, y, 0, x, y, s * 2.6); gl.addColorStop(0, `rgba(255,210,130,${.25 * glow})`); gl.addColorStop(1, 'rgba(255,210,130,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, s * 2.6, 0, 7); g.fill();
    g.fillStyle = '#0c0a08'; g.beginPath(); g.moveTo(x - s * .62, y - s * .3); g.lineTo(x + s * .05, y - s * .5); g.lineTo(x + s * .62, y - s * .32); g.lineTo(x + s * .62, y + s * .5); g.lineTo(x + s * .05, y + s * .72); g.lineTo(x - s * .62, y + s * .52); g.fill();
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(x + s * .05, y - s * .5); g.lineTo(x + s * .62, y - s * .32); g.lineTo(x + s * .62, y + s * .5); g.lineTo(x + s * .05, y + s * .72); g.fill();
    g.strokeStyle = '#e8b65e'; g.lineWidth = s * .07; g.beginPath(); g.moveTo(x - s * .62, y - s * .1); g.lineTo(x + s * .05, y + s * .1); g.lineTo(x + s * .62, y - s * .1); g.stroke();
    g.fillStyle = '#e8b65e'; g.fillRect(x + s * .2, y + s * .2, s * .14, s * .32); g.restore();
  }
  function mountain(t, a) {
    const { W, H, dpr } = S; g.save(); g.globalAlpha = a; const base = H * .66; g.fillStyle = '#120c07';
    g.beginPath(); g.moveTo(0, base + H * .05); g.quadraticCurveTo(W * .3, base - H * .02, W * .5, base - H * .1); g.quadraticCurveTo(W * .7, base - H * .02, W, base + H * .04); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 160; i++) { const x = ((i * 97) % 100) / 100 * W, y = base + ((i * 53) % 40) / 40 * H * .1 + Math.abs(x - W / 2) / W * H * .06; g.fillStyle = `rgba(255,250,235,${.35 + .4 * Math.abs(Math.sin(t / 700 + i))})`; g.beginPath(); g.arc(x, y, 1.1 * dpr, 0, 7); g.fill() }
    g.restore();
  }
  function fireworks(t) {
    const { W, H, dpr } = S;
    if (t - S.fwT > 650) { S.fwT = t; const x = W * (.15 + Math.random() * .7), y = H * (.12 + Math.random() * .3), c = Math.random() < .7 ? [255, 214, 140] : [255, 245, 225], ps = []; for (let i = 0; i < 46; i++) { const a = i / 46 * 7, v = (1.5 + Math.random() * 1.6) * dpr; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v }) } S.fw.push({ ps, born: t, c }) }
    for (const f of S.fw) { const life = (t - f.born) / 1500; if (life > 1) continue; g.fillStyle = `rgba(${f.c[0]},${f.c[1]},${f.c[2]},${(1 - life) * S.L.eid})`; for (const p of f.ps) { p.x += p.vx; p.y += p.vy; p.vy += .03 * dpr; p.vx *= .985; p.vy *= .985; g.beginPath(); g.arc(p.x, p.y, 1.6 * dpr, 0, 7); g.fill() } }
    while (S.fw.length && t - S.fw[0].born > 1600) S.fw.shift();
  }
  function size() {
    const c = $('ocSky'), rc = $('ocRc'); if (!c || !rc) return;
    S.dpr = Math.min(2, devicePixelRatio || 1); S.W = c.width = c.clientWidth * S.dpr; S.H = c.height = c.clientHeight * S.dpr;
    rc.width = rc.clientWidth * S.dpr; rc.height = rc.clientHeight * S.dpr; g = c.getContext('2d');
  }
  function moonBox() { const c = $('ocSky'); const w = c.clientWidth, h = c.clientHeight; return { x: w * .5, y: h * .3, r: Math.min(w, h) * .13 } }

  function frame(t) {
    if (view !== 'occasions' || !$('ocSky')) { leave(); return }
    S.raf = requestAnimationFrame(frame); if (document.hidden) return;
    if (!S.drag) {
      if (S.target != null) { S.pos += (S.target - S.pos) * .085; if (Math.abs(S.target - S.pos) < .01) { S.pos = S.target; S.target = null } }
      else { S.pos += S.vel; S.vel *= .92; if (Math.abs(S.vel) < .02) { S.vel = 0; S.pos += (Math.round(S.pos) - S.pos) * .2 } }
    }
    S.pos = Math.max(MIN, Math.min(MAX, S.pos));
    const { W, H, dpr, L } = S, x = at(S.pos), h = x.h, want = tint(h);
    S.col = S.col.map((c, i) => c.map((v, j) => v + (want[i][j] - v) * .05));
    const sc = x.o ? x.o.scene : ''; for (const k in L) L[k] += ((k === sc ? 1 : 0) - L[k]) * .06;
    const bg = g.createLinearGradient(0, 0, 0, H), c0 = `rgb(${S.col[0].map(Math.round)})`, c1 = `rgb(${S.col[1].map(Math.round)})`;
    bg.addColorStop(0, c1); bg.addColorStop(.6, c0); bg.addColorStop(1, c1); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6dd';
    for (const s of STARS) { const xx = ((s.x * W + S.pos * s.z * 6 * dpr + S.par[0] * s.z * 20 * dpr) % W + W) % W; g.globalAlpha = (.25 + .6 * Math.abs(Math.sin(t / 1500 + s.p))) * (1 - L.white * .5); g.beginPath(); g.arc(xx, s.y * H, (s.z * 1.3 + .3) * dpr, 0, 7); g.fill() }
    g.globalAlpha = 1;
    const mR = Math.min(W, H) * (.13 + L.white * .03), mx = W * .5 + S.par[0] * 6 * dpr, my = H * .3;
    drawMoon(mx, my, mR, h.d + (S.pos - Math.round(S.pos)), L.white);
    const rq = Math.min(1, L.ramadan + L.qadr);
    if (rq > .02) { g.globalAlpha = rq; const XS = [.08, .24, .76, .92]; for (let i = 0; i < 4; i++) lantern(W * XS[i], H * (.19 + ((i * 37) % 5) * .025) - (1 - rq) * H * .2, Math.min(W, H) * (.05 + (i % 2) * .015), t, i); g.globalAlpha = 1 }
    if (L.qadr > .02) { g.save(); g.globalAlpha = L.qadr * .5; const rays = g.createLinearGradient(0, 0, 0, H * .7); rays.addColorStop(0, 'rgba(255,240,200,.35)'); rays.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = rays; for (let i = 0; i < 6; i++) { const a = -.5 + i * .2 + Math.sin(t / 3000 + i) * .03; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.sin(a) * H, my + Math.cos(a) * H); g.lineTo(mx + Math.sin(a + .06) * H, my + Math.cos(a + .06) * H); g.fill() } g.restore() }
    if (L.eid > .02) fireworks(t);
    if (L.hajj > .02) { g.save(); g.globalAlpha = L.hajj; kaaba(W * .5, H * .49 + (1 - L.hajj) * H * .1, Math.min(W, H) * .12, .7 + .3 * Math.sin(t / 800)); g.restore() }
    if (L.arafah > .02) mountain(t, L.arafah);
    if (L.newyear > .02) { g.save(); g.globalAlpha = L.newyear; g.strokeStyle = 'rgba(246,227,180,.5)'; g.lineWidth = 1.5 * dpr; g.setLineDash([2 * dpr, 6 * dpr]); g.beginPath(); g.arc(mx, my, mR * 1.6 + Math.sin(t / 600) * 4 * dpr, 0, 7); g.stroke(); g.restore() }
    const k = Math.round(S.pos); if (k !== S.last) { S.last = k; const d = at(k); if (d.o && d.o.star && S.drag) { try { window.AndroidReader?.haptic?.(0) } catch (e) { } } onDay(d) }
    ruler();
  }
  function onDay(x) {
    const h = x.h; $('ocD').textContent = `${AR(h.d)} ${monthName(h.m)}`;
    $('ocS').textContent = `${AR(h.y)} هـ · ${wd(x.date, { day: 'numeric', month: 'long', year: 'numeric' })}`;
    $('ocAway').textContent = x.k === 0 ? 'اليوم' : x.k === 1 ? 'غدًا' : x.k === -1 ? 'أمس' : x.k > 0 ? `بعد ${AR(x.k)} يومًا` : `قبل ${AR(-x.k)} يومًا`;
    $('ocToday').classList.toggle('on', Math.abs(x.k) > 2);
    const o = x.o, key = o ? o.id + (o.soft ? 's' + x.k : '') : 'none' + x.k;
    if (key === S.story) return; S.story = key;
    const st = $('ocStory'); st.classList.remove('on'); clearTimeout(onDay.h);
    onDay.h = setTimeout(() => {
      if (!$('ocStory')) return;
      if (!o) { const nx = S.occ.find(y => y.k > x.k); st.innerHTML = `<p class="oc-quiet">لا مناسبة في هذا اليوم${nx ? `<br>القادمة: <b>${nx.o.n.replace('أهلًا ', '')}</b> بعد ${AR(nx.k - x.k)} يومًا` : ''}</p>`; st.classList.add('on'); return }
      const v = virtue(o.id), sm = smart(x);
      st.innerHTML = `<span class="oc-kick">${o.kick}</span><h2 class="oc-title">${o.n.split(' ').map((w, i) => `<span style="transition-delay:${i * .09}s">${w}</span>`).join(' ')}</h2>
        ${v ? `<p class="oc-virtue">${v[0]}<small>${v[1]}</small></p>` : ''}
        ${sm ? `<div class="oc-smart"><i aria-hidden="true">${sm[1]}</i><span>${sm[0]}</span></div>` : ''}
        <div class="oc-acts"><button class="oc-pill" type="button" id="ocShare">${I('share')}مشاركة</button></div>`;
      $('ocShare').onclick = () => share(x, v);
      requestAnimationFrame(() => st.classList.add('on'));
    }, 160);
  }
  async function share(x, v) {
    const o = x.o, name = o.n.replace('أهلًا ', ''), text = [name, `${AR(x.h.d)} ${MONTHS[x.h.m - 1]} ${AR(x.h.y)} هـ · ${wdAr(x.date, { day: 'numeric', month: 'long', year: 'numeric' })}`, '', v ? v[0] : '', v ? v[1] : '', '', 'من تطبيق مصحفي'].filter((l, i, a) => l || (a[i - 1] && i < a.length - 1)).join('\n');
    try { if (window.AndroidReader?.shareText) AndroidReader.shareText(text); else if (navigator.share) await navigator.share({ title: name, text }); else { await copyPlain(text); showSmallNotice('تم نسخ النص') } }
    catch (e) { if (e && e.name !== 'AbortError') try { showSmallNotice('تعذّرت المشاركة') } catch (_) { } }
  }
  function ruler() {
    const c = $('ocRc'), r = c.getContext('2d'), w = c.width, h = c.height, cx = w / 2, dpr = S.dpr, sp = SP * dpr, pos = S.pos; r.clearRect(0, 0, w, h);
    const k0 = Math.floor(pos - w / sp / 2) - 1, k1 = Math.ceil(pos + w / sp / 2) + 1;
    for (let k = k0; k <= k1; k++) {
      if (k < MIN || k > MAX) continue; const x = at(k), X = cx - (k - pos) * sp, near = Math.max(0, 1 - Math.abs(k - pos) / 9), first = x.h.d === 1;
      r.globalAlpha = Math.max(0, Math.min(1, Math.min(X, w - X) / (w * .18)));
      r.fillStyle = first ? 'rgba(246,227,180,.9)' : k === 0 ? '#6fbf92' : `rgba(246,236,214,${.25 + near * .4})`;
      const th = first ? 30 : x.h.d % 5 === 0 ? 18 : 11; r.fillRect(X - dpr * .6, h * .5 - th * dpr / 2 + 6 * dpr, 1.2 * dpr, th * dpr);
      if (first) { r.font = `800 ${12 * dpr}px AppArabic`; r.textAlign = 'center'; r.fillStyle = 'rgba(246,227,180,.95)'; r.fillText(monthName(x.h.m), X, h - 8 * dpr) }
      if (k === 0) { r.fillStyle = '#6fbf92'; r.beginPath(); r.arc(X, h * .5 + 26 * dpr, 3 * dpr, 0, 7); r.fill() }
      if (x.o && x.o.star) {
        const big = x.o.star === 2, y = h * .5 - 24 * dpr, s = (big ? 6 : 4.5) * dpr * (1 + near * .3);
        r.save(); r.shadowColor = 'rgba(246,200,120,.9)'; r.shadowBlur = 12 * dpr; r.fillStyle = big ? '#f6e3b4' : '#c9a35c'; r.beginPath(); r.moveTo(X, y - s); r.lineTo(X + s, y); r.lineTo(X, y + s); r.lineTo(X - s, y); r.fill(); r.restore();
        if (big && Math.abs(k - pos) > 1.5 && ![1, 2, 3].some(j => k - j >= MIN && at(k - j).o?.star === 2)) { r.font = `700 ${10.5 * dpr}px AppArabic`; r.textAlign = 'center'; r.fillStyle = 'rgba(246,236,214,.75)'; r.fillText(x.o.n.replace('أهلًا ', ''), X, y - 12 * dpr) }
      }
    }
    r.globalAlpha = 1;
  }
  function bind() {
    let sx = 0, p0 = 0, lx = 0, lt = 0, v = 0;
    const down = e => { S.drag = true; S.target = null; sx = lx = e.clientX; p0 = S.pos; lt = performance.now(); v = 0; try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_) { } const hn = $('ocHint'); if (hn) hn.style.opacity = 0 };
    const move = e => { if (!S.drag) return; const dx = e.clientX - sx, now = performance.now(); S.pos = p0 + dx / SP; v = (e.clientX - lx) / SP / Math.max(1, now - lt) * 16; lx = e.clientX; lt = now; S.par = [Math.max(-1, Math.min(1, dx / 200)), 0] };
    const up = () => { if (!S.drag) return; S.drag = false; S.vel = v; S.par = [0, 0] };
    for (const el of [$('ocRuler'), $('ocSky')]) { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up) }
    // tapping the moon travels to the next occasion
    $('ocSky').addEventListener('click', e => {
      if (Math.abs(e.clientX - sx) > 6) return; const r = $('ocSky').getBoundingClientRect(), m = moonBox();
      if (Math.hypot(e.clientX - r.left - m.x, e.clientY - r.top - m.y) < m.r * 1.4) { const nx = S.occ.find(y => y.k > Math.round(S.pos)) || S.occ[0]; if (nx) travel(nx.k) }
    });
    $('ocToday').onclick = () => travel(0);
  }
  function travel(k) { S.vel = 0; S.target = k; try { window.AndroidReader?.haptic?.(0) } catch (e) { } }
  function leave() { cancelAnimationFrame(S.raf); S.raf = 0; document.body.classList.remove('oc-mode'); removeEventListener('resize', size) }

  window.occasionsHome = function () {
    enterSection('occasions', 'n-more'); texture(); buildDays();
    Object.assign(S, { pos: 0, vel: 0, drag: false, target: null, last: null, story: '', par: [0, 0], fw: [], col: tint(at(0).h), L: { ramadan: 0, qadr: 0, eid: 0, hajj: 0, arafah: 0, white: 0, fast: 0, newyear: 0 } });
    document.body.classList.add('oc-mode');
    app.innerHTML = `<div class="oc" role="region" aria-label="المناسبات الإسلامية"><canvas class="oc-sky" id="ocSky" aria-hidden="true"></canvas>
      <div class="oc-ui">
        <div class="oc-top"><button class="oc-back" type="button" onclick="occasionsBack()" aria-label="رجوع">${I('back')}</button><div class="oc-when"><h1 class="oc-d" id="ocD"></h1><div class="oc-s" id="ocS"></div></div></div>
        <div class="oc-row"><span class="oc-away" id="ocAway"></span><button class="oc-today" type="button" id="ocToday">↺ العودة لليوم</button></div>
        <div class="oc-fill"></div>
        <div class="oc-story" id="ocStory" aria-live="polite"></div>
        <div class="oc-ruler" id="ocRuler" aria-label="اسحب لتتنقّل بين الأيام"><canvas id="ocRc"></canvas><div class="oc-needle"></div></div>
      </div><p class="oc-hint" id="ocHint">اسحب الزمن · المس القمر للانتقال إلى المناسبة القادمة</p></div>`;
    size(); addEventListener('resize', size); bind(); onDay(at(0));
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(frame);
  };
  window.occasionsBack = function () { leave(); moreHome() };
  window.addEventListener('load', () => {
    const previous = window.handleNativeBack;
    window.handleNativeBack = function (...args) { if (view === 'occasions' && document.querySelector('#app .oc')) { occasionsBack(); return true } return typeof previous === 'function' ? previous.apply(this, args) : false };
  });
})();
