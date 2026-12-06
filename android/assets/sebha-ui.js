'use strict';
/* «المسبحة» — a real-looking misbaha: a loop of beads around the counter, imam bead and tassel.
   Tap anywhere or drag along the string to pass a bead. Every 15 beads and the last bead of a round
   give their own vibration; the tap after a completed round starts the next one from 1. */
(function () {
  const MATS = {
    amber:   {name: 'كهرمان', sub: 'كهرمان بلطيقي برميلي', shape: 'barrel', g: ['#fff4c4', '#f8b33a', '#c4600a', '#5a2202'], tex: 'cloud', texCol: '#ffe08a', texOp: .55, glow: 'rgba(255,170,60,.65)', inner: '#ffcf6a', metal: 'gold'},
    yusr:    {name: 'يُسر مطعّم', sub: 'يُسر أسود بتطعيم فضة', shape: 'round', g: ['#9a9a9a', '#2c2c2c', '#0b0b0b', '#000'], tex: 'grain', texCol: '#555', texOp: .4, glow: 'rgba(230,230,230,.45)', inlay: '#e9edf2', metal: 'silver'},
    turq:    {name: 'فيروز', sub: 'فيروز نيسابوري بعروق', shape: 'round', g: ['#d6fff8', '#62d6c6', '#1f948a', '#0b4f4a'], tex: 'vein', texCol: '#3b2412', texOp: .75, glow: 'rgba(90,220,200,.55)', metal: 'silver'},
    pearl:   {name: 'لؤلؤ', sub: 'لؤلؤ خليجي طبيعي', shape: 'round', g: ['#ffffff', '#f8f2ec', '#ddd1c5', '#9f9286'], tex: 'irid', texCol: '#ffc9e6', texOp: .55, glow: 'rgba(255,240,230,.75)', irid: true, metal: 'gold'},
    oud:     {name: 'عود', sub: 'عود كمبودي محفور', shape: 'round', g: ['#e0ab70', '#935a28', '#5a3112', '#241105'], tex: 'wood', texCol: '#2a1405', texOp: .7, glow: 'rgba(200,140,80,.45)', carve: true, metal: 'gold'},
    aqeeq:   {name: 'عقيق يماني', sub: 'عقيق أحمر مخطّط', shape: 'barrel', g: ['#ffd0bb', '#e3492a', '#981a0b', '#3e0703'], tex: 'band', texCol: '#ffe1cf', texOp: .55, glow: 'rgba(255,90,60,.55)', inner: '#ff8a5c', metal: 'silver'},
    emerald: {name: 'زمرد', sub: 'زمرد مضلّع الأوجه', shape: 'facet', g: ['#d2ffe0', '#36b56e', '#0d6a38', '#04331a'], tex: 'cloud', texCol: '#a6ffcb', texOp: .35, glow: 'rgba(60,200,120,.55)', inner: '#6dffae', metal: 'gold'},
  };
  const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده'];
  const TARGETS = [[33, '33'], [99, '99'], [100, '100'], [0, 'حرّ']];
  const N = 33;
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const today = () => safe(() => localDay()) || new Date().toISOString().slice(0, 10);

  /* ------------------------------------------------------------------ state */
  function load() {
    const s = Object.assign({phrase: 'سبحان الله', target: 33, count: 0}, safe(() => readJSON('sebha', {})) || {});
    if (!MATS[s.mat]) s.mat = 'amber';
    if (!PHRASES.includes(s.phrase)) s.phrase = 'سبحان الله';
    s.target = [33, 99, 100, 0].includes(+s.target) ? +s.target : 33;
    s.counts = s.counts && typeof s.counts === 'object' ? s.counts : {[s.phrase]: +s.count || 0};
    if (s.day !== today()) { s.day = today(); s.todayTotal = 0; s.rounds = 0; }
    s.todayTotal = +s.todayTotal || 0; s.rounds = +s.rounds || 0;
    s.sound = s.sound !== false; s.vibrate = s.vibrate !== false;
    s.count = +s.counts[s.phrase] || 0;
    return s;
  }
  const save = s => { s.counts[s.phrase] = s.count; saveJSON('sebha', s); };

  /* --------------------------------------------------------------- feedback */
  // 0 light tick · 2 every 15 beads (double pulse) · 3 last bead of the round (long, strong)
  function buzz(kind, s) {
    if (!s.vibrate) return;
    if (window.AndroidReader?.haptic) { safe(() => AndroidReader.haptic(kind)); return; }
    safe(() => navigator.vibrate && navigator.vibrate(kind === 3 ? [70, 60, 70, 60, 180] : kind === 2 ? [40, 70, 40] : 8));
  }
  const sound = (s, n, v) => { if (s.sound) safe(() => lvSound(n, v)); };

  /* ---------------------------------------------------------------- drawing */
  let uid = 0;
  const metalOf = m => m.metal === 'silver' ? ['#ffffff', '#c9ced6', '#7c838e'] : ['#fff2c6', '#d4a24a', '#7a5418'];
  function grads(m, id) {
    const metal = metalOf(m);
    return `<radialGradient id="${id}g" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="${m.g[0]}"/><stop offset=".25" stop-color="${m.g[1]}"/><stop offset=".7" stop-color="${m.g[2]}"/><stop offset="1" stop-color="${m.g[3]}"/></radialGradient>
      <radialGradient id="${id}h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}s" cx="50%" cy="50%" r="50%"><stop offset=".45" stop-color="#000" stop-opacity=".36"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal[0]}"/><stop offset=".45" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>
      <linearGradient id="${id}mv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${metal[2]}"/><stop offset=".35" stop-color="${metal[0]}"/><stop offset=".6" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>`;
  }
  function texFilter(m, id, seed) {
    const t = {
      cloud: `<feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2 -0.75"/>`,
      grain: `<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.1 -0.45"/>`,
      vein: `<feTurbulence type="turbulence" baseFrequency="0.09" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -12 2.6"/>`,
      irid: `<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .75  0 0 0 0 1  0 0 0 2.4 -1"/>`,
      wood: `<feTurbulence type="fractalNoise" baseFrequency="0.015 0.5" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 1.9"/>`,
      band: `<feTurbulence type="fractalNoise" baseFrequency="0.008 0.22" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 5 -2.2"/>`,
    }[m.tex];
    return `<filter id="${id}t" x="0" y="0" width="1" height="1">${t}<feComposite in2="SourceGraphic" operator="in"/></filter>`;
  }
  // the bead body (no light highlight) is drawn once per material and size as an image, then reused —
  // turbulence filters are expensive, so they never run again while counting
  const spriteCache = {};
  function sprites(mat, r) {
    const key = mat + r.toFixed(2); if (spriteCache[key]) return spriteCache[key];
    const m = MATS[mat], rx = m.shape === 'barrel' ? r * 1.2 : r, ry = m.shape === 'barrel' ? r * .9 : r, list = [];
    for (let v = 0; v < 4; v++) { // a few texture variations so neighbouring beads differ
      const id = 'sb' + v, w = rx * 2 + 2, h = ry * 2 + 2;
      let body = `<ellipse rx="${rx}" ry="${ry}" fill="url(#${id}g)"/><ellipse rx="${rx}" ry="${ry}" fill="${m.texCol}" opacity="${m.texOp}" filter="url(#${id}t)"/>`;
      body += `<radialGradient id="${id}i" cx="60%" cy="70%" r="45%"><stop offset="0" stop-color="${m.inner || '#fff'}" stop-opacity="${m.inner ? .75 : .12}"/><stop offset="1" stop-color="${m.inner || '#fff'}" stop-opacity="0"/></radialGradient><ellipse rx="${rx}" ry="${ry}" fill="url(#${id}i)"/>`;
      if (m.irid) body += `<linearGradient id="${id}ir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6f0" stop-opacity=".5"/><stop offset=".5" stop-color="#d6f0ff" stop-opacity=".35"/><stop offset="1" stop-color="#fff2c9" stop-opacity=".5"/></linearGradient><ellipse rx="${rx}" ry="${ry}" fill="url(#${id}ir)"/>`;
      if (m.shape === 'facet') { for (let k = 0; k < 8; k++) { const a1 = k * Math.PI / 4, a2 = a1 + Math.PI / 4; body += `<path d="M0 0 L${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)} L${(r * Math.cos(a2)).toFixed(2)} ${(r * Math.sin(a2)).toFixed(2)}Z" fill="${k % 2 ? '#fff' : '#000'}" opacity="${[.18, .14, .1, .22, .16, .08, .2, .12][k]}"/>`; } body += `<polygon points="${Array.from({length: 8}, (_, k) => (r * .45 * Math.cos(k * Math.PI / 4 + .39)).toFixed(2) + ',' + (r * .45 * Math.sin(k * Math.PI / 4 + .39)).toFixed(2)).join(' ')}" fill="#fff" opacity=".14"/>`; }
      if (m.inlay) body += `<ellipse rx="${r * .16}" ry="${r * .985}" fill="none" stroke="url(#${id}m)" stroke-width="${r * .09}" opacity=".9"/><circle r="${r * .11}" cy="${-r * .55}" fill="${m.inlay}" opacity=".85"/><circle r="${r * .11}" cy="${r * .55}" fill="${m.inlay}" opacity=".85"/>`;
      if (m.carve) body += [-.45, 0, .45].map(t => `<ellipse cx="${(t * r).toFixed(2)}" rx="${r * .12}" ry="${r * .92}" fill="none" stroke="#1c0c03" stroke-opacity=".55" stroke-width="1"/>`).join('');
      body += `<ellipse rx="${rx - .5}" ry="${ry - .5}" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1.1"/>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="${-w / 2} ${-h / 2} ${w} ${h}"><defs>${grads(m, id)}${texFilter(m, id, 7 + v * 13)}</defs>${body}</svg>`;
      list.push({url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w, h});
    }
    return (spriteCache[key] = list);
  }
  function loop(w, h, r) {
    const cx = w / 2, cy = h / 2 - 16, rx = w / 2 - r - 8, ry = h / 2 - r - 46, M = 2400, pts = [], len = [0];
    for (let i = 0; i <= M; i++) { const a = Math.PI / 2 + i / M * 2 * Math.PI; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const T = {cx, cy, rx, ry, total: len[M]};
    T.at = s => { s = ((s % T.total) + T.total) % T.total; let lo = 0, hi = M; while (lo < hi) { const mid = (lo + hi) >> 1; if (len[mid] < s) lo = mid + 1; else hi = mid; } const p = pts[lo], q = pts[Math.min(M, lo + 1)], p0 = pts[Math.max(0, lo - 1)]; return [p[0], p[1], Math.atan2(q[1] - p0[1], q[0] - p0[0]) * 180 / Math.PI]; };
    return T;
  }
  const spriteDefs = (spr, P) => spr.map((sp, i) => `<image id="${P}p${i}" href="${sp.url}" x="${(-sp.w / 2).toFixed(2)}" y="${(-sp.h / 2).toFixed(2)}" width="${sp.w.toFixed(2)}" height="${sp.h.toFixed(2)}"/>`).join('');
  function beadAt(P, spr, idx, x, y, r, a) {
    const sp = spr[idx % spr.length];
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse rx="${(sp.w / 2 * 1.25).toFixed(1)}" ry="${(sp.h / 2 * 1.15).toFixed(1)}" cy="${(r * .45).toFixed(1)}" fill="url(#${P}s)"/><use href="#${P}p${idx % spr.length}" transform="rotate(${a.toFixed(1)})"/><ellipse rx="${(r * .46).toFixed(1)}" ry="${(r * .26).toFixed(1)}" cx="${(-r * .32).toFixed(1)}" cy="${(-r * .44).toFixed(1)}" fill="url(#${P}h)" transform="rotate(-24 ${(-r * .32).toFixed(1)} ${(-r * .44).toFixed(1)})"/></g>`;
  }
  const spacerAt = (P, x, y, r, a) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})"><ellipse rx="${(r * .32).toFixed(1)}" ry="${(r * .95).toFixed(1)}" fill="url(#${P}mv)" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><ellipse rx="${(r * .12).toFixed(1)}" ry="${(r * .7).toFixed(1)}" fill="#fff" opacity=".35"/></g>`;
  /* layout for `c` beads already passed (0..33): passed beads gather on the left arm from the imam up,
     the rest on the right arm; separators after beads 11 and 22. Returns svg and the path of the next bead. */
  function layout(mat, w, h, c) {
    const m = MATS[mat], br = m.shape === 'barrel' ? 1.2 : 1;
    const P0 = 2 * Math.PI * Math.sqrt(((w / 2 - 22) ** 2 + (h / 2 - 58) ** 2) / 2), r = Math.min(15, (P0 - N * 1.2) / (66 * br + 1.5 + 5 + 5 * br));
    const T = loop(w, h, r), pitch = r * 2 * br + 1.2, sp = r * .75, gap = r * 2.5, spr = sprites(mat, r), P = 'sbx' + (++uid);
    const items = []; for (let i = 1; i <= N; i++) { items.push({t: 'b', i}); if (i === 11 || i === 22) items.push({t: 's'}); }
    const cut = items.findIndex(it => it.t === 'b' && it.i === c + 1), left = cut < 0 ? items : items.slice(0, cut), right = cut < 0 ? [] : items.slice(cut).reverse();
    let out = '', s = gap;
    for (const it of left) { const st = it.t === 'b' ? pitch : sp, [x, y, a] = T.at(s + st / 2); out += it.t === 'b' ? beadAt(P, spr, it.i, x, y, r, a) : spacerAt(P, x, y, r, a); s += st; }
    const leftEnd = s; s = T.total - gap; let nextFrom = null, rest = '';
    right.forEach((it, k) => { const st = it.t === 'b' ? pitch : sp, [x, y, a] = T.at(s - st / 2); if (k === right.length - 1 && it.t === 'b') nextFrom = s - st / 2; rest += `<g data-i="${it.t === 'b' ? it.i : ''}">${it.t === 'b' ? beadAt(P, spr, it.i, x, y, r, a) : spacerAt(P, x, y, r, a)}</g>`; s -= st; });
    // imam (minaret) bead with metal caps, tassel below
    const [ix, iy] = T.at(0), id = 'sbi' + (++uid);
    const tassel = Array.from({length: 30}, (_, i) => { const t = i / 29 - .5, x2 = ix + t * 50 + Math.sin(i * 1.7) * 3, y2 = iy + 128 + Math.cos(i * 1.3) * 6; return `<path d="M${(ix + t * 9).toFixed(1)} ${iy + 62} Q ${(ix + t * 24).toFixed(1)} ${iy + 96} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="url(#${P}m)" stroke-width="1.5" fill="none" opacity=".92"/>`; }).join('');
    const D = `M0 -22 C ${r * .95} -14, ${r} 12, ${r * .58} 24 L ${-r * .58} 24 C ${-r} 12, ${-r * .95} -14, 0 -22Z`;
    const imam = `<g class="sb-imam">${tassel}<path d="M${ix - 9} ${iy + 46} h18 l-3 18 h-12z" fill="url(#${P}mv)" stroke="rgba(0,0,0,.3)" stroke-width=".8"/><ellipse cx="${ix}" cy="${iy + 46}" rx="11" ry="3.5" fill="url(#${P}m)"/>
      <g transform="translate(${ix} ${iy + 22})"><defs>${texFilter(m, id, 3)}</defs><path d="${D}" fill="url(#${P}g)"/><path d="${D}" fill="${m.texCol}" opacity="${m.texOp}" filter="url(#${id}t)"/><ellipse rx="${r * .22}" ry="${r * .7}" cx="${-r * .3}" cy="-4" fill="url(#${P}h)"/></g>
      <ellipse cx="${ix}" cy="${iy - 1}" rx="7" ry="3" fill="url(#${P}m)"/><circle cx="${ix}" cy="${iy - 5}" r="3.2" fill="url(#${P}m)"/></g>`;
    const cord = `<ellipse cx="${T.cx}" cy="${T.cy}" rx="${T.rx}" ry="${T.ry}" fill="none" stroke="var(--sb-cord)" stroke-width="1.8"/>`;
    const svg = `<svg class="sb-svg" viewBox="0 0 ${w} ${h + 76}" width="${w}" height="${h + 76}"><defs>${grads(m, P)}${spriteDefs(spr, P)}</defs>${cord}${out}<g class="sb-rest">${rest}</g><g class="sb-mv"></g>${imam}</svg>`;
    return {svg, T, r, spr, P, from: nextFrom, to: leftEnd + pitch / 2, nextIndex: c + 1};
  }

  /* ------------------------------------------------------------------- page */
  let st = null, geo = null, busy = null, overlay = null;
  const visual = n => n > 0 && n % N === 0 ? N : n % N; // beads shown as passed for a count
  function stageSize() { const vw = Math.min(document.documentElement.clientWidth, 560), vh = window.innerHeight || 800; const w0 = Math.max(260, Math.min(380, vw - 32)), h = Math.max(320, Math.min(520, Math.round(w0 * 1.36), vh - 470)); return {w: Math.min(w0, Math.round(h / 1.3)), h}; }
  function drawStage(c = visual(st.count)) {
    const box = app.querySelector('.sb-loop'); if (!box) return;
    const {w, h} = stageSize(); geo = layout(st.mat, w, h, c);
    box.innerHTML = geo.svg; box.style.width = w + 'px'; box.style.height = h + 76 + 'px';
  }
  function paintNumbers(pop) {
    const n = app.querySelector('.sb-num'); if (!n) return;
    n.textContent = st.count; if (pop) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
    app.querySelector('.sb-of').textContent = st.target ? 'من ' + st.target : 'عدّ مفتوح';
    const set = (k, v) => { const e = app.querySelector(`[data-st="${k}"]`); if (e && e.textContent !== String(v)) { e.textContent = v; if (pop) { e.classList.remove('tick'); void e.offsetWidth; e.classList.add('tick'); } } };
    set('today', st.todayTotal); set('rounds', st.rounds); set('ph', st.count);
    const done = st.target && st.count >= st.target; app.querySelector('.sb-center').classList.toggle('done', !!done);
  }
  const SVG = d => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICO = {
    reset: SVG('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/>'),
    on: SVG('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
    off: SVG('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="m16 10 4 4M20 10l-4 4"/>'),
    beads: SVG('<circle cx="12" cy="5" r="2"/><circle cx="6.5" cy="8" r="2"/><circle cx="17.5" cy="8" r="2"/><circle cx="5" cy="14" r="2"/><circle cx="19" cy="14" r="2"/><path d="M12 15v5M10.5 20h3"/>')
  };
  /* أذكار بعد الصلاة: سبحان الله 33، الحمد لله 33، الله أكبر 33، وتمام المائة (صحيح مسلم 597) */
  const SEQ = ['سبحان الله', 'الحمد لله', 'الله أكبر'];
  function paintSeq() {
    const root = app.querySelector('.sb'); if (!root) return;
    root.classList.toggle('seq', st.seq != null);
    root.querySelector('[data-seq]')?.classList.toggle('on', st.seq != null);
    root.querySelectorAll('.sb-steps i').forEach((e, i) => { e.className = (st.seq != null && i < st.seq ? 'd' : '') + (st.seq === i ? ' c' : ''); });
  }
  function choose(p, quiet) {
    if (p === st.phrase) return; save(st); st.phrase = p; st.count = +st.counts[st.phrase] || 0; save(st);
    app.querySelectorAll('.sb-ci').forEach(x => x.classList.toggle('on', x.dataset.p === p));
    const ph = app.querySelector('.sb-ph'); if (ph) { ph.textContent = p; ph.classList.remove('swap'); void ph.offsetWidth; ph.classList.add('swap'); }
    if (!quiet) sound(st, 'chip', .4);
    buzz(0, st); clearDone(); drawStage(); paintNumbers(false);
  }
  function centerPhrase(smooth) {
    const car = app.querySelector('.sb-car'), on = car?.querySelector('.sb-ci.on'); if (!on) return;
    const left = on.offsetLeft - (car.clientWidth - on.offsetWidth) / 2;
    car.scrollTo({left, behavior: smooth ? 'smooth' : 'instant'}); shade(car);
  }
  function shade(car) {
    const mid = car.getBoundingClientRect().left + car.clientWidth / 2;
    car.querySelectorAll('.sb-ci').forEach(b => { const r = b.getBoundingClientRect(), d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / (car.clientWidth / 2)); b.style.setProperty('--d', d.toFixed(3)); });
  }
  function bindCarousel(root) {
    const car = root.querySelector('.sb-car'); let t = 0;
    car.addEventListener('scroll', () => {
      shade(car); clearTimeout(t);
      t = setTimeout(() => {
        if (st.seq != null) { centerPhrase(true); return; }
        const mid = car.getBoundingClientRect().left + car.clientWidth / 2; let best = null, bd = 1e9;
        car.querySelectorAll('.sb-ci').forEach(b => { const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = b; } });
        if (best) choose(best.dataset.p);
      }, 140);
    }, {passive: true});
    car.querySelectorAll('.sb-ci').forEach(b => b.onclick = () => { if (st.seq != null) return; choose(b.dataset.p); centerPhrase(true); });
  }
  function startSeq() {
    st.seq = 0; SEQ.forEach(p => { st.counts[p] = 0; }); st.target = 33; st.count = 0; save(st);
    const p = SEQ[0]; if (st.phrase !== p) choose(p, true); else { drawStage(); paintNumbers(false); }
    centerPhrase(true); paintSeq(); sound(st, 'lock', .5);
  }
  function advanceSeq() {
    const next = st.seq + 1;
    if (next < SEQ.length) {
      setTimeout(() => { if (view !== 'sebha' || st.seq == null) return; st.seq = next; st.counts[SEQ[next]] = 0; save(st); choose(SEQ[next], true); centerPhrase(true); paintSeq(); }, 900);
      return;
    }
    st.seq = null; save(st); paintSeq();
    const c = app.querySelector('.sb'); if (!c) return;
    const box = document.createElement('div'); box.className = 'sb-fin';
    box.innerHTML = `<div class="sb-fin-c"><span class="sb-fin-ring">✓</span><h3>أتممت تسعًا وتسعين</h3><p>وقل تمام المائة:</p><p class="sb-fin-t">لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير</p><small>صحيح مسلم 597</small><button data-ok>تمّ</button></div>`;
    c.appendChild(box); requestAnimationFrame(() => box.classList.add('on'));
    box.querySelector('[data-ok]').onclick = () => { box.classList.remove('on'); setTimeout(() => box.remove(), 300); };
  }

  window.sebhaHome = function () {
    enterSection('sebha', 'n-dua');
    st = load();
    app.innerHTML = `<div class="sb">
      <div class="sb-head"><button class="sb-ib" data-back aria-label="رجوع">${safe(() => uiIcon('back')) || '→'}</button><div class="sb-ht"><h1>المسبحة</h1><small>سبحة ${MATS[st.mat].name}</small></div><button class="sb-ib" data-reset aria-label="تصفير">${ICO.reset}</button><button class="sb-ib" data-snd aria-label="الصوت">${st.sound ? ICO.on : ICO.off}</button></div>
      <div class="sb-car" dir="rtl">${PHRASES.map(p => `<button class="sb-ci${p === st.phrase ? ' on' : ''}" data-p="${p}"><span>${p}</span></button>`).join('')}</div>
      <div class="sb-modes"><button class="sb-seqb${st.seq != null ? ' on' : ''}" data-seq><i></i>أذكار بعد الصلاة <small>33 × 3</small></button><span class="sb-steps">${SEQ.map((p, i) => `<i class="${st.seq != null && i < st.seq ? 'd' : ''}${st.seq === i ? ' c' : ''}"></i>`).join('')}</span></div>
      <div class="sb-stage" role="button" aria-label="تسبيحة"><div class="sb-loop"></div>
        <div class="sb-center"><div class="sb-ph">${esc(st.phrase)}</div><b class="sb-num">0</b><small class="sb-of"></small></div></div>
      <div class="sb-stats"><div><b data-st="today">0</b><span>اليوم</span></div><div><b data-st="rounds">0</b><span>دورات</span></div><div><b data-st="ph">0</b><span>هذا الذكر</span></div></div>
      <p class="sb-hint">المس في أي مكان أو اسحب الخرزة بإصبعك</p>
      <button class="sb-pick" data-pick>${ICO.beads} اختر سبحتك</button>
    </div>`;
    const root = app.querySelector('.sb');
    root.querySelector('[data-back]').onclick = () => { const p = safe(() => systemBackParents.get('sebha')); if (p) safe(() => systemBackNavigate(p)); else home(); };
    root.querySelector('[data-snd]').onclick = e => { st.sound = !st.sound; save(st); e.currentTarget.innerHTML = st.sound ? ICO.on : ICO.off; };
    bindCarousel(root);
    root.querySelector('[data-seq]').onclick = () => { if (st.seq != null) { st.seq = null; save(st); paintSeq(); return; } startSeq(); };
    root.querySelector('[data-reset]').onclick = () => {
      if (!st.count) return; const prev = st.count; st.count = 0; save(st); drawStage(); paintNumbers(false); sound(st, 'chip', .4);
      safe(() => showSmallNotice('صُفّر العدّاد', () => { st.count = prev; save(st); if (view === 'sebha') { drawStage(); paintNumbers(false); } }));
    };
    root.querySelector('[data-pick]').onclick = () => openPicker();
    bindStage(root.querySelector('.sb-stage'));
    drawStage(); paintNumbers(false); paintSeq();
    requestAnimationFrame(() => centerPhrase(false));
    root.classList.add('in');
  };
  // tap anywhere on the stage, or drag a finger along it: each stroke of about one bead passes one bead
  function bindStage(stage) {
    let start = null, moved = false;
    stage.addEventListener('pointerdown', e => { start = {x: e.clientX, y: e.clientY}; moved = false; });
    stage.addEventListener('pointermove', e => { if (!start) return; const d = Math.hypot(e.clientX - start.x, e.clientY - start.y); if (d > 34) { moved = true; start = {x: e.clientX, y: e.clientY}; count(); } });
    stage.addEventListener('pointerup', () => { if (start && !moved) count(); start = null; });
    stage.addEventListener('pointercancel', () => { start = null; });
  }
  async function count() {
    if (!st || view !== 'sebha') return;
    if (busy) busy.finish();
    if (st.seq != null && st.target && st.count >= st.target) return; // moving to the next phrase of the sequence
    if (st.target && st.count >= st.target) { st.count = 0; st.rounds++; clearDone(); } // the tap after a full round starts again from 1
    if (visual(st.count) === N || st.count === 0) drawStage(0); // a full loop of beads: start passing them again
    st.count++; st.todayTotal++; save(st);
    const done = st.target && st.count >= st.target, milestone = !done && st.count % 15 === 0;
    buzz(done ? 3 : milestone ? 2 : 0, st);
    sound(st, done ? 'total' : milestone ? 'lock' : 'tick', done ? .7 : milestone ? .5 : .32);
    paintNumbers(true);
    await animateBead();
    if (done) celebrate();
  }
  function animateBead() {
    return new Promise(resolve => {
      const g = geo; if (!g || g.from == null) { drawStage(); return resolve(); }
      const svg = app.querySelector('.sb-svg'), mv = svg?.querySelector('.sb-mv'), restBead = svg?.querySelector('.sb-rest > g:last-child');
      if (!mv) { drawStage(); return resolve(); }
      restBead?.remove();
      const glow = MATS[st.mat].glow, t0 = performance.now(), D = 240;
      let stop = false;
      const fin = () => { if (stop) return; stop = true; busy = null; drawStage(); resolve(); };
      busy = {finish: fin};
      mv.innerHTML = `<g style="filter:drop-shadow(0 0 12px ${glow})"><g class="sb-mvb">${beadAt(g.P, g.spr, g.nextIndex, 0, 0, g.r, 0)}</g></g>`;
      const node = mv.querySelector('.sb-mvb'), img = node.querySelector('use');
      const tick = t => {
        if (stop) return; const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3), at = g.from + (g.to - g.from) * e, [x, y, a] = g.T.at(at);
        node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 + .14 * Math.sin(k * Math.PI)).toFixed(3)})`); img.setAttribute('transform', `rotate(${a.toFixed(1)})`);
        if (k < 1) requestAnimationFrame(tick); else fin();
      };
      requestAnimationFrame(tick);
    });
  }
  function celebrate() {
    const c = app.querySelector('.sb'); if (!c) return;
    clearDone();
    const stage = c.querySelector('.sb-stage'); stage?.classList.remove('glow'); void stage?.offsetWidth; stage?.classList.add('glow');
    if (st.seq != null) { advanceSeq(); return; }
    const pop = document.createElement('div'); pop.className = 'sb-done'; pop.innerHTML = 'اكتملت الدورة <em>' + st.target + '</em> · المس للبدء من جديد';
    c.appendChild(pop); requestAnimationFrame(() => pop.classList.add('on'));
  }
  function clearDone() { app.querySelectorAll('.sb-done').forEach(e => e.remove()); }

  /* ----------------------------------------------------------------- picker */
  let sheet = null;
  function strand(mat) {
    const m = MATS[mat], w = 140, r = 11.5, spr = sprites(mat, r), P = 'sbs' + (++uid); let s = '';
    const at = t => [14 + t * (w - 28), 18 + Math.sin(t * Math.PI) * 24];
    for (let i = 0; i < 6; i++) { const t = i / 5, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + .01)), [x0, y0] = at(Math.max(0, t - .01)); s += beadAt(P, spr, i, x, y, r, Math.atan2(y2 - y0, x2 - x0) * 180 / Math.PI); }
    return `<svg viewBox="0 0 ${w} 62" width="100%" height="62"><defs>${grads(m, P)}${spriteDefs(spr, P)}</defs><path d="M14 18 Q ${w / 2} 66 ${w - 14} 18" stroke="var(--sb-cord)" fill="none" stroke-width="1.4"/>${s}</svg>`;
  }
  function closePicker() { if (!sheet) return; const s = sheet; sheet = null; s.classList.remove('up'); setTimeout(() => s.remove(), 380); }
  async function openPicker() {
    if (sheet) return;
    let mat = st.mat, target = st.target, vib = st.vibrate;
    sheet = document.createElement('div'); sheet.className = 'sb-wrap';
    sheet.innerHTML = `<div class="sb-sheet" role="dialog" aria-modal="true"><div class="sb-grip"></div><h2>اختر سبحتك</h2><p>كل سبحة لها ملمسها ولمعتها</p>
      <div class="sb-grid">${Object.keys(MATS).map(k => `<button class="sb-card${k === mat ? ' on' : ''}" data-m="${k}">${strand(k)}<b>${MATS[k].name}</b><span>${MATS[k].sub}</span></button>`).join('')}</div>
      <div class="sb-lab">عدد الخرز في الدورة</div><div class="sb-seg">${TARGETS.map(([v, l]) => `<button data-t="${v}" class="${v === target ? 'on' : ''}">${l}</button>`).join('')}</div>
      <button class="sb-tg" data-vib><span>اهتزاز مميز كل 15 وعند آخر خرزة</span><i class="sb-sw${vib ? '' : ' off'}"></i></button>
      <button class="sb-save" data-save>اعتمد هذي السبحة</button></div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener('click', e => { if (e.target === sheet) closePicker(); });
    sheet.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mat = b.dataset.m; sheet.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); sound(st, 'chip', .4); buzz(0, st); });
    sheet.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { target = +b.dataset.t; sheet.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); sound(st, 'chip', .4); });
    sheet.querySelector('[data-vib]').onclick = e => { vib = !vib; e.currentTarget.querySelector('.sb-sw').classList.toggle('off', !vib); if (vib) { st.vibrate = true; buzz(2, st); } };
    sheet.querySelector('[data-save]').onclick = () => {
      st.mat = mat; st.vibrate = vib; if (target !== st.target) { st.target = target; if (st.target && st.count > st.target) st.count = 0; }
      save(st); sound(st, 'lock', .5); closePicker(); clearDone();
      app.querySelector('.sb-ht small').textContent = 'سبحة ' + MATS[st.mat].name; drawStage(); paintNumbers(false);
    };
    await frame(); sheet.classList.add('up');
  }

  /* ----------------------------------------------------------------- wiring */
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    if (sheet) { closePicker(); return true; }
    return prevBack ? prevBack.apply(this, args) : false;
  };
  const origEnter = window.enterSection;
  window.enterSection = function (...args) { if (sheet) closePicker(); if (busy) busy.finish(); return origEnter.apply(this, args); };
  addEventListener('resize', () => { if (view === 'sebha') drawStage(); });
})();
