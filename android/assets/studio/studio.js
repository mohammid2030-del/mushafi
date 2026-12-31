'use strict';
/* استديو مصحفي — the screens: scenes, the verse and its reciter, the design with a live preview, saving, and «أعمالي».
   Loaded only when opened (MushafiData 'studio'). Drawing is studio/engine.js's; the film is made by the phone itself
   (AndroidReader.studioExport). A film always ends with the end of its last verse and never passes one minute. */
(function () {
const E = StudioEngine, T = (s, ...a) => a.reduce((t, x, i) => t.replace('{' + i + '}', x), uiTranslate(s));
const safe = fn => { try { return fn() } catch (e) { return undefined } }, R = () => window.AndroidReader, haptic = n => safe(() => R()?.haptic?.(n));
const KEY = 'mushafi.studio.works.v1', LAST = 'mushafi.studio.last.v1';
const READERS = [[7, 'مشاري راشد العفاسي', 'mishary-alafasy'], [3, 'عبدالرحمن السديس', 'abdurrahman-as-sudais'], [2, 'عبد الباسط عبد الصمد', 'abdulbasit-abdulsamad'], [6, 'محمود خليل الحصري', 'mahmoud-alhusary']];
const IDEAS = [[88, 17, 20], [94, 5, 6], [55, 1, 4], [13, 28, 28], [39, 53, 53], [2, 152, 152], [50, 6, 7], [67, 3, 3], [36, 38, 40], [93, 1, 5], [14, 7, 7], [24, 35, 35]];
const ICON = { play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14"/>', scene: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 17l5-5 4 4 3-3 4 4"/>', words: '<path d="M5 19l7-14 7 14M8 14h8"/>', show: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>', place: '<path d="M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3M4 12h16"/>', size: '<path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.7l7.2-4.3M8.4 13.3l7.2 4.3"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>' };
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const fresh = () => ({ c: 88, a: 17, b: 20, r: 7, scenes: ['stars'], each: false, style: 'word', size: 1, color: 'white', pos: 'mid', shade: 1, ref: true, fmt: 'tall', kind: 'video' });
let D = { ...fresh(), ...(safe(() => JSON.parse(localStorage.getItem(LAST) || 'null')) || {}) }, kind = 'all', tab = 'scenes', tool = 'scene', picked = false;
const keep = () => safe(() => localStorage.setItem(LAST, JSON.stringify(D)));
const works = () => { const w = safe(() => JSON.parse(localStorage.getItem(KEY) || '[]')); return Array.isArray(w) ? w.filter(x => x && x.id && x.d) : [] };
const saveWorks = w => { for (let n = w.length; n >= 0; n--) try { localStorage.setItem(KEY, JSON.stringify(w.slice(0, n))); return n === w.length } catch (e) {} return false };
const canFilm = () => typeof R()?.studioExport === 'function', surah = c => chapters[c - 1], ayah = (c, v) => surah(c).verses[v - 1];
const name = c => 'سورة ' + surah(c).name_arabic, N = n => ar(n), sec = s => N(Math.round(s));
const clock = s => N(Math.floor(s / 60)) + ':' + N(String(Math.floor(s % 60)).padStart(2, '0'));

/* ---------- how long each verse is, and when each of its words is said ---------- */
const times = {}, jobs = {};
function loadTimes(r) {
  if (times[r]) return Promise.resolve(times[r]);
  return jobs[r] || (jobs[r] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = `studio/words-${r}.js`; s.onload = ok; s.onerror = no; document.head.append(s) }).then(() => {
    const raw = atob(studioWords[r]), out = times[r] = {}; let p = 0; const n16 = () => { const v = raw.charCodeAt(p) | raw.charCodeAt(p + 1) << 8; p += 2; return v / 100 };
    for (const c of chapters) for (const v of c.verses) { const n = raw.charCodeAt(p++), st = []; for (let i = 0; i < n; i++) st.push(n16()); out[v.verse_key] = { st: n ? st : null, end: n16() } }
    delete studioWords[r]; return out;
  }).catch(e => { delete jobs[r]; throw e }));
}
const about = k => (times[D.r]?.[k]?.end || 0) + .35, sum = (a, b) => { let s = 0; for (let v = a; v <= b; v++) s += about(D.c + ':' + v); return s };
const ROOM = E.MAX - E.LEAD - E.TAIL;
const lengths = {};   // the real length of a recording, from the file itself
function measure(url) {
  return lengths[url] || (lengths[url] = new Promise((ok, no) => { const a = new Audio(); a.preload = 'metadata'; const t = setTimeout(() => no(Error('slow')), 15000); a.onloadedmetadata = () => { clearTimeout(t); isFinite(a.duration) && a.duration > .3 ? ok(a.duration) : no(Error('length')) }; a.onerror = () => { clearTimeout(t); no(Error('audio')) }; a.src = url }).catch(e => { delete lengths[url]; throw e }));
}
async function verses() {
  const T0 = await loadTimes(D.r), out = [];
  for (let v = D.a; v <= D.b; v++) { const k = D.c + ':' + v, url = audioIndex[D.r]?.urls?.[k]; if (!url) throw Error('audio'); out.push({ key: k, no: v.toLocaleString('ar-SA-u-nu-arab'), text: ayah(D.c, v).text_uthmani, url, starts: T0[k].st, ref: `${name(D.c)}، الآية ${v.toLocaleString('ar-SA-u-nu-arab')}` }) }
  const L = D.kind === 'image' ? out.map(() => 1) : await Promise.all(out.map(x => measure(x.url))); out.forEach((x, i) => { x.len = Math.max(L[i], T0[x.key].end || 0) });
  const f = n => n.toLocaleString('ar-SA-u-nu-arab'); out[0].refAll = `${name(D.c)}، الآيات ${f(D.a)}–${f(D.b)}`;
  if (D.kind !== 'image' && out.reduce((s, x) => s + x.len, 0) > ROOM) throw Error('long');
  return out;
}

/* ---------- the live preview ---------- */
let P = null;   // {painter, canvas, spec, audio[], t, on, raf}
function stop(end) {
  if (!P) return; P.on = false; cancelAnimationFrame(P.raf); P.audio?.forEach(a => a.pause()); mark();
  if (end) { P.audio?.forEach(a => { a.removeAttribute('src'); a.load() }); P.painter?.free(); P = null }
}
const mark = () => { const b = app.querySelector('[data-play]'); if (b && P) { b.innerHTML = ic(P.on ? 'pause' : 'play'); b.setAttribute('aria-label', uiTranslate(P.on ? 'إيقاف مؤقت' : 'تشغيل')) } };
function show() { if (!P?.spec) return; P.painter.draw(P.t); const s = P.spec, bar = app.querySelector('.st-line i'), l = app.querySelector('[data-time]'); if (bar) bar.style.width = 100 * P.t / s.dur + '%'; if (l) l.textContent = clock(P.t) + ' / ' + clock(s.dur) }
function frame(now) {
  if (!P?.on) return; const s = P.spec, dt = Math.max(0, Math.min(.1, (now - P.last) / 1000)); P.last = now; let t = P.t + dt;
  const i = s.audio.findIndex(a => t >= a.at && t < a.at + a.len);
  if (i >= 0) { const el = P.audio[i], want = t - s.audio[i].at; if (P.now !== i) { P.now = i; if (Math.abs(el.currentTime - want) > .15) el.currentTime = want; el.play().catch(() => {}) } else if (el.readyState < 3 && !el.ended) t = P.t; else if (!el.paused && Math.abs(el.currentTime - want) > .08) t = s.audio[i].at + el.currentTime } // the voice leads, the picture follows
  else P.now = -1;
  if (t >= s.dur) { P.t = s.dur; show(); stop(); P.t = 0; P.ended = true; return }
  P.t = t; show(); P.raf = requestAnimationFrame(frame);
}
function play() { if (!P?.spec || P.spec.still) return; safe(() => playback.status === 'playing' && pauseAudio()); P.on = true; P.now = -2; P.last = performance.now(); if (P.ended) { P.ended = false; P.audio.forEach(a => { a.currentTime = 0 }) } mark(); P.raf = requestAnimationFrame(frame) }
let turn = 0;
async function refresh(auto) {
  const my = ++turn, box = app.querySelector('.st-stage'); if (!box || !P) return; const was = P.on || auto; stop(); keep(); box.classList.add('wait'); say('');
  try {
    const v = await verses(), [w] = E.FORMATS[D.fmt], scale = Math.min(1, Math.max(.5, (box.clientWidth * Math.min(2, devicePixelRatio || 1)) / w)), s = await E.build(D, v, { scale }); if (my !== turn || !P) return;
    await P.painter.set(s); if (my !== turn || !P) return;
    const same = P.spec && P.urls === v.map(x => x.url).join(); P.spec = s; fit();
    if (!s.still && !same) { P.audio?.forEach(a => a.pause()); P.audio = v.map(x => { const a = new Audio(); a.preload = 'auto'; a.src = x.url; return a }); P.urls = v.map(x => x.url).join(); P.t = 0 }
    if (P.t > s.dur) P.t = 0; if (!was && !s.still && P.t < 1) { P.t = Math.min(s.dur - 1, E.LEAD + v[0].len - .5); show(); P.t = 0 } else show();
    box.classList.remove('wait'); app.querySelector('.st-ctl')?.toggleAttribute('hidden', s.still); if (was && !s.still) play();
  } catch (e) { if (my !== turn) return; console.warn('studio', e.message); box.classList.remove('wait'); say(e.message === 'long' ? 'هذه الآيات أطول من دقيقة، قلّل عددها.' : e.message === 'webgl' || e.message === 'shader' ? 'تعذر عرض المعاينة على هذا الجهاز.' : 'تعذر تحميل التلاوة، تأكد من الاتصال بالإنترنت.', true) }
}
function say(m, again) { const e = app.querySelector('.st-say'); if (!e) return; e.hidden = !m; e.innerHTML = m ? `<span>${uiTranslate(m)}</span>${again ? `<button type="button">${uiTranslate('إعادة المحاولة')}</button>` : ''}` : ''; const b = e.querySelector('button'); if (b) b.onclick = () => refresh() }
// the page may be drawn at a smaller scale (text size), so the editor's height is set from what is really on screen
const top = () => { const e = app.querySelector('.st-ed'); if (!e) return; const r = e.getBoundingClientRect(), h = parseFloat(getComputedStyle(e).height), want = innerHeight - r.top - scrollY; if (r.height > 0 && Math.abs(r.height - want) > 2) e.style.height = h * want / r.height + 'px' };
function fit() { top(); const box = app.querySelector('.st-stage'), c = P?.canvas; if (!box || !c || !P.spec) return; const k = Math.min(box.clientWidth / P.spec.W, box.clientHeight / P.spec.H); c.style.width = P.spec.W * k + 'px'; c.style.height = P.spec.H * k + 'px' }
addEventListener('resize', () => fit()); document.addEventListener('visibilitychange', () => { if (document.hidden) stop() });
const enter0 = enterSection; enterSection = function (v, n) { if (P && v !== 'studio-edit') stop(true); document.body.classList.toggle('st-edit', v === 'studio-edit'); document.querySelector('.st-sheet')?.remove(); return enter0.apply(this, arguments) };

/* ---------- pages ---------- */
const seg = (list, on, k) => `<div class="st-seg" role="tablist">${list.map(([id, n]) => `<button type="button" role="tab" aria-selected="${id === on}" data-${k}="${id}">${n}</button>`).join('')}</div>`;
function home(t) {
  if (t) tab = t; enterSection('studio', 'n-home');
  app.innerHTML = `<div class="st">${sectionHeading('استديو مصحفي', 'آية بصوت قارئك فوق أجمل المناظر', 'home()')}${seg([['scenes', 'المشاهد'], ['works', 'أعمالي']], tab, 'tab')}<div class="st-body"></div></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; home() });
  tab === 'works' ? drawWorks() : drawScenes(); uiLocalize?.(app);
}
const tile = (s, on) => `<button type="button" class="st-tile${on ? ' on' : ''}" data-scene="${s.id}" aria-label="${s.n}"><img src="studio/t/${s.id}.jpg" alt="" loading="lazy"><b>${s.n}</b></button>`;
function drawScenes() {
  const box = app.querySelector('.st-body');
  box.innerHTML = `<div class="st-chips">${STUDIO_KINDS.map(([id, n]) => `<button type="button" aria-pressed="${id === kind}" data-kind="${id}">${n}</button>`).join('')}</div><div class="st-grid">${STUDIO_SCENES.filter(s => kind === 'all' || s.k === kind).map(s => tile(s)).join('')}</div><div class="st-foot"><button type="button" class="st-go" data-new>${ic('plus')}<span>ابدأ بآية</span></button></div>`;
  box.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; const x = box.querySelector('.st-chips').scrollLeft; drawScenes(); uiLocalize?.(box); box.querySelector('.st-chips').scrollLeft = x });
  box.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { D.scenes = [b.dataset.scene]; D.each = false; keep(); haptic('light'); studioAyah() });
  box.querySelector('[data-new]').onclick = () => studioAyah();
}
function drawWorks() {
  const box = app.querySelector('.st-body'), w = works();
  box.innerHTML = w.length ? `<div class="st-grid">${w.map((x, i) => `<button type="button" class="st-tile" data-work="${i}"><img src="${/^data:image\/jpeg;base64,/.test(x.thumb) ? x.thumb : ''}" alt=""><i>${x.d.kind === 'image' ? uiTranslate('صورة') : clock(x.dur || 0)}</i><b data-no-translate translate="no">${esc(name(x.d.c))} ${N(x.d.a)}${x.d.b > x.d.a ? '–' + N(x.d.b) : ''}</b></button>`).join('')}</div>` : `<div class="st-empty">${ic('scene')}<b>لا توجد أعمال بعد</b><p>كل صورة أو فيديو تحفظه يظهر هنا.</p><button type="button" class="st-go" data-new><span>ابدأ أول عمل</span></button></div>`;
  box.querySelectorAll('[data-work]').forEach(b => b.onclick = () => workSheet(works()[+b.dataset.work]));
  const n = box.querySelector('[data-new]'); if (n) n.onclick = () => studioAyah();
}

/* the verse and its reciter */
function ayahPage() {
  picked = true; enterSection('studio-ayah', 'n-home');
  app.innerHTML = `<div class="st">${sectionHeading('الآية والقارئ', '', 'studioHome()')}
   <div class="st-card st-pick"><label><span>السورة</span><select data-c data-no-translate translate="no">${chapters.map(c => `<option value="${c.id}">${c.id.toLocaleString('ar-SA-u-nu-arab')} ${c.name_arabic}</option>`).join('')}</select></label><label><span>من الآية</span><select data-a></select></label><label><span>إلى الآية</span><select data-b></select></label></div>
   <div class="st-ideas"></div><div class="st-card st-text" lang="ar" dir="rtl" translate="no" data-no-translate></div>
   <h2 class="st-h">القارئ</h2><div class="st-readers">${READERS.map(([id, n, img]) => `<button type="button" data-r="${id}" aria-pressed="${id === D.r}"><img src="images/${img}.png" alt=""><span>${n}</span></button>`).join('')}</div>
   <div class="st-card st-len"><div><b>مدة الفيديو</b><b data-len></b></div><p class="st-line"><i></i></p><div><small data-end></small><small>الحد ٦٠ ثانية</small></div></div>
   <div class="st-foot"><button type="button" class="st-go" data-next><span>التالي: التصميم</span></button></div></div>`;
  const q = s => app.querySelector(s), sel = { c: q('[data-c]'), a: q('[data-a]'), b: q('[data-b]') };
  q('.st-ideas').innerHTML = IDEAS.map(([c, a, b], i) => `<button type="button" data-idea="${i}" data-no-translate translate="no">${surah(c).name_arabic} ${N(a)}${b > a ? '–' + N(b) : ''}</button>`).join('');
  const last = () => { let b = D.a; const n = surah(D.c).verses.length; while (b < n && sum(D.a, b + 1) <= ROOM) b++; return b };
  function draw() {
    const n = surah(D.c).verses.length; D.a = Math.min(Math.max(1, D.a), n); const top = times[D.r] ? last() : n; D.b = Math.min(Math.max(D.a, D.b), top);
    sel.c.value = D.c; sel.a.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${N(i + 1)}</option>`).join(''); sel.a.value = D.a;
    sel.b.innerHTML = Array.from({ length: top - D.a + 1 }, (_, i) => `<option value="${D.a + i}">${N(D.a + i)}</option>`).join(''); sel.b.value = D.b;
    q('.st-text').innerHTML = Array.from({ length: D.b - D.a + 1 }, (_, i) => `${esc(ayah(D.c, D.a + i).text_uthmani)} <span>﴿${(D.a + i).toLocaleString('ar-SA-u-nu-arab')}﴾</span>`).join(' ');
    const s = times[D.r] ? sum(D.a, D.b) : 0, long = s > ROOM, tot = s + E.LEAD + E.TAIL; q('[data-len]').textContent = s ? T('{0} ثانية', sec(tot)) : '…'; q('.st-len i').style.width = Math.min(100, tot / E.MAX * 100) + '%';
    q('.st-len').classList.toggle('long', long); q('[data-end]').textContent = long ? uiTranslate('هذه الآية وحدها أطول من دقيقة. جرّب قارئًا آخر، أو احفظها صورة.') : T('تنتهي مع نهاية الآية {0}', N(D.b));
    D.kind = long ? 'image' : D.kind; app.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === D.r))); keep();
  }
  sel.c.onchange = () => { D.c = +sel.c.value; D.a = D.b = 1; draw() }; sel.a.onchange = () => { const n = D.b - D.a; D.a = +sel.a.value; D.b = D.a + Math.max(0, n); draw() }; sel.b.onchange = () => { D.b = +sel.b.value; draw() };
  app.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { [D.c, D.a, D.b] = IDEAS[+b.dataset.idea]; haptic('light'); draw() });
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { D.r = +b.dataset.r; draw(); times[D.r] || loadTimes(D.r).then(() => app.contains(sel.c) && draw()).catch(() => {}) });
  q('[data-next]').onclick = () => { if (D.b === D.a) D.each = false; if (!D.each) D.scenes = D.scenes.slice(0, 1); keep(); studioEdit() };
  draw(); uiLocalize?.(app); loadTimes(D.r).then(() => app.contains(sel.c) && draw()).catch(() => {});
}

/* the design */
const TOOLS = [['scene', 'المشهد'], ['words', 'الخط'], ['show', 'الظهور'], ['place', 'المكان'], ['sun', 'الإضاءة'], ['size', 'المقاس']];
const opts = (k, list) => `<div class="st-opts">${list.map(([v, n]) => `<button type="button" data-set="${k}" data-v="${v}" aria-pressed="${String(D[k]) === String(v)}">${n}</button>`).join('')}</div>`;
function panel() {
  const p = app.querySelector('.st-panel'), many = D.b > D.a && D.kind === 'video'; if (!p) return; const x = p.querySelector('.st-strip')?.scrollLeft || 0;
  p.innerHTML = { scene: () => `${many ? opts('each', [[false, 'مشهد واحد'], [true, 'مشهد لكل آية']]) : ''}<div class="st-strip">${STUDIO_SCENES.map(s => tile(s, D.scenes.includes(s.id))).join('')}</div>`,
    words: () => opts('size', [[.8, 'صغير'], [1, 'متوسط'], [1.2, 'كبير']]) + opts('color', [['white', 'أبيض'], ['cream', 'عاجي'], ['gold', 'ذهبي']]),
    show: () => opts('style', [['word', 'مع القارئ'], ['ayah', 'الآية كاملة'], ['rise', 'صعود هادئ']]) + opts('ref', [[true, 'مع اسم السورة'], [false, 'الآية فقط']]),
    place: () => opts('pos', [['top', 'أعلى'], ['mid', 'الوسط'], ['low', 'أسفل']]), sun: () => opts('shade', [[0, 'مضيء'], [1, 'متوازن'], [2, 'هادئ']]),
    size: () => opts('fmt', [['tall', 'طولي'], ['post', 'منشور'], ['square', 'مربع'], ['wide', 'عرضي']]) + `<small>${{ tall: 'سناب وستوري وريلز وتيك توك، 9:16', post: 'منشور إنستقرام، 4:5', square: 'مربع، 1:1', wide: 'يوتيوب، 16:9' }[D.fmt]}</small>` }[tool]();
  const st = p.querySelector('.st-strip'); if (st) st.scrollLeft = x;
  p.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { const k = b.dataset.set, v = b.dataset.v; D[k] = v === 'true' ? true : v === 'false' ? false : k === 'size' || k === 'shade' ? +v : v; if (k === 'each') D.scenes = v === 'true' ? series(D.scenes[0]) : D.scenes.slice(0, 1); haptic('light'); panel(); refresh() });
  p.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { const id = b.dataset.scene; D.scenes = D.each && many ? series(id) : [id]; haptic('light'); panel(); refresh() });
  app.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool))); uiLocalize?.(p);
}
/** A scene for each verse: the chosen one first, then others that suit it, no two alike side by side. */
function series(id) { const n = Math.min(12, D.b - D.a + 1), s = STUDIO_SCENES.find(x => x.id === id) || STUDIO_SCENES[0], hs = s.k === 'haram', pool = STUDIO_SCENES.filter(x => x.id !== s.id && (hs ? x.k === 'haram' || x.k === 'sky' : x.k !== 'haram')); const out = [s.id]; let k = s.k; while (out.length < n && pool.length) { let i = pool.findIndex(x => x.k !== k); if (i < 0) i = 0; const x = pool.splice(i, 1)[0]; out.push(x.id); k = x.k } return out }
function editPage() {
  enterSection('studio-edit', 'n-home');
  app.innerHTML = `<div class="st-ed"><div class="st-bar screen-heading"><button class="round-action" data-back aria-label="رجوع" onclick="studioAyah()">${uiIcon('back')}</button><div class="st-seg st-kind"><button type="button" data-k="video" aria-selected="${D.kind === 'video'}">فيديو</button><button type="button" data-k="image" aria-selected="${D.kind === 'image'}">صورة</button></div><button type="button" class="st-go" data-save>حفظ</button></div>
   <div class="st-stage wait"><canvas></canvas><span class="st-spin"></span><div class="st-say" hidden></div></div>
   <div class="st-ctl"><button type="button" data-play aria-label="تشغيل">${ic('play')}</button><p class="st-line" data-seek><i></i></p><small data-time></small></div>
   <div class="st-panel"></div><div class="st-tools">${TOOLS.map(([k, n]) => `<button type="button" data-tool="${k}"><i>${ic(k)}</i>${n}</button>`).join('')}</div></div>`;
  const canvas = app.querySelector('canvas'); try { P = { canvas, painter: E.Painter(canvas), t: 0, on: false } } catch (e) { P = null; say('تعذر عرض المعاينة على هذا الجهاز.'); app.querySelector('.st-stage').classList.remove('wait') }
  app.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; panel() });
  app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { D.kind = b.dataset.k; app.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-selected', String(x === b))); panel(); refresh() });
  app.querySelector('[data-play]').onclick = () => P?.on ? stop() : play(); canvas.onclick = () => P?.on ? stop() : play();
  app.querySelector('[data-seek]').onclick = e => { if (!P?.spec) return; const r = e.currentTarget.getBoundingClientRect(), on = P.on; stop(); P.ended = false; P.t = P.spec.dur * Math.min(1, Math.max(0, getComputedStyle(e.currentTarget).direction === 'rtl' ? (r.right - e.clientX) / r.width : (e.clientX - r.left) / r.width)); show(); if (on) play() };
  app.querySelector('[data-save]').onclick = exportSheet; top(); requestAnimationFrame(top); panel(); uiLocalize?.(app); refresh(true);
}

/* ---------- saving ---------- */
let X = null;   // the film being made: {id, sheet}
function sheet(html, onclose) {
  document.querySelector('.st-sheet')?.remove(); const s = document.createElement('div'); s.className = 'st-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.innerHTML = `<div>${html}</div>`;
  s.shut = () => { s.remove(); onclose?.() }; s.onclick = e => { if (e.target === s && !X) s.shut() }; document.body.append(s); uiLocalize?.(s); return s;
}
function exportSheet() {
  if (!P?.spec) return; stop(); const [w, h] = E.FORMATS[D.fmt];
  const s = sheet(`<h2>${D.kind === 'image' ? 'حفظ الصورة' : 'حفظ الفيديو'}</h2><p dir="ltr">${w} × ${h}</p><button type="button" class="st-go" data-start>${ic('save')}<span>حفظ في أعمالي</span></button><button type="button" class="st-alt" data-shut>إلغاء</button>`);
  s.querySelector('[data-shut]').onclick = s.shut; s.querySelector('[data-start]').onclick = () => make();
}
async function thumb(v) { const c = document.createElement('canvas'), p = E.Painter(c); try { const s = await E.build({ ...D, kind: 'image' }, v, { scale: 1 / 3 }); await p.set(s); p.draw(0); return c.toDataURL('image/jpeg', .78) } finally { p.free() } }
async function make() {
  if (X) return; if (D.kind === 'video' && !canFilm()) { sheet('<h2>حفظ الفيديو يعمل داخل التطبيق</h2>'); return }
  const id = 'st' + Date.now().toString(36), s = sheet(`<h2>${D.kind === 'image' ? 'جارٍ تجهيز الصورة' : 'جارٍ تجهيز الفيديو'}</h2><p class="st-line"><i></i></p><small data-p>يُجهَّز داخل جوالك، أبقِ التطبيق مفتوحًا.</small><button type="button" class="st-alt" data-stop>إلغاء</button>`);
  X = { id, s, d: { ...D, scenes: [...D.scenes] } }; s.querySelector('[data-stop]').onclick = () => { safe(() => R().studioCancel()); X = null; s.shut() };
  try {
    const v = await verses(), one = v.length > 1 && D.kind === 'video' ? [v[0]] : v; X.thumb = await thumb(one); if (X?.id !== id) return;
    const spec = await E.build(D, v); if (X?.id !== id) return; X.dur = spec.dur;
    if (D.kind === 'image') { const c = document.createElement('canvas'), p = E.Painter(c); await p.set(spec); p.draw(0); const b = c.toDataURL('image/jpeg', .93); p.free(); X.img = b; if (R()?.studioImage) R().studioImage(id, b.split(',')[1]); else done({ id, state: 'done' }) }
    else R().studioExport(JSON.stringify({ ...E.portable(spec), id }));
  } catch (e) { fail() }
}
function fail(code) { if (!X) return; X = null; const s = sheet(`<h2>${code === 'space' ? 'لا توجد مساحة كافية في الجهاز' : code === 'net' ? 'تعذر تحميل التلاوة، تأكد من الاتصال بالإنترنت.' : 'تعذر حفظ العمل'}</h2><button type="button" class="st-go" data-again><span>إعادة المحاولة</span></button><button type="button" class="st-alt" data-shut>إلغاء</button>`); s.querySelector('[data-again]').onclick = () => { s.shut(); exportSheet() }; s.querySelector('[data-shut]').onclick = s.shut }
function done(m) {
  const w = { id: m.id, d: X.d, thumb: X.thumb, dur: X.dur, at: Date.now(), img: undefined }, list = works(); X.s.remove(); X = null; haptic('success');
  const all = [w, ...list], full = saveWorks(all); if (!full) { const left = new Set(works().map(x => x.id)); all.forEach(x => { if (!left.has(x.id)) safe(() => R()?.studioDelete?.(x.id)) }) }
  studioHome('works'); workSheet(w, true);
}
window.onStudio = m => { if (typeof m === 'string') m = safe(() => JSON.parse(m)); if (!m) return;
  if (m.state === 'gallery') { showSmallNotice(uiTranslate(m.ok ? 'حُفظ في صور جوالك' : 'تعذر الحفظ في الجوال')); return }
  if (!X || m.id !== X.id) return; if (m.state === 'progress') { const i = X.s.querySelector('i'), l = X.s.querySelector('[data-p]'); if (i) i.style.width = Math.round(m.p * 100) + '%'; if (l) l.textContent = N(Math.round(m.p * 100)) + '٪' } else if (m.state === 'done') done(m); else fail(m.code) };
function workSheet(w, isNew) {
  if (!w) return; const f = w.d.b > w.d.a ? N(w.d.a) + '–' + N(w.d.b) : N(w.d.a);
  const s = sheet(`<div class="st-work"><img src="${w.thumb}" alt=""><div>${isNew ? '<b>تم الحفظ في أعمالك</b>' : ''}<b data-no-translate translate="no">${esc(name(w.d.c))} ${f}</b><small>${w.d.kind === 'image' ? 'صورة' : 'فيديو'}</small></div></div><button type="button" class="st-go" data-share>${ic('share')}<span>مشاركة</span></button><div class="st-two"><button type="button" class="st-alt" data-gal>حفظ في الجوال</button><button type="button" class="st-alt" data-edit>تعديل</button></div><button type="button" class="st-alt st-del" data-del>حذف من أعمالي</button>`);
  s.querySelector('[data-share]').onclick = () => safe(() => R().studioShare(w.id)); s.querySelector('[data-gal]').onclick = () => safe(() => R().studioGallery(w.id));
  s.querySelector('[data-edit]').onclick = () => { D = { ...fresh(), ...w.d }; keep(); s.shut(); studioEdit() };
  const del = s.querySelector('[data-del]'); del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = uiTranslate('اضغط مرة ثانية للحذف'); return } safe(() => R()?.studioDelete?.(w.id)); saveWorks(works().filter(x => x.id !== w.id)); s.shut(); studioHome('works') };
}
const back0 = window.handleNativeBack; window.handleNativeBack = function () { const s = document.querySelector('.st-sheet'); if (s) { if (!X) s.shut(); return true } return back0.apply(this, arguments) };
window.studioHome = home; window.studioAyah = ayahPage; window.studioEdit = editPage;
// each page returns to the one it was opened from
for (const n of ['studioHome', 'studioAyah', 'studioEdit']) navWrap(n);
window.studio = { open: () => studioHome('scenes'), get design() { return D }, set design(d) { D = { ...fresh(), ...d } }, state: () => P, works, verses, series, make };
})();
