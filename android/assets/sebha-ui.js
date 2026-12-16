'use strict';
/* «المسبحة» — three ways to count (beads, a plain counter, and ordered أوراد), with a misbaha the user builds:
   material, bead shape, how the strand is laid out (ring, hanging, vertical, line), tassel, separators and cord.
   One tap or one drag gesture = exactly one count; «لمس فقط» ignores drags entirely. */
(function () {
  const MATS = {
    amber:   {name: 'كهرمان', sub: 'كهرمان بلطيقي', shape: 'barrel', g: ['#fff4c4', '#f8b33a', '#c4600a', '#5a2202'], tex: 'cloud', texCol: '#ffe08a', texOp: .55, glow: 'rgba(255,170,60,.65)', inner: '#ffcf6a', metal: 'gold', feel: 'tick'},
    yusr:    {name: 'يُسر مطعّم', sub: 'يُسر بتطعيم فضة', shape: 'round', g: ['#9a9a9a', '#2c2c2c', '#0b0b0b', '#000'], tex: 'grain', texCol: '#555', texOp: .4, glow: 'rgba(230,230,230,.45)', inlay: '#e9edf2', metal: 'silver', feel: 'seg'},
    turq:    {name: 'فيروز', sub: 'فيروز نيسابوري', shape: 'round', g: ['#d6fff8', '#62d6c6', '#1f948a', '#0b4f4a'], tex: 'vein', texCol: '#3b2412', texOp: .75, glow: 'rgba(90,220,200,.55)', metal: 'silver', feel: 'chip'},
    pearl:   {name: 'لؤلؤ', sub: 'لؤلؤ خليجي', shape: 'round', g: ['#ffffff', '#f8f2ec', '#ddd1c5', '#9f9286'], tex: 'irid', texCol: '#ffc9e6', texOp: .55, glow: 'rgba(255,240,230,.75)', irid: true, metal: 'gold', feel: 'tick'},
    oud:     {name: 'عود', sub: 'عود كمبودي', shape: 'round', g: ['#e0ab70', '#935a28', '#5a3112', '#241105'], tex: 'wood', texCol: '#2a1405', texOp: .7, glow: 'rgba(200,140,80,.45)', carve: true, metal: 'gold', feel: 'tick5'},
    aqeeq:   {name: 'عقيق يماني', sub: 'عقيق أحمر مخطّط', shape: 'barrel', g: ['#ffd0bb', '#e3492a', '#981a0b', '#3e0703'], tex: 'band', texCol: '#ffe1cf', texOp: .55, glow: 'rgba(255,90,60,.55)', inner: '#ff8a5c', metal: 'silver', feel: 'chip'},
    emerald: {name: 'زمرد', sub: 'زمرد أخضر', shape: 'facet', g: ['#d2ffe0', '#36b56e', '#0d6a38', '#04331a'], tex: 'cloud', texCol: '#a6ffcb', texOp: .35, glow: 'rgba(60,200,120,.55)', inner: '#6dffae', metal: 'gold', feel: 'chip'},
    lapis:   {name: 'لازورد', sub: 'لازورد بعروق ذهبية', shape: 'round', g: ['#cfdcff', '#4566cf', '#1b2f7e', '#0a1339'], tex: 'grain', texCol: '#f2d27a', texOp: .5, glow: 'rgba(100,140,255,.55)', metal: 'gold', feel: 'chip'},
  };
  const SHAPES = {
    round: ['كروية', 'ناعمة'], barrel: ['برميلية', 'كلاسيكية'], facet: ['مضلّعة', 'ألماسية القطع'],
    tube: ['أسطوانية', 'عصرية'], disc: ['قرصية', 'رفيعة'], drop: ['دمعة', 'مميزة'],
    bicone: ['مخروطية', 'كريستال'], fluted: ['مخدّدة', 'منقوشة'], cube: ['مكعّبة', 'هندسية'],
  };
  // extent of each shape in bead radii: [back, front, half height] along the string
  const EXT = {round: [-1, 1, 1], barrel: [-1.22, 1.22, .92], facet: [-1.05, 1.05, 1.05], tube: [-1.35, 1.35, .78], disc: [-.5, .5, 1.15], drop: [-1.35, 1.45, 1], bicone: [-1.3, 1.3, 1.05], fluted: [-1.15, 1.15, 1], cube: [-.95, .95, .95]};
  const LAYOUTS = {ring: ['دائرية', 'الخرز يدور حول العدد'], hang: ['معلّقة', 'تنزلق الخرزة من جهة لجهة'], vert: ['عمودية', 'اسحب الخرزة للأسفل كالسبحة الحقيقية'], line: ['أفقية', 'خط هادئ للتسبيح السريع']};
  const TASSELS = {gold: 'شرابة ذهبية', silver: 'شرابة فضية', silk: 'شرابة حرير', none: 'بدون'};
  const SEPS = {disc: 'قرص', ring: 'حلقة ذهبية', bead: 'خرزة فضية', none: 'بدون'};
  const CORDS = {gold: 'ذهبي', black: 'أسود', red: 'أحمر', silver: 'فضي'};
  const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده'];
  const TARGETS = [[33, '33'], [99, '99'], [100, '100'], [1000, '1000'], [0, 'حرّ']];
  const GOALS = [100, 300, 500, 1000];
  const FADL = {
    'سبحان الله': ['أيعجز أحدكم أن يكسب كل يوم ألف حسنة؟ يسبّح مائة تسبيحة، فيُكتب له ألف حسنة، أو يُحطّ عنه ألف خطيئة', 'صحيح مسلم 2698'],
    'الحمد لله': ['الطُّهور شطر الإيمان، والحمد لله تملأ الميزان', 'صحيح مسلم 223'],
    'الله أكبر': ['أحبّ الكلام إلى الله أربع: سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر، لا يضرّك بأيّهنّ بدأت', 'صحيح مسلم 2137'],
    'لا إله إلا الله': ['أفضل الذكر لا إله إلا الله', 'سنن الترمذي 3383'],
    'أستغفر الله': ['والله إني لأستغفر الله وأتوب إليه في اليوم أكثر من سبعين مرة', 'صحيح البخاري 6307'],
    'سبحان الله وبحمده': ['كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن: سبحان الله وبحمده، سبحان الله العظيم', 'صحيح البخاري 6406 · صحيح مسلم 2694'],
  };
  const TAMAM = 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير';
  const WIRDS = [
    {id: 'salah', name: 'بعد الصلاة', steps: [['سبحان الله', 33], ['الحمد لله', 33], ['الله أكبر', 33], [TAMAM, 1, 'تمام المائة']], fadl: 'من سبّح الله في دبر كل صلاة ثلاثًا وثلاثين، وحمد الله ثلاثًا وثلاثين، وكبّر الله ثلاثًا وثلاثين، فتلك تسعة وتسعون، وقال تمام المائة: لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير، غُفرت خطاياه وإن كانت مثل زبد البحر', src: 'صحيح مسلم 597'},
    {id: 'sleep', name: 'قبل النوم', steps: [['الله أكبر', 34], ['سبحان الله', 33], ['الحمد لله', 33]], fadl: 'إذا أخذتما مضاجعكما فكبّرا أربعًا وثلاثين، وسبّحا ثلاثًا وثلاثين، واحمدا ثلاثًا وثلاثين، فهو خير لكما من خادم', src: 'صحيح البخاري 6318 · صحيح مسلم 2727'},
    {id: 'istighfar', name: 'الاستغفار', steps: [['أستغفر الله', 100]], fadl: 'يا أيها الناس توبوا إلى الله، فإني أتوب في اليوم إليه مائة مرة', src: 'صحيح مسلم 2702'},
    {id: 'hamd', name: 'سبحان الله وبحمده', steps: [['سبحان الله وبحمده', 100]], fadl: 'من قال: سبحان الله وبحمده، في يوم مائة مرة، حُطّت خطاياه وإن كانت مثل زبد البحر', src: 'صحيح البخاري 6405 · صحيح مسلم 2691'},
    {id: 'tahlil', name: 'التهليل', steps: [[TAMAM, 100]], fadl: 'من قال: لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير، في يوم مائة مرة، كانت له عدل عشر رقاب، وكُتبت له مائة حسنة، ومُحيت عنه مائة سيئة، وكانت له حرزًا من الشيطان يومه ذلك حتى يمسي', src: 'صحيح البخاري 3293 · صحيح مسلم 2691'},
  ];
  // short words that would be unsafe as global translation fragments are translated here
  const isEn = () => safe(() => uiLocale()) === 'en';
  const EN = {'بدون': 'None', 'قرص': 'Disc', 'ذهبي': 'Gold', 'أسود': 'Black', 'أحمر': 'Red', 'فضي': 'Silver', 'كريستال': 'Crystal', 'مميزة': 'Distinct', 'ناعمة': 'Smooth', 'رفيعة': 'Slim', 'عصرية': 'Modern', 'هندسية': 'Geometric', 'منقوشة': 'Carved', 'كلاسيكية': 'Classic', 'دمعة': 'Teardrop', 'الشكل': 'Shape', 'الطريقة': 'Layout', 'الخامة': 'Material', 'التفاعل': 'Interaction', 'الصوت': 'Sound', 'تمّ': 'Done', 'عود': 'Oud'};
  const L = t => (isEn() && EN[t]) || t;
  const wirdOf = id => WIRDS.find(w => w.id === id) || WIRDS[0];
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => dkey(new Date());
  const pick = (v, obj, d) => Object.prototype.hasOwnProperty.call(obj, v) ? v : d;
  const E = s => safe(() => esc(s)) ?? String(s);

  /* ------------------------------------------------------------------ state */
  function load() {
    const s = Object.assign({phrase: 'سبحان الله', target: 33, count: 0}, safe(() => readJSON('sebha', {})) || {});
    s.mat = pick(s.mat, MATS, 'amber');
    s.shape = pick(s.shape, SHAPES, MATS[s.mat].shape);
    s.layout = pick(s.layout, LAYOUTS, 'ring');
    s.tassel = pick(s.tassel, TASSELS, 'gold');
    s.sep = pick(s.sep, SEPS, 'disc');
    s.cord = pick(s.cord, CORDS, 'gold');
    s.mode = ['beads', 'counter', 'wird'].includes(s.mode) ? s.mode : 'beads';
    if (!PHRASES.includes(s.phrase)) s.phrase = 'سبحان الله';
    s.target = TARGETS.some(t => t[0] === +s.target) ? +s.target : 33;
    s.counts = s.counts && typeof s.counts === 'object' ? s.counts : {[s.phrase]: +s.count || 0};
    if (s.seq != null && !s.wird) s.wird = {id: 'salah', step: +s.seq || 0, n: 0};
    delete s.seq;
    s.wirdId = wirdOf(s.wirdId || s.wird?.id).id;
    if (!s.wird || s.wird.id !== s.wirdId || !wirdOf(s.wird.id).steps[s.wird.step]) s.wird = {id: s.wirdId, step: 0, n: 0};
    if (s.day !== today()) { s.day = today(); s.todayTotal = 0; s.rounds = 0; s.by = {}; }
    s.todayTotal = +s.todayTotal || 0; s.rounds = +s.rounds || 0;
    s.by = s.by && typeof s.by === 'object' ? s.by : {};
    s.hist = s.hist && typeof s.hist === 'object' ? s.hist : {};
    s.goal = GOALS.includes(+s.goal) ? +s.goal : 500;
    s.sound = s.sound !== false; s.vibrate = s.vibrate !== false;
    s.physics = s.physics !== false; s.feel = s.feel !== false; s.touchOnly = !!s.touchOnly;
    s.count = +s.counts[s.phrase] || 0;
    return s;
  }
  function save(s) {
    s.counts[s.phrase] = s.count;
    s.hist[s.day] = s.todayTotal;
    const keys = Object.keys(s.hist).sort(); while (keys.length > 60) delete s.hist[keys.shift()];
    saveJSON('sebha', s);
  }
  // what is being counted right now, whatever the mode
  function cur() {
    if (st.mode === 'wird') { const w = wirdOf(st.wird.id), [p, n] = w.steps[st.wird.step]; return {phrase: p, count: st.wird.n, target: n, w}; }
    return {phrase: st.phrase, count: st.count, target: st.target};
  }

  /* --------------------------------------------------------------- feedback */
  // 0 light tick · 2 every 15 beads (double pulse) · 3 last bead of the round (long, strong)
  function buzz(kind, s) {
    if (!s.vibrate) return;
    if (window.AndroidReader?.haptic) { safe(() => AndroidReader.haptic(kind)); return; }
    const soft = s.feel && MATS[s.mat].feel === 'tick5' ? 5 : s.feel && MATS[s.mat].feel === 'chip' ? 12 : 8;
    safe(() => navigator.vibrate && navigator.vibrate(kind === 3 ? [70, 60, 70, 60, 180] : kind === 2 ? [40, 70, 40] : soft));
  }
  const sound = (s, n, v) => { if (s.sound) safe(() => lvSound(n, v)); };
  const beadSound = s => s.feel ? MATS[s.mat].feel : 'tick';

  /* ---------------------------------------------------------------- drawing */
  let uid = 0;
  const f2 = n => (+n).toFixed(2);
  const metalOf = m => m.metal === 'silver' ? ['#ffffff', '#c9ced6', '#7c838e'] : ['#fff2c6', '#d4a24a', '#7a5418'];
  function grads(m, id) {
    const metal = metalOf(m);
    return `<radialGradient id="${id}g" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="${m.g[0]}"/><stop offset=".25" stop-color="${m.g[1]}"/><stop offset=".7" stop-color="${m.g[2]}"/><stop offset="1" stop-color="${m.g[3]}"/></radialGradient>
      <radialGradient id="${id}h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}s" cx="50%" cy="50%" r="50%"><stop offset=".45" stop-color="#000" stop-opacity=".36"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal[0]}"/><stop offset=".45" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>
      <linearGradient id="${id}mv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${metal[2]}"/><stop offset=".35" stop-color="${metal[0]}"/><stop offset=".6" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>
      <linearGradient id="${id}gd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5418"/><stop offset=".35" stop-color="#fff2c6"/><stop offset=".6" stop-color="#d4a24a"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
      <linearGradient id="${id}sv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c838e"/><stop offset=".35" stop-color="#fff"/><stop offset=".6" stop-color="#c9ced6"/><stop offset="1" stop-color="#7c838e"/></linearGradient>`;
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
  const ell = (a, b) => `M${f2(-a)} 0A${f2(a)} ${f2(b)} 0 1 0 ${f2(a)} 0A${f2(a)} ${f2(b)} 0 1 0 ${f2(-a)} 0Z`;
  const rrect = (x, y, w, h, q) => `M${f2(x + q)} ${f2(y)}H${f2(x + w - q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + w)} ${f2(y + q)}V${f2(y + h - q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + w - q)} ${f2(y + h)}H${f2(x + q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x)} ${f2(y + h - q)}V${f2(y + q)}A${f2(q)} ${f2(q)} 0 0 1 ${f2(x + q)} ${f2(y)}Z`;
  const oct = (R) => 'M' + Array.from({length: 8}, (_, i) => { const t = i * Math.PI / 4 + Math.PI / 8; return f2(R * Math.cos(t)) + ' ' + f2(R * Math.sin(t)); }).join('L') + 'Z';
  function outline(k, r) {
    if (k === 'round') return ell(r, r);
    if (k === 'barrel') return ell(r * 1.22, r * .92);
    if (k === 'fluted') return ell(r * 1.15, r);
    if (k === 'disc') return ell(r * .5, r * 1.15);
    if (k === 'facet') return oct(r * 1.05);
    if (k === 'tube') return rrect(-r * 1.35, -r * .78, r * 2.7, r * 1.56, r * .5);
    if (k === 'cube') return rrect(-r * .95, -r * .95, r * 1.9, r * 1.9, r * .28);
    if (k === 'drop') return `M${f2(-r * 1.35)} 0C${f2(-r * .6)} ${f2(-r * .2)} ${f2(-r * .2)} ${f2(-r)} ${f2(r * .45)} ${f2(-r)}A${f2(r)} ${f2(r)} 0 0 1 ${f2(r * .45)} ${f2(r)}C${f2(-r * .2)} ${f2(r)} ${f2(-r * .6)} ${f2(r * .2)} ${f2(-r * 1.35)} 0Z`;
    if (k === 'bicone') return `M${f2(-r * 1.3)} 0Q${f2(-r * .2)} ${f2(-r * 1.05)} 0 ${f2(-r * 1.05)}Q${f2(r * .2)} ${f2(-r * 1.05)} ${f2(r * 1.3)} 0Q${f2(r * .2)} ${f2(r * 1.05)} 0 ${f2(r * 1.05)}Q${f2(-r * .2)} ${f2(r * 1.05)} ${f2(-r * 1.3)} 0Z`;
    return ell(r, r);
  }
  function overlay(k, r) {
    if (k === 'facet') {
      let o = ''; for (let i = 0; i < 8; i++) { const a1 = i * Math.PI / 4 + Math.PI / 8, a2 = a1 + Math.PI / 4, R = r * 1.05; o += `<path d="M0 0L${f2(R * Math.cos(a1))} ${f2(R * Math.sin(a1))}L${f2(R * Math.cos(a2))} ${f2(R * Math.sin(a2))}Z" fill="${i % 2 ? '#fff' : '#000'}" opacity="${[.18, .14, .1, .22, .16, .08, .2, .12][i]}"/>`; }
      return o + `<path d="${oct(r * .5)}" fill="#fff" opacity=".16" stroke="#fff" stroke-opacity=".4" stroke-width=".6"/>`;
    }
    if (k === 'fluted') return [-.62, -.22, .22, .62].map(t => { const x = t * r * 1.15, y = r * Math.sqrt(1 - t * t); return `<path d="M${f2(x)} ${f2(-y)}Q${f2(t * r * 1.55)} 0 ${f2(x)} ${f2(y)}" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="${f2(r * .09)}"/><path d="M${f2(x + r * .1)} ${f2(-y * .9)}Q${f2(t * r * 1.55 + r * .1)} 0 ${f2(x + r * .1)} ${f2(y * .9)}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="${f2(r * .05)}"/>`; }).join('');
    if (k === 'cube') return `<path d="${rrect(-r * .55, -r * .55, r * 1.1, r * 1.1, r * .15)}" fill="#fff" fill-opacity=".08" stroke="#fff" stroke-opacity=".42" stroke-width="${f2(r * .07)}"/>`;
    if (k === 'tube') return [-1.05, 1.05].map(t => `<path d="M${f2(t * r)} ${f2(-r * .74)}V${f2(r * .74)}" stroke="#000" stroke-opacity=".28" stroke-width="${f2(r * .08)}"/>`).join('');
    if (k === 'bicone') return `<path d="M0 ${f2(-r)}V${f2(r)}" stroke="#fff" stroke-opacity=".45" stroke-width="${f2(r * .07)}"/><path d="M${f2(-r * 1.25)} 0L0 ${f2(-r * .55)}L${f2(r * 1.25)} 0L0 ${f2(r * .55)}Z" fill="#fff" opacity=".1"/>`;
    if (k === 'disc') return `<path d="${ell(r * .17, r * .82)}" fill="#fff" opacity=".26"/>`;
    return '';
  }
  // the bead body (no light highlight) is drawn once per material, shape and size as an image, then reused —
  // turbulence filters are expensive, so they never run again while counting
  const spriteCache = {};
  function sprites(mat, shape, r) {
    const key = mat + shape + r.toFixed(2); if (spriteCache[key]) return spriteCache[key];
    const m = MATS[mat], [x0, x1, hh] = EXT[shape], D = outline(shape, r), list = [];
    const w = (x1 - x0) * r + 2, h = hh * r * 2 + 2, round = ['round', 'barrel', 'fluted'].includes(shape);
    for (let v = 0; v < 4; v++) { // a few texture variations so neighbouring beads differ
      const id = 'sb' + v;
      let body = `<path d="${D}" fill="url(#${id}g)"/><path d="${D}" fill="${m.texCol}" opacity="${m.texOp}" filter="url(#${id}t)"/>`;
      body += `<radialGradient id="${id}i" cx="60%" cy="70%" r="45%"><stop offset="0" stop-color="${m.inner || '#fff'}" stop-opacity="${m.inner ? .75 : .12}"/><stop offset="1" stop-color="${m.inner || '#fff'}" stop-opacity="0"/></radialGradient><path d="${D}" fill="url(#${id}i)"/>`;
      if (m.irid) body += `<linearGradient id="${id}ir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6f0" stop-opacity=".5"/><stop offset=".5" stop-color="#d6f0ff" stop-opacity=".35"/><stop offset="1" stop-color="#fff2c9" stop-opacity=".5"/></linearGradient><path d="${D}" fill="url(#${id}ir)"/>`;
      body += overlay(shape, r);
      if (m.inlay && round) body += `<ellipse rx="${f2(r * .16)}" ry="${f2(r * .9 * hh)}" fill="none" stroke="url(#${id}m)" stroke-width="${f2(r * .09)}" opacity=".9"/><circle r="${f2(r * .11)}" cy="${f2(-r * .5)}" fill="${m.inlay}" opacity=".85"/><circle r="${f2(r * .11)}" cy="${f2(r * .5)}" fill="${m.inlay}" opacity=".85"/>`;
      if (m.carve && round) body += [-.45, 0, .45].map(t => `<ellipse cx="${f2(t * r)}" rx="${f2(r * .12)}" ry="${f2(r * .85 * hh)}" fill="none" stroke="#1c0c03" stroke-opacity=".55" stroke-width="1"/>`).join('');
      body += `<path d="${D}" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1.1"/>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${f2(w * 3)}" height="${f2(h * 3)}" viewBox="${f2(x0 * r - 1)} ${f2(-h / 2)} ${f2(w)} ${f2(h)}"><defs>${grads(m, id)}${texFilter(m, id, 7 + v * 13)}</defs>${body}</svg>`;
      list.push({url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w, h, x: x0 * r - 1});
    }
    return (spriteCache[key] = list);
  }
  const spriteDefs = (spr, P) => spr.map((sp, i) => `<image id="${P}p${i}" href="${sp.url}" x="${f2(sp.x)}" y="${f2(-sp.h / 2)}" width="${f2(sp.w)}" height="${f2(sp.h)}"/>`).join('');
  function beadAt(P, spr, idx, x, y, r, a) {
    const sp = spr[idx % spr.length];
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse rx="${(sp.w / 2 * 1.1).toFixed(1)}" ry="${(sp.h / 2 * 1.05).toFixed(1)}" cy="${(r * .45).toFixed(1)}" fill="url(#${P}s)" transform="rotate(${a.toFixed(1)})"/><use href="#${P}p${idx % spr.length}" transform="rotate(${a.toFixed(1)})"/><ellipse rx="${(r * .42).toFixed(1)}" ry="${(r * .24).toFixed(1)}" cx="${(-r * .3).toFixed(1)}" cy="${(-r * .42).toFixed(1)}" fill="url(#${P}h)" transform="rotate(-24 ${(-r * .3).toFixed(1)} ${(-r * .42).toFixed(1)})"/></g>`;
  }
  function spacerAt(P, kind, x, y, r, a) {
    const T = `transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})"`;
    if (kind === 'ring') return `<g ${T}><rect x="${f2(-r * .3)}" y="${f2(-r * .78)}" width="${f2(r * .6)}" height="${f2(r * 1.56)}" rx="${f2(r * .2)}" fill="url(#${P}gd)" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><path d="M0 ${f2(-r * .6)}V${f2(r * .6)}" stroke="#7a5418" stroke-opacity=".55" stroke-width=".8"/></g>`;
    if (kind === 'bead') return `<g ${T}><circle r="${f2(r * .5)}" fill="url(#${P}sv)" stroke="rgba(0,0,0,.3)" stroke-width=".7"/><circle r="${f2(r * .16)}" cx="${f2(-r * .14)}" cy="${f2(-r * .18)}" fill="#fff" opacity=".8"/></g>`;
    return `<g ${T}><ellipse rx="${f2(r * .32)}" ry="${f2(r * .95)}" fill="url(#${P}mv)" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><ellipse rx="${f2(r * .12)}" ry="${f2(r * .7)}" fill="#fff" opacity=".35"/></g>`;
  }
  const spacerLen = (kind, r) => kind === 'bead' ? r * 1.15 : r * .75;
  // a path sampled into points, with arc-length lookup: at(s) → [x, y, angle]
  function pathOf(pts) {
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const M = pts.length - 1, T = {total: len[M]};
    T.at = s => { s = Math.max(0, Math.min(T.total, s)); let lo = 0, hi = M; while (lo < hi) { const mid = (lo + hi) >> 1; if (len[mid] < s) lo = mid + 1; else hi = mid; } const p = pts[lo], q = pts[Math.min(M, lo + 1)], p0 = pts[Math.max(0, lo - 1)]; return [p[0], p[1], Math.atan2(q[1] - p0[1], q[0] - p0[0]) * 180 / Math.PI]; };
    return T;
  }
  function ringPath(w, h, r) {
    const cx = w / 2, cy = h / 2 - 16, rx = w / 2 - r * 1.2 - 8, ry = h / 2 - r * 1.2 - 46, pts = [];
    for (let i = 0; i <= 1600; i++) { const a = Math.PI / 2 + i / 1600 * 2 * Math.PI; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return Object.assign(pathOf(pts), {cx, cy, rx, ry, closed: true});
  }
  function openPath(kind, w, h, r) {
    const pts = [];
    if (kind === 'hang') { const x0 = r * 1.6 + 6, x1 = w - x0, y0 = r + 12, yb = h - r * 1.3 - 8, cy = 2 * yb - y0; for (let i = 0; i <= 800; i++) { const t = i / 800, u = 1 - t; pts.push([u * u * x0 + 2 * u * t * w / 2 + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y0]); } }
    if (kind === 'line') { const y = h / 2; for (let i = 0; i <= 400; i++) pts.push([r * 1.6 + 6 + i / 400 * (w - 2 * (r * 1.6 + 6)), y]); }
    if (kind === 'vert') { const x = w / 2, yb = h - r - 62, yt = r + 8; for (let i = 0; i <= 600; i++) pts.push([x, yb - i / 600 * (yb - yt)]); }
    return pathOf(pts);
  }
  /* layout for `c` beads already passed: passed beads gather at the start of the path, the rest at its end,
     with a gap between them. Returns the svg and the path the next bead takes. */
  function layout(w, h, c) {
    const s0 = st, m = MATS[s0.mat], shape = s0.shape, [x0, x1, hh] = EXT[shape], wf = (x1 - x0) / 2, L = s0.layout;
    let r, T, n;
    if (L === 'ring') {
      n = 33;
      const P0 = 2 * Math.PI * Math.sqrt(((w / 2 - 22) ** 2 + (h / 2 - 58) ** 2) / 2);
      r = Math.min(15, 15.5 / hh, (P0 - n * 1.2) / (n * 2 * wf + 1.5 + 5 + 5 * wf)); T = ringPath(w, h, r);
    } else {
      r = Math.min(L === 'line' ? 13 : 14, 15 / hh); T = openPath(L, w, h, r);
      n = Math.max(7, Math.min(17, Math.floor((T.total - 3.2 * (x1 - x0) * r) / ((x1 - x0) * r + 1.2))));
    }
    const pitch = (x1 - x0) * r + 1.2, gap = L === 'ring' ? r * 2.5 : r * .4, spr = sprites(s0.mat, shape, r), P = 'sbx' + (++uid);
    const sepOn = L === 'ring' && s0.sep !== 'none', sp = spacerLen(s0.sep, r);
    c = Math.max(0, Math.min(n, c));
    const items = []; for (let i = 1; i <= n; i++) { items.push({t: 'b', i}); if (sepOn && (i === 11 || i === 22)) items.push({t: 's'}); }
    const cut = items.findIndex(it => it.t === 'b' && it.i === c + 1), left = cut < 0 ? items : items.slice(0, cut), right = cut < 0 ? [] : items.slice(cut).reverse();
    const draw = (it, x, y, a) => it.t === 'b' ? beadAt(P, spr, it.i, x, y, r, a) : spacerAt(P, s0.sep, x, y, r, a);
    const step = it => it.t === 'b' ? pitch : sp;
    let out = '', s = gap;
    // passed beads: the bead's back faces the start of the path
    for (const it of left) { const k = step(it), [x, y, a] = T.at(it.t === 'b' ? s - x0 * r + .6 : s + k / 2); out += `<g>${draw(it, x, y, a)}</g>`; s += k; }
    const leftEnd = s; s = T.total - gap; let nextFrom = null, rest = '';
    right.forEach((it, k) => { const d = step(it), at = it.t === 'b' ? s - (x1 * r + .6) : s - d / 2, [x, y, a] = T.at(at); if (k === right.length - 1 && it.t === 'b') nextFrom = at; rest += `<g data-i="${it.t === 'b' ? it.i : ''}">${draw(it, x, y, a)}${k === right.length - 1 && it.t === 'b' ? `<circle class="sb-nx" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${f2(Math.max(wf, hh) * r * 1.45)}"/>` : ''}</g>`; s -= d; });
    const cordCls = `sb-cord c-${s0.cord}`;
    let cord, extra = '', H = h;
    if (L === 'ring') { cord = `<ellipse class="${cordCls}" cx="${T.cx}" cy="${T.cy}" rx="${T.rx}" ry="${T.ry}" fill="none"/>`; extra = imam(P, m, T.at(0), r); H = h + 76; }
    else {
      const a = T.at(0), b = T.at(T.total);
      cord = `<path class="${cordCls}" d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}${Array.from({length: 40}, (_, i) => { const p = T.at(T.total * (i + 1) / 40); return 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('')}" fill="none"/>`;
      if (L === 'vert') { extra = imam(P, m, a, r); H = h + 76; }
      else extra = [a, b].map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${f2(r * .42)}" fill="url(#${P}m)" stroke="rgba(0,0,0,.3)" stroke-width=".7"/>`).join('');
    }
    const svg = `<svg class="sb-svg" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}"><defs>${grads(m, P)}${spriteDefs(spr, P)}</defs>${cord}<g class="sb-done-b">${out}</g><g class="sb-rest">${rest}</g><g class="sb-mv"></g>${extra}</svg>`;
    return {svg, T, r, spr, P, n, H, from: nextFrom, to: leftEnd + (-x0 * r + .6), nextIndex: c + 1};
  }
  // imam (minaret) bead with metal caps, and the chosen tassel below it
  function imam(P, m, at, r) {
    const [ix, iy] = at, id = 'sbi' + (++uid), kind = st.tassel;
    const metal = kind === 'silver' ? `url(#${P}sv)` : kind === 'gold' ? `url(#${P}gd)` : `url(#${P}m)`;
    let tassel = '';
    if (kind === 'gold' || kind === 'silver') tassel = Array.from({length: 30}, (_, i) => { const t = i / 29 - .5, x2 = ix + t * 50 + Math.sin(i * 1.7) * 3, y2 = iy + 128 + Math.cos(i * 1.3) * 6; return `<path d="M${(ix + t * 9).toFixed(1)} ${iy + 62} Q ${(ix + t * 24).toFixed(1)} ${iy + 96} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${kind === 'silver' ? '#d9dde3' : '#d8ae5a'}" stroke-width="1.5" fill="none" opacity=".92"/>`; }).join('');
    if (kind === 'silk') tassel = Array.from({length: 34}, (_, i) => { const t = i / 33 - .5, x2 = ix + t * 58 + Math.sin(i * 2.1) * 4, y2 = iy + 132 + Math.cos(i * 1.1) * 5; return `<path d="M${(ix + t * 10).toFixed(1)} ${iy + 62} Q ${(ix + t * 34).toFixed(1)} ${iy + 100} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${i % 3 ? '#9a3a3a' : '#c25555'}" stroke-width="1.7" fill="none" opacity=".95"/>`; }).join('');
    const D = `M0 -22 C ${r * .95} -14, ${r} 12, ${r * .58} 24 L ${-r * .58} 24 C ${-r} 12, ${-r * .95} -14, 0 -22Z`;
    const cap = kind === 'none' ? `<circle cx="${ix}" cy="${iy + 48}" r="3" fill="url(#${P}m)"/>` : `<path d="M${ix - 9} ${iy + 46} h18 l-3 18 h-12z" fill="${kind === 'silk' ? '#7a2d2d' : metal}" stroke="rgba(0,0,0,.3)" stroke-width=".8"/><ellipse cx="${ix}" cy="${iy + 46}" rx="11" ry="3.5" fill="${metal}"/>`;
    return `<g class="sb-imam">${tassel}${cap}
      <g transform="translate(${ix} ${iy + 22})"><defs>${texFilter(m, id, 3)}</defs><path d="${D}" fill="url(#${P}g)"/><path d="${D}" fill="${m.texCol}" opacity="${m.texOp}" filter="url(#${id}t)"/><ellipse rx="${r * .22}" ry="${r * .7}" cx="${-r * .3}" cy="-4" fill="url(#${P}h)"/></g>
      <ellipse cx="${ix}" cy="${iy - 1}" rx="7" ry="3" fill="${metal}"/><circle cx="${ix}" cy="${iy - 5}" r="3.2" fill="${metal}"/></g>`;
  }
  // a small curved strand for previews and pickers
  function strand(mat, shape, w = 140, h = 62, n = 0, r = 11.5, cord) {
    const [e0, e1] = EXT[shape]; n = Math.max(3, Math.min(n || 6, Math.floor((w - 20) / ((e1 - e0) * r + 2.5))));
    const m = MATS[mat], spr = sprites(mat, shape, r), P = 'sbs' + (++uid); let s = '';
    const at = t => [14 + t * (w - 28), 18 + Math.sin(t * Math.PI) * (h - 38)];
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + .01)), [xa, ya] = at(Math.max(0, t - .01)); s += beadAt(P, spr, i, x, y, r, Math.atan2(y2 - ya, x2 - xa) * 180 / Math.PI); }
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" style="max-width:${w}px"><defs>${grads(m, P)}${spriteDefs(spr, P)}</defs><path class="sb-cord c-${cord || 'gold'}" d="M14 18 Q ${w / 2} ${2 * (h - 20) - 18} ${w - 14} 18" fill="none"/>${s}</svg>`;
  }
  // tiny layout thumbnails for the picker
  function layoutThumb(kind) {
    const W = 120, H = 92, g = 'url(#sbLg)'; let s = '';
    const b = (x, y, rr = 5.2, o = 1) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr}" fill="${g}" opacity="${o}"/>`;
    if (kind === 'ring') { s += `<ellipse cx="60" cy="40" rx="34" ry="30" fill="none" class="sb-cord c-gold"/>`; for (let i = 0; i < 22; i++) { const a = Math.PI / 2 + (i + 1.2) * 2 * Math.PI / 25; s += b(60 + 34 * Math.cos(a), 40 + 30 * Math.sin(a), 4.2, i < 8 ? .5 : 1); } s += `<ellipse cx="60" cy="78" rx="3.5" ry="9" fill="${g}"/>`; }
    if (kind === 'hang') { s += `<path d="M10 14Q60 118 110 14" fill="none" class="sb-cord c-gold"/>`; const pt = t => { const u = 1 - t; return [u * u * 10 + 2 * u * t * 60 + t * t * 110, u * u * 14 + 2 * u * t * 118 + t * t * 14]; }; [.05, .13, .21, .29, .56, .64, .72, .8, .88, .96].forEach((t, i) => { const [x, y] = pt(t); s += b(x, y, 5, 1); }); }
    if (kind === 'vert') { s += `<path d="M60 6V86" class="sb-cord c-gold"/>`; [10, 20, 30, 40, 50].forEach(y => s += b(60, y)); [70, 80].forEach(y => s += b(60, y, 5.2, .55)); }
    if (kind === 'line') { s += `<path d="M6 46H114" class="sb-cord c-gold"/>`; [12, 23, 34].forEach(x => s += b(x, 46, 5.2, .55)); [62, 73, 84, 95, 106].forEach(x => s += b(x, 46)); }
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="max-width:${W}px"><defs><radialGradient id="sbLg" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff3cf"/><stop offset=".55" stop-color="#e2ac4c"/><stop offset="1" stop-color="#a8681a"/></radialGradient></defs>${s}</svg>`;
  }

  /* ------------------------------------------------------------------- page */
  let st = null, geo = null, busy = null, sheet = null;

  /* ------------------------------------------- Dynamic Island (iPhone only) */
  const LA = () => window.AndroidReader?.liveTasbeehStart ? window.AndroidReader : null;
  let liveOn = false;
  function liveSession() {
    if (st.mode === 'wird') { const w = wirdOf(st.wird.id); return {title: w.name, wird: w.id, steps: w.steps.map(([p, n]) => ({phrase: p, goal: n})), step: st.wird.step, count: st.wird.n}; }
    return {title: 'المسبحة', wird: '', steps: [{phrase: st.phrase, goal: st.target}], step: 0, count: st.count};
  }
  function liveRead() { const a = LA(); liveOn = !!(a && safe(() => JSON.parse(a.liveActivityStatus()).tasbeeh)); return liveOn; }
  function livePush() { const a = LA(); if (a && liveOn) safe(() => a.liveTasbeehStart(JSON.stringify(liveSession()))); }
  // counts made from the island while the app was closed
  function liveTake() {
    const a = LA(); if (!a || !st) return false;
    const r = safe(() => JSON.parse(a.liveTasbeehConsume())); if (!r || !r.active) return false;
    if (r.wird) { const w = wirdOf(r.wird); if (w.id === r.wird && w.steps[r.step]) { st.wirdId = w.id; st.wird = {id: w.id, step: r.step, n: r.count}; } }
    else if (PHRASES.includes(r.phrase)) { st.counts[r.phrase] = r.count; if (st.phrase === r.phrase) st.count = r.count; }
    if (r.added > 0) { st.todayTotal += r.added; st.by[r.phrase] = (+st.by[r.phrase] || 0) + r.added; }
    save(st); return true;
  }
  function liveToggle(btn) {
    const a = LA(); if (!a) return;
    const s = safe(() => JSON.parse(a.liveActivityStatus())) || {};
    if (!liveOn && s.enabled === false) { safe(() => showSmallNotice('فعّل «الأنشطة الحية» لمصحفي من إعدادات الآيفون')); return; }
    liveOn = !liveOn;
    if (liveOn) { safe(() => a.liveTasbeehStart(JSON.stringify(liveSession()))); safe(() => showSmallNotice('المسبحة الآن في الشريط أعلى الشاشة وعلى شاشة القفل')); }
    else safe(() => a.liveTasbeehStop());
    btn.classList.toggle('on', liveOn); buzz(0, st);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !st || !LA()) return;
    liveRead();
    if (liveTake() && view === 'sebha') render();
  });
  const nBeads = () => geo?.n || 33;
  const visual = n => { const N = nBeads(); return n > 0 && n % N === 0 ? N : n % N; }; // beads shown as passed for a count
  function stageSize() {
    const vw = Math.min(document.documentElement.clientWidth, 560), vh = window.innerHeight || 800, W = Math.max(260, Math.min(400, vw - 32)), L = st.layout;
    if (L === 'hang') return {w: W, h: Math.round(Math.max(250, Math.min(300, W * .78)))};
    if (L === 'line') return {w: W, h: 64};
    if (L === 'vert') return {w: 96, h: Math.max(400, Math.min(500, vh - 330))};
    const w0 = Math.max(260, Math.min(380, vw - 32)), h = Math.max(320, Math.min(520, Math.round(w0 * 1.36), vh - 470));
    return {w: Math.min(w0, Math.round(h / 1.3)), h};
  }
  function drawStage(c) {
    if (st.mode === 'counter') return;
    const box = app.querySelector('.sb-loop'); if (!box) return;
    const {w, h} = stageSize();
    if (c == null) { geo = layout(w, h, 0); c = visual(cur().count); }
    geo = layout(w, h, c);
    box.innerHTML = geo.svg; box.style.width = w + 'px'; box.style.height = geo.H + 'px';
  }
  function paintNumbers(pop) {
    const n = app.querySelector('.sb-num'); if (!n) return;
    const c = cur();
    n.textContent = c.count; if (pop) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
    const of = app.querySelector('.sb-of');
    of.textContent = isEn() ? (c.target ? 'of ' + c.target : 'Open count') : c.target ? 'من ' + c.target : 'عدّ مفتوح';
    const set = (k, v) => { const e = app.querySelector(`[data-st="${k}"]`); if (e && e.textContent !== String(v)) { e.textContent = v; if (pop) { e.classList.remove('tick'); void e.offsetWidth; e.classList.add('tick'); } } };
    set('today', st.todayTotal); set('rounds', st.rounds); set('ph', +st.by[c.phrase] || 0);
    const done = c.target && c.count >= c.target; app.querySelector('.sb-center')?.classList.toggle('done', !!done);
    const prg = app.querySelector('.sb-dial .prg');
    if (prg) { const p = c.target ? Math.min(1, c.count / c.target) : (c.count % 33) / 33; prg.setAttribute('stroke-dasharray', `${(p * 100).toFixed(2)} 100`); }
  }
  const SVG = (d, s = 20) => `<svg class="ui-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICO = {
    reset: SVG('<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>', 18),
    on: SVG('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>', 18),
    off: SVG('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="m16 10 4 4M20 10l-4 4"/>', 18),
    vib: SVG('<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4 8v8M20 8v8"/>', 18),
    beads: SVG('<circle cx="12" cy="5" r="2"/><circle cx="6" cy="9" r="2"/><circle cx="18" cy="9" r="2"/><circle cx="7.5" cy="15.5" r="2"/><circle cx="16.5" cy="15.5" r="2"/><path d="M12 17.5v4"/>', 17),
    tap: SVG('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>', 17),
    list: SVG('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>', 17),
    chart: SVG('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    pal: SVG('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.5"/><circle cx="12" cy="7.5" r="1.5"/><circle cx="16" cy="10" r="1.5"/><path d="M12 21a3 3 0 0 1 0-6h3"/>'),
    hand: SVG('<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 10V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-7 7-3 0-5-2-6.5-4L3 13.5a1.6 1.6 0 0 1 2.5-2L9 14"/>'),
    touch: SVG('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M12 11.5V10a1.5 1.5 0 0 1 3 0v2M15 11a1.5 1.5 0 0 1 3 0v3c0 4-3 7-6.5 7S6 19 5 17l-1.6-3a1.5 1.5 0 0 1 2.6-1.5L9 15"/><path d="M5.5 5.5a5 5 0 0 1 9.5-1"/>'),
    island: SVG('<rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="16" cy="12" r="1.3" fill="currentColor"/>', 18),
    fire: '<svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#d8a04a"/></svg>',
  };
  const subtitle = () => st.mode === 'counter' ? (isEn() ? 'Counter' + (st.target ? ' · goal ' + st.target : '') : 'العدّاد' + (st.target ? ' · هدف ' + st.target : '')) : st.mode === 'wird' ? 'الأوراد · ' + wirdOf(st.wird.id).name : `${L(MATS[st.mat].name)} · ${L(SHAPES[st.shape][0])} · ${L(LAYOUTS[st.layout][0])}`;
  const hint = () => st.touchOnly ? 'المس للتسبيح · السحب لا يُحتسب' : st.mode === 'counter' ? 'المس في أي مكان · كل لمسة = تسبيحة واحدة' : st.layout === 'hang' ? 'اسحب الخرزة المضيئة أو المسها · كل سحبة = تسبيحة واحدة' : st.layout === 'vert' ? 'اسحب الخرزة للأسفل أو المسها · كل سحبة = تسبيحة واحدة' : 'المس أو اسحب الخرزة · كل لمسة أو سحبة = تسبيحة واحدة';

  function phraseRow() {
    if (st.mode === 'wird') return `<div class="sb-car" dir="rtl">${WIRDS.map(w => `<button class="sb-ci sb-wi${w.id === st.wird.id ? ' on' : ''}" data-w="${w.id}"><span>${w.name}</span></button>`).join('')}</div>`;
    return `<div class="sb-car" dir="rtl">${PHRASES.map(p => `<button class="sb-ci${p === st.phrase ? ' on' : ''}" data-p="${p}" translate="no"><span>${p}</span></button>`).join('')}</div>`;
  }
  function stepsRow() {
    if (st.mode !== 'wird') return '';
    const w = wirdOf(st.wird.id); if (w.steps.length < 2) return '';
    const pct = w.steps.length > 1 ? st.wird.step / (w.steps.length - 1) * 100 : 0;
    return `<div class="sb-wsteps" style="--p:${pct.toFixed(1)}%">${w.steps.map(([p, n, lab], i) => `<div class="sb-ws${i < st.wird.step ? ' d' : ''}${i === st.wird.step ? ' c' : ''}"><i>${i < st.wird.step ? '✓' : i + 1}</i><b translate="no">${lab || p}</b><small>${i === st.wird.step ? st.wird.n + ' / ' + n : n}</small></div>`).join('')}</div>`;
  }
  function fadlBlock() {
    const c = cur(); let t, src, k;
    if (st.mode === 'wird') { t = c.w.fadl; src = c.w.src; k = 'فضل الورد'; }
    else { const f = FADL[c.phrase]; if (!f) return ''; [t, src] = f; k = 'فضل الذكر'; }
    return `<div class="sb-fadl"><small>${k}</small><q lang="ar" translate="no">${t}</q><em translate="no">${src}</em></div>`;
  }
  function stageMarkup() {
    const c = cur(), long = c.phrase.length > 18 ? ' long' : '';
    const center = `<div class="sb-center"><div class="sb-ph${long}" translate="no">${E(c.phrase)}</div><b class="sb-num">0</b><small class="sb-of"></small></div>`;
    if (st.mode === 'counter') {
      const ticks = Array.from({length: 60}, (_, i) => { const a = i / 60 * 2 * Math.PI, R1 = 127, R2 = i % 5 ? 123 : 119; return `<path d="M${(130 + R1 * Math.sin(a)).toFixed(1)} ${(130 - R1 * Math.cos(a)).toFixed(1)}L${(130 + R2 * Math.sin(a)).toFixed(1)} ${(130 - R2 * Math.cos(a)).toFixed(1)}"/>`; }).join('');
      return `<div class="sb-stage ly-dial" role="button" aria-label="تسبيحة"><div class="sb-dial"><svg viewBox="0 0 260 260"><defs><linearGradient id="sbDg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dca6"/><stop offset="1" stop-color="#b88a3e"/></linearGradient></defs><g class="tk">${ticks}</g><circle class="trk" cx="130" cy="130" r="112"/><circle class="prg" cx="130" cy="130" r="112" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 130 130)"/></svg><div class="sb-disc"></div>${center}</div></div>`;
    }
    return `<div class="sb-stage ly-${st.layout}" role="button" aria-label="تسبيحة"><div class="sb-loop"></div>${center}</div>`;
  }
  function render() {
    const root0 = app.querySelector('.sb'); const keepIn = !root0;
    app.innerHTML = `<div class="sb m-${st.mode}">
      <div class="sb-head"><button class="sb-ib" data-back aria-label="رجوع">${safe(() => uiIcon('back')) || '→'}</button><div class="sb-ht"><h1>المسبحة</h1><small>${subtitle()}</small></div><button class="sb-ib" data-stats aria-label="إحصاءاتك">${ICO.chart}</button><button class="sb-ib" data-pick aria-label="خصّص مسبحتك">${ICO.pal}</button></div>
      <div class="sb-modes" role="tablist">${[['beads', 'الخرز', ICO.beads], ['counter', 'العدّاد', ICO.tap], ['wird', 'الأوراد', ICO.list]].map(([k, t, i]) => `<button role="tab" aria-selected="${st.mode === k}" class="${st.mode === k ? 'on' : ''}" data-mode="${k}">${i}<span>${t}</span></button>`).join('')}</div>
      ${phraseRow()}${stepsRow()}
      ${stageMarkup()}
      <p class="sb-hint">${hint()}</p>
      <div class="sb-tools"><button data-reset>${ICO.reset}<span>تصفير</span></button><button data-snd class="${st.sound ? 'on' : ''}">${st.sound ? ICO.on : ICO.off}<span>${L('الصوت')}</span></button><button data-vib class="${st.vibrate ? 'on' : ''}">${ICO.vib}<span>الاهتزاز</span></button>${LA() ? `<button data-live class="${liveOn ? 'on' : ''}">${ICO.island}<span>في الشريط</span></button>` : ''}</div>
      <div class="sb-stats"><div><b data-st="ph">0</b><span>هذا الذكر</span></div><div><b data-st="rounds">0</b><span>الدورات</span></div><div><b data-st="today">0</b><span>اليوم</span></div></div>
      ${fadlBlock()}
    </div>`;
    const root = app.querySelector('.sb');
    root.querySelector('[data-back]').onclick = () => { const p = safe(() => systemBackParents.get('sebha')); if (p) safe(() => systemBackNavigate(p)); else home(); };
    root.querySelector('[data-stats]').onclick = () => openStats();
    root.querySelector('[data-pick]').onclick = () => openPicker();
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (st.mode === b.dataset.mode) return; if (busy) busy.finish(); st.mode = b.dataset.mode; save(st); sound(st, 'seg', .4); buzz(0, st); render(); });
    root.querySelector('[data-snd]').onclick = e => { st.sound = !st.sound; save(st); const b = e.currentTarget; b.classList.toggle('on', st.sound); b.firstElementChild.outerHTML = st.sound ? ICO.on : ICO.off; };
    root.querySelector('[data-vib]').onclick = e => { st.vibrate = !st.vibrate; save(st); e.currentTarget.classList.toggle('on', st.vibrate); buzz(0, st); };
    root.querySelector('[data-reset]').onclick = resetCount;
    const lb = root.querySelector('[data-live]'); if (lb) lb.onclick = e => liveToggle(e.currentTarget);
    livePush();
    bindCarousel(root);
    bindStage(root.querySelector('.sb-stage'));
    geo = null; drawStage(); paintNumbers(false);
    requestAnimationFrame(() => centerPhrase(false));
    if (keepIn) root.classList.add('in');
  }
  function resetCount() {
    const c = cur(); if (!c.count) return;
    if (st.mode === 'wird') {
      const prev = Object.assign({}, st.wird); st.wird = {id: st.wird.id, step: 0, n: 0}; save(st); render(); sound(st, 'chip', .4);
      safe(() => showSmallNotice('صُفّر الورد', () => { st.wird = prev; save(st); if (view === 'sebha') render(); }));
      return;
    }
    const prev = st.count; st.count = 0; save(st); livePush(); clearDone(); drawStage(); paintNumbers(false); sound(st, 'chip', .4);
    safe(() => showSmallNotice('صُفّر العدّاد', () => { st.count = prev; save(st); if (view === 'sebha') { drawStage(); paintNumbers(false); } }));
  }
  function choose(p, quiet) {
    if (p === st.phrase) return; save(st); st.phrase = p; st.count = +st.counts[st.phrase] || 0; save(st);
    app.querySelectorAll('.sb-ci').forEach(x => x.classList.toggle('on', x.dataset.p === p));
    const ph = app.querySelector('.sb-ph'); if (ph) { ph.textContent = p; ph.classList.remove('swap'); void ph.offsetWidth; ph.classList.add('swap'); }
    const fd = app.querySelector('.sb-fadl'); if (fd) fd.outerHTML = fadlBlock();
    if (!quiet) sound(st, 'chip', .4);
    buzz(0, st); clearDone(); drawStage(); paintNumbers(false); livePush();
  }
  function chooseWird(id) {
    if (id === st.wird.id) return; if (busy) busy.finish();
    st.wirdId = id; st.wird = {id, step: 0, n: 0}; save(st); sound(st, 'chip', .4); buzz(0, st); render();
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
    const car = root.querySelector('.sb-car'); if (!car) return; let t = 0, user = false;
    car.addEventListener('pointerdown', () => { user = true; }, {passive: true});
    car.addEventListener('touchstart', () => { user = true; }, {passive: true});
    car.addEventListener('scroll', () => {
      shade(car); clearTimeout(t);
      t = setTimeout(() => {
        if (!user) return; user = false;
        const mid = car.getBoundingClientRect().left + car.clientWidth / 2; let best = null, bd = 1e9;
        car.querySelectorAll('.sb-ci').forEach(b => { const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = b; } });
        if (!best) return;
        if (best.dataset.w) chooseWird(best.dataset.w); else choose(best.dataset.p);
      }, 160);
    }, {passive: true});
    car.querySelectorAll('.sb-ci').forEach(b => b.onclick = () => { if (b.dataset.w) { chooseWird(b.dataset.w); return; } choose(b.dataset.p); centerPhrase(true); });
  }

  /* One gesture = one count. A drag counts once, as soon as it is long enough, and nothing more until the
     finger lifts; any other touch counts on release. With «لمس فقط» a drag counts nothing. */
  function bindStage(stage) {
    let g = null;
    stage.addEventListener('pointerdown', e => {
      if (e.button > 0 || g) return;
      g = {id: e.pointerId, x: e.clientX, y: e.clientY, counted: false, max: 0};
      safe(() => stage.setPointerCapture(e.pointerId));
    });
    stage.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const d = Math.hypot(e.clientX - g.x, e.clientY - g.y);
      if (d > g.max) g.max = d;
      if (!g.counted && !st.touchOnly && d > 26) { g.counted = true; count(); }
    });
    const end = e => { if (!g || e.pointerId !== g.id) return; const was = g; g = null; if (e.type === 'pointerup' && !was.counted && (!st.touchOnly || was.max <= 26)) count(); };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }
  async function count() {
    if (!st || view !== 'sebha') return;
    if (busy) busy.finish();
    const before = cur();
    if (st.mode === 'wird' && before.count >= before.target) return; // moving to the next step
    if (st.mode !== 'wird' && st.target && st.count >= st.target) { st.count = 0; st.rounds++; clearDone(); } // the tap after a full round starts again from 1
    if (st.mode !== 'counter' && geo && (visual(cur().count) === nBeads() || cur().count === 0)) drawStage(0); // a full strand passed: start again
    if (st.mode === 'wird') st.wird.n++; else st.count++;
    st.todayTotal++; const c = cur(); st.by[c.phrase] = (+st.by[c.phrase] || 0) + 1; save(st); livePush();
    const done = c.target && c.count >= c.target, milestone = !done && c.count % 15 === 0;
    buzz(done ? 3 : milestone ? 2 : 0, st);
    sound(st, done ? 'total' : milestone ? 'lock' : beadSound(st), done ? .7 : milestone ? .5 : .32);
    paintNumbers(true);
    const ws = app.querySelector('.sb-ws.c small'); if (ws) ws.textContent = c.count + ' / ' + c.target;
    if (st.mode === 'counter') pulseDial(); else await animateBead();
    if (done) celebrate();
  }
  function pulseDial() {
    const d = app.querySelector('.sb-disc'); if (!d) return;
    d.classList.remove('hit'); void d.offsetWidth; d.classList.add('hit');
  }
  function animateBead() {
    return new Promise(resolve => {
      const g = geo; if (!g || g.from == null) { drawStage(); return resolve(); }
      const svg = app.querySelector('.sb-svg'), mv = svg?.querySelector('.sb-mv'), restBead = svg?.querySelector('.sb-rest > g:last-child');
      if (!mv) { drawStage(); return resolve(); }
      restBead?.remove();
      const glow = MATS[st.mat].glow, t0 = performance.now(), D = st.layout === 'ring' ? 240 : 300;
      let stop = false;
      const fin = () => { if (stop) return; stop = true; busy = null; drawStage(); if (st.physics) jiggle(); resolve(); };
      busy = {finish: fin};
      mv.innerHTML = `<g style="filter:drop-shadow(0 0 12px ${glow})"><g class="sb-mvb">${beadAt(g.P, g.spr, g.nextIndex, 0, 0, g.r, 0)}</g></g>`;
      const node = mv.querySelector('.sb-mvb'), parts = node.querySelectorAll('use,ellipse[fill^="url(#' + g.P + 's"]');
      const tick = t => {
        if (stop) return; const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3), at = g.from + (g.to - g.from) * e, [x, y, a] = g.T.at(at);
        node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 + .14 * Math.sin(k * Math.PI)).toFixed(3)})`); parts.forEach(p => p.setAttribute('transform', `rotate(${a.toFixed(1)})`));
        if (k < 1) requestAnimationFrame(tick); else fin();
      };
      requestAnimationFrame(tick);
    });
  }
  // «فيزياء الخرز»: the neighbours of the bead that just passed knock against each other and settle
  function jiggle() {
    const svg = app.querySelector('.sb-svg'); if (!svg) return;
    const last = svg.querySelector('.sb-done-b > g:last-of-type'), first = svg.querySelector('.sb-rest > g:last-child');
    [last, first].forEach((el, i) => { if (!el) return; el.classList.add('sb-knock', i ? 'b' : 'a'); });
    svg.classList.remove('sway'); void svg.getBoundingClientRect(); if (st.layout === 'hang') svg.classList.add('sway');
  }
  function celebrate() {
    const c = app.querySelector('.sb'); if (!c) return;
    clearDone();
    const stage = c.querySelector('.sb-stage'); stage?.classList.remove('glow'); void stage?.offsetWidth; stage?.classList.add('glow');
    if (st.mode === 'wird') { advanceWird(); return; }
    const pop = document.createElement('div'); pop.className = 'sb-done'; pop.innerHTML = isEn() ? 'Round complete <em>' + st.target + '</em> · tap to start again' : 'اكتملت الدورة <em>' + st.target + '</em> · المس للبدء من جديد';
    c.appendChild(pop); requestAnimationFrame(() => pop.classList.add('on'));
  }
  function clearDone() { app.querySelectorAll('.sb-done').forEach(e => e.remove()); }
  function advanceWird() {
    const w = wirdOf(st.wird.id), next = st.wird.step + 1;
    if (next < w.steps.length) {
      setTimeout(() => { if (view !== 'sebha' || st.mode !== 'wird' || st.wird.id !== w.id) return; st.wird = {id: w.id, step: next, n: 0}; save(st); sound(st, 'seg', .45); render(); }, 850);
      return;
    }
    st.wird = {id: w.id, step: 0, n: 0}; save(st);
    const c = app.querySelector('.sb'); if (!c) return;
    const box = document.createElement('div'); box.className = 'sb-fin';
    box.innerHTML = `<div class="sb-fin-c"><span class="sb-fin-ring">✓</span><h3>${isEn() ? 'You completed: ' + (safe(() => uiTranslate(w.name)) || w.name) : 'أتممت ورد ' + w.name}</h3><p>تقبّل الله منك</p><p class="sb-fin-t" lang="ar" translate="no">«${w.fadl}»</p><small translate="no">${w.src}</small><button data-ok>${L('تمّ')}</button></div>`;
    c.appendChild(box); requestAnimationFrame(() => box.classList.add('on'));
    box.querySelector('[data-ok]').onclick = () => { box.classList.remove('on'); setTimeout(() => { box.remove(); if (view === 'sebha') render(); }, 300); };
  }

  window.sebhaHome = function () {
    enterSection('sebha', 'n-dua');
    st = load();
    if (LA()) { liveRead(); liveTake(); }
    app.innerHTML = '';
    render();
  };

  /* ----------------------------------------------------------------- sheets */
  function closeSheet() { if (!sheet) return; const s = sheet; sheet = null; s.classList.remove('up'); setTimeout(() => s.remove(), 380); }
  async function openSheet(html, cls) {
    if (sheet) return null;
    sheet = document.createElement('div'); sheet.className = 'sb-wrap'; if (cls) sheet.classList.add(cls);
    sheet.innerHTML = `<div class="sb-sheet" role="dialog" aria-modal="true"><div class="sb-grip"></div>${html}</div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
    const s = sheet; frame().then(() => s.classList.add('up'));
    return s;
  }
  const tog = (k, on, icon, t, sub) => `<button class="sb-opt" data-tg="${k}"><span class="sb-oi">${icon}</span><span class="sb-ot"><b>${t}</b><small>${sub}</small></span><i class="sb-sw${on ? '' : ' off'}"></i></button>`;

  function openPicker() {
    const d = {mat: st.mat, shape: st.shape, layout: st.layout, tassel: st.tassel, sep: st.sep, cord: st.cord, target: st.target, physics: st.physics, feel: st.feel, touchOnly: st.touchOnly, vibrate: st.vibrate};
    let tab = 'mat';
    const TABS = [['mat', 'الخامة'], ['shape', 'الشكل'], ['layout', 'الطريقة'], ['acc', 'الإكسسوار']];
    const preview = () => `<div class="sb-prev">${strand(d.mat, d.shape, 300, 120, 7, 17, d.cord)}<span>${L(SHAPES[d.shape][0])} · ${L(MATS[d.mat].name)} · ${L(LAYOUTS[d.layout][0])}</span></div>`;
    const body = () => {
      if (tab === 'mat') return `<div class="sb-grid">${Object.keys(MATS).map(k => `<button class="sb-card${k === d.mat ? ' on' : ''}" data-m="${k}">${strand(k, d.shape)}<b>${L(MATS[k].name)}</b><span>${MATS[k].sub}</span></button>`).join('')}</div>`;
      if (tab === 'shape') return `<div class="sb-grid g3">${Object.keys(SHAPES).map(k => `<button class="sb-card${k === d.shape ? ' on' : ''}" data-s="${k}">${strand(d.mat, k, 100, 48, 4, 8.5)}<b>${SHAPES[k][0]}</b><span>${L(SHAPES[k][1])}</span></button>`).join('')}</div>`;
      if (tab === 'layout') return `<div class="sb-grid">${Object.keys(LAYOUTS).map(k => `<button class="sb-card${k === d.layout ? ' on' : ''}" data-l="${k}">${layoutThumb(k)}<b>${LAYOUTS[k][0]}</b><span>${LAYOUTS[k][1]}</span></button>`).join('')}</div>
        <div class="sb-lab">عدد التسبيحات في الدورة</div><div class="sb-seg">${TARGETS.map(([v, l]) => `<button data-t="${v}" class="${v === d.target ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="sb-lab">${L('التفاعل')}</div><div class="sb-opts">${tog('physics', d.physics, ICO.hand, 'فيزياء الخرز', 'تتصادم الخرزات بلطف بعد كل تسبيحة')}${tog('feel', d.feel, ICO.vib, 'إحساس الخامة', 'صوت واهتزاز مختلف لكل خامة')}${tog('touchOnly', d.touchOnly, ICO.touch, 'لمس فقط', 'لا يُحتسب السحب، اللمس وحده يسبّح')}${tog('vibrate', d.vibrate, ICO.vib, 'اهتزاز مميز', 'نبضة كل ١٥ تسبيحة وعند آخر خرزة')}</div>`;
      const tas = k => { const c = k === 'silver' ? '#d9dde3' : k === 'silk' ? '#9a3a3a' : '#d8ae5a'; return `<svg width="54" height="64" viewBox="0 0 60 70"><ellipse cx="30" cy="16" rx="6" ry="13" fill="url(#sbLg2)"/>${k === 'none' ? '' : `<path d="M23 30h14l-2 6h-10z" fill="${k === 'silk' ? '#7a2d2d' : c}"/>${Array.from({length: 9}, (_, j) => `<path d="M${26 + j} 36Q${22 + j * 2} 52 ${18 + j * 3} 66" stroke="${c}" stroke-width="1.3" fill="none"/>`).join('')}`}</svg>`; };
      const sep = k => `<svg width="70" height="30" viewBox="0 0 70 30"><path d="M2 15h66" class="sb-cord c-gold"/><ellipse cx="12" cy="15" rx="8" ry="6.5" fill="url(#sbLg2)"/><ellipse cx="58" cy="15" rx="8" ry="6.5" fill="url(#sbLg2)"/>${k === 'ring' ? '<rect x="32" y="7" width="6" height="16" rx="2" fill="#d8ae5a"/>' : k === 'bead' ? '<circle cx="35" cy="15" r="5" fill="#d9dde3" stroke="#8a919b" stroke-width=".6"/>' : k === 'disc' ? '<ellipse cx="35" cy="15" rx="3" ry="9" fill="#d8ae5a"/>' : ''}</svg>`;
      const cord = k => `<svg width="60" height="24" viewBox="0 0 60 24"><path d="M4 8 Q30 24 56 8" class="sb-cord c-${k}" style="stroke-width:2.6" fill="none"/></svg>`;
      return `<svg width="0" height="0" style="position:absolute"><defs><radialGradient id="sbLg2" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff3cf"/><stop offset=".55" stop-color="#e2ac4c"/><stop offset="1" stop-color="#a8681a"/></radialGradient></defs></svg>
        <div class="sb-lab">الشرابة <small>في الطريقة الدائرية والعمودية</small></div><div class="sb-acc">${Object.keys(TASSELS).map(k => `<button class="${k === d.tassel ? 'on' : ''}" data-ta="${k}">${tas(k)}<b>${L(TASSELS[k])}</b></button>`).join('')}</div>
        <div class="sb-lab">الفواصل <small>كل ١١ خرزة في الطريقة الدائرية</small></div><div class="sb-acc">${Object.keys(SEPS).map(k => `<button class="${k === d.sep ? 'on' : ''}" data-se="${k}">${sep(k)}<b>${L(SEPS[k])}</b></button>`).join('')}</div>
        <div class="sb-lab">لون الخيط</div><div class="sb-acc">${Object.keys(CORDS).map(k => `<button class="${k === d.cord ? 'on' : ''}" data-co="${k}">${cord(k)}<b>${L(CORDS[k])}</b></button>`).join('')}</div>`;
    };
    const html = `<h2>خصّص مسبحتك</h2><p>معاينة حيّة قبل الاعتماد</p><div data-prev>${preview()}</div>
      <div class="sb-tabs">${TABS.map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${L(t)}</button>`).join('')}</div>
      <div data-body>${body()}</div><button class="sb-save" data-save>اعتمد هذه السبحة</button>`;
    openSheet(html).then(s => {
      if (!s) return;
      const paint = (all) => { if (all) s.querySelector('[data-body]').innerHTML = body(); s.querySelector('[data-prev]').innerHTML = preview(); bindBody(); };
      const tapFx = () => { sound(st, 'chip', .4); buzz(0, st); };
      function bindBody() {
        const B = s.querySelector('[data-body]');
        B.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { d.mat = b.dataset.m; tapFx(); paint(true); });
        B.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { d.shape = b.dataset.s; tapFx(); paint(true); });
        B.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { d.layout = b.dataset.l; tapFx(); paint(true); });
        B.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { d.target = +b.dataset.t; tapFx(); B.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); });
        B.querySelectorAll('[data-ta]').forEach(b => b.onclick = () => { d.tassel = b.dataset.ta; tapFx(); paint(true); });
        B.querySelectorAll('[data-se]').forEach(b => b.onclick = () => { d.sep = b.dataset.se; tapFx(); paint(true); });
        B.querySelectorAll('[data-co]').forEach(b => b.onclick = () => { d.cord = b.dataset.co; tapFx(); paint(true); });
        B.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { const k = b.dataset.tg; d[k] = !d[k]; b.querySelector('.sb-sw').classList.toggle('off', !d[k]); if (k === 'vibrate' && d[k]) buzz(2, Object.assign({}, st, {vibrate: true})); });
      }
      s.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; s.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); sound(st, 'seg', .35); paint(true); });
      bindBody();
      s.querySelector('[data-save]').onclick = () => {
        if (d.target !== st.target) { st.target = d.target; if (st.target && st.count > st.target) st.count = 0; }
        Object.assign(st, {mat: d.mat, shape: d.shape, layout: d.layout, tassel: d.tassel, sep: d.sep, cord: d.cord, physics: d.physics, feel: d.feel, touchOnly: d.touchOnly, vibrate: d.vibrate});
        if (st.mode === 'counter') st.mode = 'beads';
        save(st); sound(st, 'lock', .5); closeSheet(); clearDone(); if (busy) busy.finish(); render();
      };
    });
  }

  function streak() {
    let n = 0; const d = new Date();
    if (!(+st.hist[today()] > 0)) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 365; i++) { const k = dkey(d); if (+st.hist[k] > 0) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  function openStats() {
    save(st);
    const DAYS = isEn() ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'], week = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dkey(d); week.push({l: DAYS[d.getDay()], n: +st.hist[k] || 0, t: !i}); }
    const max = Math.max(1, ...week.map(w => w.n)), total = week.reduce((a, w) => a + w.n, 0), sk = streak();
    const left = Math.max(0, st.goal - st.todayTotal), p = Math.min(1, st.todayTotal / st.goal);
    const by = Object.entries(st.by).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]), bmax = by[0]?.[1] || 1;
    const html = `<h2>إحصاءاتك</h2><p>ذكرك يُكتب ويُحفظ</p>
      <div class="sb-goal"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="trk"/><circle cx="60" cy="60" r="52" class="prg" pathLength="100" stroke-dasharray="${(p * 100).toFixed(1)} 100" transform="rotate(-90 60 60)"/></svg><div class="sb-gn"><b>${st.todayTotal}</b><small>${isEn() ? 'of' : 'من'} ${st.goal}</small></div>
        <div class="sb-gt"><b>هدفك اليوم</b><span>${left ? (isEn() ? `${left} more to reach your goal` : `باقي ${left} تسبيحة لتكمل هدفك`) : 'أكملت هدفك اليوم، بارك الله فيك'}</span>${sk ? `<em>${ICO.fire} ${sk} ${isEn() ? (sk === 1 ? 'day' : 'days in a row') : sk === 1 ? 'يوم' : 'أيام متتالية'}</em>` : ''}</div></div>
      <div class="sb-week"><div class="sb-wh"><b>هذا الأسبوع</b><span>${isEn() ? 'Total' : 'المجموع'} ${total}</span></div><div class="sb-bars">${week.map(w => `<div class="${w.t ? 't' : ''}"><small>${w.n || ''}</small><i style="height:${Math.max(4, w.n / max * 100).toFixed(0)}%"></i><span>${w.l}</span></div>`).join('')}</div></div>
      <div class="sb-lab">أذكارك اليوم</div>${by.length ? `<div class="sb-by">${by.map(([ph, n]) => `<div><b translate="no">${ph.length > 22 ? ph.split('،')[0] + '…' : ph}</b><i><s style="width:${(n / bmax * 100).toFixed(0)}%"></s></i><em>${n}</em></div>`).join('')}</div>` : '<p class="sb-empty">لم تسبّح بعد اليوم، ابدأ بلمسة</p>'}
      <div class="sb-lab">هدفك اليومي</div><div class="sb-seg">${GOALS.map(g => `<button data-g="${g}" class="${g === st.goal ? 'on' : ''}">${g}</button>`).join('')}</div>`;
    openSheet(html, 'stats').then(s => {
      if (!s) return;
      s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.goal = +b.dataset.g; save(st); sound(st, 'chip', .4); closeSheet(); setTimeout(openStats, 400); });
    });
  }

  /* ----------------------------------------------------------------- wiring */
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    if (sheet) { closeSheet(); return true; }
    const fin = document.querySelector('.sb-fin'); if (fin) { fin.querySelector('[data-ok]')?.click(); return true; }
    return prevBack ? prevBack.apply(this, args) : false;
  };
  const origEnter = window.enterSection;
  window.enterSection = function (...args) { if (sheet) closeSheet(); if (busy) busy.finish(); return origEnter.apply(this, args); };
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (view === 'sebha' && st) drawStage(); }, 120); });
})();
