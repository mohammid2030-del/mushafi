'use strict';
/* استديو مصحفي — two pages: the studio (a reel of scenes and «أعمالي») and the design, where the picture itself is touched:
   the verse is dragged and pinched on it, a side swipe changes the scene. Loaded only when opened (MushafiData 'studio').
   Drawing is studio/engine.js's; the film is made by the phone itself (AndroidReader.studioExport).
   A film always ends with the end of its last verse and never passes two and a half minutes. «فاجئني» asks for the time and
   the meaning wanted, and studio/mix.js chooses the rest. */
(function () {
const E = StudioEngine, T = (s, ...a) => a.reduce((t, x, i) => t.replace('{' + i + '}', x), uiTranslate(s));
const safe = fn => { try { return fn() } catch (e) { return undefined } }, R = () => window.AndroidReader, haptic = n => safe(() => R()?.haptic?.(n));
const KEY = 'mushafi.studio.works.v1', LAST = 'mushafi.studio.last.v1', HINT = 'mushafi.studio.hint.v1';
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('reduce-motion');
/* The reciters: verse by verse recordings. d: the folder at everyayah.com (none: audio-index.js has the addresses) · w: the
   moment of each word is known · q: pace beside Alafasy's, a first guess until the recordings themselves are measured.
   Word moments (studio/words-*.js): quran-align by Colin Fair, CC BY 4.0. */
const READERS = [
  { id: 7, n: 'مشاري راشد العفاسي', i: 'mishary-alafasy', w: 1 }, { id: 3, n: 'عبدالرحمن السديس', i: 'abdurrahman-as-sudais', w: 1 },
  { id: 'shuraim', n: 'سعود الشريم', i: 'saud-alshuraim', d: 'Saood_ash-Shuraym_128kbps', w: 1 }, { id: 'maher', n: 'ماهر المعيقلي', i: 'maher-almuaiqly', d: 'MaherAlMuaiqly128kbps', q: .73 },
  { id: 'dosari', n: 'ياسر الدوسري', i: 'yasser-aldosari', d: 'Yasser_Ad-Dussary_128kbps', q: .93 }, { id: 'minshawi', n: 'محمد صديق المنشاوي', i: 'muhammad-alminshawi', d: 'Minshawy_Murattal_128kbps', w: 1 },
  { id: 6, n: 'محمود خليل الحصري', i: 'mahmoud-alhusary', w: 1 }, { id: 2, n: 'عبد الباسط عبد الصمد', i: 'abdulbasit-abdulsamad', w: 1 },
  { id: 'qatami', n: 'ناصر القطامي', i: 'nasser-alqatami', d: 'Nasser_Alqatami_128kbps', q: .7 }, { id: 'juhany', n: 'عبدالله الجهني', i: 'abdullah-aljuhany', d: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', q: .7 },
  { id: 'hudhaify', n: 'علي الحذيفي', i: 'ali-alhudhaifi', d: 'Hudhaify_128kbps', q: 1.01 }, { id: 'ayyoub', n: 'محمد أيوب', i: 'muhammad-ayyub', d: 'Muhammad_Ayyoub_128kbps', q: 1.07 },
  { id: 'shatri', n: 'أبو بكر الشاطري', d: 'Abu_Bakr_Ash-Shaatree_128kbps', w: 1 }, { id: 'rifai', n: 'هاني الرفاعي', d: 'Hani_Rifai_192kbps', w: 1 },
  { id: 'ajmi', n: 'أحمد العجمي', d: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', q: .94 }, { id: 'ghamdi', n: 'سعد الغامدي', d: 'Ghamadi_40kbps', q: .87 },
  { id: 'budair', n: 'صلاح البدير', d: 'Salah_Al_Budair_128kbps', q: .82 }, { id: 'qasim', n: 'عبدالمحسن القاسم', d: 'Muhsin_Al_Qasim_192kbps', q: .72 },
  { id: 'abbad', n: 'فارس عباد', d: 'Fares_Abbad_64kbps', q: .75 }, { id: 'qahtani', n: 'خالد القحطاني', d: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps', q: .9 },
  { id: 'basfar', n: 'عبدالله بصفر', d: 'Abdullah_Basfar_192kbps', q: .98 }, { id: 'jibreel', n: 'محمد جبريل', d: 'Muhammad_Jibreel_128kbps', q: .89 },
  { id: 'jaber', n: 'علي جابر', d: 'Ali_Jaber_64kbps', q: .87 }, { id: 'matroud', n: 'عبدالله مطرود', d: 'Abdullah_Matroud_128kbps', q: .93 },
  { id: 'akhdar', n: 'إبراهيم الأخضر', i: 'ibrahim-alakhdar', d: 'Ibrahim_Akhdar_32kbps', q: 1.15 }, { id: 'tablawi', n: 'محمد الطبلاوي', d: 'Mohammad_al_Tablaway_128kbps', w: 1 },
  { id: 'banna', n: 'محمود علي البنا', d: 'mahmoud_ali_al_banna_32kbps', q: .97 }, { id: 'minshawi-m', n: 'المنشاوي', s: 'مجوّد', i: 'muhammad-alminshawi', d: 'Minshawy_Mujawwad_192kbps', w: 1 },
  { id: 'basit-m', n: 'عبد الباسط', s: 'مجوّد', i: 'abdulbasit-abdulsamad', d: 'Abdul_Basit_Mujawwad_128kbps', w: 1 }];
const reader = id => READERS.find(r => String(r.id) === String(id)) || READERS[0], p3 = n => String(n).padStart(3, '0');
const soundOf = (r, c, v) => r.d ? `https://everyayah.com/data/${r.d}/${p3(c)}${p3(v)}.mp3` : audioIndex[r.id]?.urls?.[c + ':' + v];
const IDEAS = [[94, 5, 6], [2, 152, 152], [13, 28, 28], [39, 53, 53], [55, 1, 4], [93, 1, 5], [65, 3, 3], [2, 186, 186], [14, 7, 7], [50, 16, 16], [3, 173, 173], [89, 27, 30], [2, 255, 255], [24, 35, 35], [88, 17, 20], [67, 1, 2], [59, 22, 24], [112, 1, 4]];
const ICON = { film: '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 11l6-3.500v9L15 13z"/>', grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800"/>', play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14"/>', scene: '<rect x="3" y="5" width="18" height="14" rx="3.4"/><path d="M4 17l5-5 4 4 3-3 4 4"/><circle cx="15.6" cy="9.4" r="1.3"/>', ayah: '<path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.500 2-1.500 5-1.900 8-1.500V5c-3-.4-6 0-8 1.500zM12 6.500v13"/>', voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', words: '<path d="M5 19l7-14 7 14M8 14h8"/>', move: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>', size: '<path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/>', luck: '<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900zM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>', plus: '<path d="M12 5v14M5 12h14"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.7l7.200-4.300M8.400 13.300l7.200 4.300"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', find: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>', down: '<path d="M6 9l6 6 6-6"/>' };
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const fresh = () => ({ c: 88, a: 17, b: 20, r: 7, scenes: ['camels-film'], each: true, cast: {}, style: 'word', size: 1, color: 'white', pos: 'auto', shade: 1, ref: true, fmt: 'tall', kind: 'video', q: 1 });
let D = { ...fresh(), ...(safe(() => JSON.parse(localStorage.getItem(LAST) || 'null')) || {}) }, kind = 'all', tool = 'scene', slot = 0;
const keep = () => safe(() => localStorage.setItem(LAST, JSON.stringify(D)));
const works = () => { const w = safe(() => JSON.parse(localStorage.getItem(KEY) || '[]')); return Array.isArray(w) ? w.filter(x => x && x.id && x.d) : [] };
const saveWorks = w => { for (let n = w.length; n >= 0; n--) try { localStorage.setItem(KEY, JSON.stringify(w.slice(0, n))); return n === w.length } catch (e) {} return false };
const canFilm = () => typeof R()?.studioExport === 'function', surah = c => chapters[c - 1], ayah = (c, v) => surah(c).verses[v - 1], scene = id => STUDIO_SCENES.find(s => s.id === id) || STUDIO_SCENES[0];
const name = c => 'سورة ' + surah(c).name_arabic, N = n => ar(n), F = n => n.toLocaleString('ar-SA-u-nu-arab'), sec = s => N(Math.round(s));
const span = (a, b) => b > a ? N(a) + '–' + N(b) : N(a), clock = s => N(Math.floor(s / 60)) + ':' + N(String(Math.floor(s % 60)).padStart(2, '0'));
const face = r => r.i ? `<img src="images/${r.i}.png" alt="" loading="lazy">` : `<span class="st-mic">${ic('voice')}</span>`;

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
// a reciter whose words are not timed borrows Alafasy's lengths at his own pace, only to guess until the files are measured
const book = () => { const r = reader(D.r); return r.w ? r.id : 7 }, ready = () => !!times[book()];
const endOf = k => (times[book()]?.[k]?.end || 0) * (reader(D.r).w ? 1 : reader(D.r).q);
const lengths = {}, about = k => { const [c, v] = k.split(':'), l = known[soundOf(reader(D.r), +c, +v)]; return Math.max(l || 0, endOf(k) * (l ? 0 : 1)) + (l ? .02 : .3) }, known = {};
const sum = (a, b) => { let s = 0; for (let v = a; v <= b; v++) s += about(D.c + ':' + v); return s };
const ROOM = E.MAX - E.LEAD - E.TAIL;
function measure(url) {   // the real length of a recording, from the file itself
  return lengths[url] || (lengths[url] = new Promise((ok, no) => { const a = new Audio(); a.preload = 'metadata'; const t = setTimeout(() => no(Error('slow')), 40000); a.onloadedmetadata = () => { clearTimeout(t); isFinite(a.duration) && a.duration > .3 ? ok(known[url] = a.duration) : no(Error('length')) }; a.onerror = () => { clearTimeout(t); no(Error('audio')) }; a.src = url }).catch(e => { delete lengths[url]; throw e }));
}
async function verses() {
  const r = reader(D.r), T0 = await loadTimes(book()), out = [];
  for (let v = D.a; v <= D.b; v++) { const k = D.c + ':' + v, url = soundOf(r, D.c, v); if (!url) throw Error('audio'); out.push({ key: k, no: F(v), text: ayah(D.c, v).text_uthmani, url, starts: r.w ? T0[k].st : null, ref: `${name(D.c)}، الآية ${F(v)}` }) }
  const L = D.kind === 'image' ? out.map(() => 1) : await Promise.all(out.map(x => measure(x.url))); out.forEach((x, i) => { x.len = r.w && D.kind !== 'image' ? Math.max(L[i], T0[x.key].end || 0) : L[i] });
  out[0].refAll = `${name(D.c)}، الآيات ${F(D.a)}–${F(D.b)}`;
  if (D.kind !== 'image' && out.reduce((s, x) => s + x.len, 0) > ROOM) throw Error('long');
  return out;
}
/** The chosen verses; if this reciter's own pace takes them past a minute, the last ones step out, never part of a verse. */
async function fitting() { for (let cut = false; ; cut = true) try { const v = await verses(); if (cut) { keep(); showSmallNotice(T('ينتهي الفيديو عند الآية {0} ليبقى في حدود دقيقتين ونصف', N(D.b))); panel() } return v } catch (e) { if (e.message !== 'long' || D.b <= D.a) throw e; D.b-- } }

/* ---------- the live preview ---------- */
let P = null;   // {painter, canvas, spec, audio[], t, on, raf, live}
function stop(end) {
  if (!P) return; P.on = false; cancelAnimationFrame(P.raf); P.painter?.rest(); P.audio?.forEach(a => a.pause()); mark();
  if (end) { P.audio?.forEach(a => { a.removeAttribute('src'); a.load() }); P.painter?.free(); P = null }
}
const mark = () => { const b = app.querySelector('[data-play]'); if (b && P) { b.innerHTML = ic(P.on ? 'pause' : 'play'); b.setAttribute('aria-label', uiTranslate(P.on ? 'إيقاف مؤقت' : 'تشغيل')) } };
function show() { if (!P?.spec) return; P.shown = P.t; P.painter.draw(P.t, P.live, !!P.on); const s = P.spec, bar = app.querySelector('.st-ctl i'), l = app.querySelector('[data-time]'); if (bar) bar.style.width = 100 * P.t / s.dur + '%'; if (l) l.textContent = clock(P.t) + ' / ' + clock(s.dur) }
/* The picture's clock. It follows the voice by running a little faster or slower and never steps back: a step back, even of
   a few frames while the next verse's recording starts, would be seen as a flash in the middle of a change of scene. */
function frame(now) {
  if (!P?.on) return; const s = P.spec, dt = Math.max(0, Math.min(.1, (now - P.last) / 1000)); P.last = now; let rate = 1;
  const i = s.audio.findIndex(a => P.t >= a.at && P.t < a.at + a.len);
  if (i >= 0) {
    const el = P.audio[i], want = P.t - s.audio[i].at;
    if (P.now !== i) { P.now = i; const nx = P.audio[i + 1]; if (nx && nx.preload !== 'auto') { nx.preload = 'auto'; nx.load() } if (Math.abs(el.currentTime - want) > .15) el.currentTime = want; el.play().catch(() => {}) }
    if (!el.ended) { const off = el.currentTime - want; rate = el.paused || el.readyState < 3 || el.currentTime < .02 ? (want > .12 ? 0 : .6) : off < -.6 ? 0 : off > 1 ? 4 : Math.max(.3, Math.min(1.7, 1 + off * 2.5)) }
  } else P.now = -1;
  const t = P.t + dt * rate;
  if (t >= s.dur) { P.t = s.dur; stop(); poster(); P.ended = true; return }
  P.t = t; show(); P.raf = requestAnimationFrame(frame);
}
function play() { if (!P?.spec || P.spec.still || P.on) return; safe(() => playback.status === 'playing' && pauseAudio()); P.on = true; P.now = -2; P.last = performance.now(); if (P.ended) { P.ended = false; P.audio.forEach(a => { a.currentTime = 0 }) } mark(); P.raf = requestAnimationFrame(frame) }
/** At rest before the beginning the picture is not the dark first moment but the first verse, whole. */
function poster() { const s = P.spec, a = s.audio[0]; P.t = Math.min(s.dur - 1, a.at + a.len - .5); show(); P.t = 0; const bar = app.querySelector('.st-ctl i'), l = app.querySelector('[data-time]'); if (bar) bar.style.width = 0; if (l) l.textContent = clock(0) + ' / ' + clock(s.dur) }
let turn = 0;
/** Draws the design again. What is on the screen goes on until the new picture is ready, then gives way to it. */
async function refresh(auto) {
  const my = ++turn, box = app.querySelector('.st-stage'); if (!box || !P) return; keep(); say(''); ambient(D.scenes[0]); tell();
  const slow = setTimeout(() => my === turn && box.classList.add('wait'), P.spec ? 450 : 0), gone = () => my !== turn || !P;
  try {
    const v = await fitting(), [w] = E.FORMATS[D.fmt], scale = Math.min(1, Math.max(.5, (box.clientWidth * Math.min(2, devicePixelRatio || 1)) / w)); if (gone()) return;
    const s = await E.build(D, v, { scale }); if (gone()) return; const ok = await P.painter.set(s); if (gone() || !ok) return;
    const same = P.spec && P.urls === v.map(x => x.url).join() && !s.still && !P.spec.still, was = P.on || auto || P.still; P.spec = s; P.live = null; P.still = s.still && was; fit(); box.classList.remove('leave');
    if (s.still) { stop(); P.t = 0; show() } else if (!same) { stop(); P.audio?.forEach(a => { a.removeAttribute('src'); a.load() }); P.audio = v.map((x, i) => { const a = new Audio(); a.preload = i < 2 ? 'auto' : 'none'; a.src = x.url; return a }); P.urls = v.map(x => x.url).join(); P.t = 0; P.ended = false }
    if (!s.still) { if (P.t > s.dur) P.t = 0; if (!P.on && P.t < 1) poster(); else show(); if (was) play() }
    if (many() && D.each) { D.cast = Object.fromEntries(s.scenes.map(x => [x.key, x.id])); D.scenes = s.scenes.map(x => x.id); keep(); ambient(D.scenes[0]) } app.querySelector('.st-ctl')?.toggleAttribute('hidden', s.still); tell(); if (met && D.mix) { StudioMix.remember({ ...met, scenes: s.scenes.map(x => x.id) }); met = null } if (tool === 'scene' && many() && D.each) panel();
  } catch (e) { if (gone()) return; console.warn('studio', e.message); stop(); say(e.message === 'long' ? 'هذه الآية وحدها أطول من دقيقتين ونصف. جرّب قارئًا آخر، أو احفظها صورة.' : e.message === 'webgl' || e.message === 'shader' ? 'تعذر عرض المعاينة على هذا الجهاز.' : 'تعذر تحميل التلاوة، تأكد من الاتصال بالإنترنت.', e.message !== 'long') }
  finally { clearTimeout(slow); if (my === turn) box.classList.remove('wait') }
}
function say(m, again) { const e = app.querySelector('.st-say'); if (!e) return; e.hidden = !m; e.innerHTML = m ? `<span>${uiTranslate(m)}</span>${again ? `<button type="button">${uiTranslate('إعادة المحاولة')}</button>` : ''}` : ''; const b = e.querySelector('button'); if (b) b.onclick = () => refresh() }
const tell = () => { const e = app.querySelector('[data-what]'); if (e) e.innerHTML = `<b>${esc(surah(D.c).name_arabic)} ${span(D.a, D.b)}</b><small>${esc(uiTranslate(reader(D.r).n))}${reader(D.r).s ? ' · ' + uiTranslate(reader(D.r).s) : ''}</small>` };
/** The colours of the scene, soft behind the page. */
function ambient(id) { const e = app.querySelector('.st-amb'); if (!e || e.dataset.id === id) return; e.dataset.id = id; const i = new Image(); i.alt = ''; i.src = `studio/m/${scene(id).id}.webp`; const old = [...e.children]; i.decode().catch(() => {}).then(() => { if (e.dataset.id !== id) return; e.append(i); requestAnimationFrame(() => requestAnimationFrame(() => i.classList.add('on'))); setTimeout(() => old.forEach(o => o.remove()), 900) }) }
// the page may be drawn at a smaller scale (text size), so the editor's height is set from what is really on screen
const top = () => { const e = app.querySelector('.st-ed'); if (!e) return; const r = e.getBoundingClientRect(), h = parseFloat(getComputedStyle(e).height), want = innerHeight - r.top - scrollY; if (r.height > 0 && Math.abs(r.height - want) > 2) e.style.height = h * want / r.height + 'px' };
function fit() { top(); const box = app.querySelector('.st-stage'), c = P?.canvas; if (!box || !c || !P.spec) return; const k = Math.min(box.clientWidth / P.spec.W, box.clientHeight / P.spec.H); c.style.width = P.spec.W * k + 'px'; c.style.height = P.spec.H * k + 'px' }
addEventListener('resize', () => { fit(); reel?.() }); document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); hush() } });
const enter0 = enterSection; enterSection = function (v, n) { if (P && v !== 'studio-edit') stop(true); reel = null; document.body.classList.toggle('st-edit', v === 'studio-edit'); document.querySelector('.st-sheet')?.remove(); hush(); return enter0.apply(this, arguments) };

/* ---------- the studio ---------- */
let reel = null;
const short = v => { const t = Array.from({ length: v[2] - v[1] + 1 }, (_, i) => ayah(v[0], v[1] + i).text_uthmani).join(' '); let k = 0; return `<span class="st-v${t.length > 150 ? ' s' : t.length > 70 ? ' m' : ''}" lang="ar" dir="rtl" translate="no" data-no-translate>${E.words(t).map(w => `<span style="--i:${k++}">${esc(w)}</span>`).join(' ')}</span>` };
function home() {
  enterSection('studio', 'n-home'); const w = works();
  app.innerHTML = `<div class="st st-home"><div class="st-amb" aria-hidden="true"></div>${sectionHeading('استديو مصحفي', 'آية بصوت قارئك فوق أجمل المناظر', 'home()')}
    <div class="st-chips">${STUDIO_KINDS.map(([id, n]) => `<button type="button" aria-pressed="${id === kind}" data-kind="${id}">${n}</button>`).join('')}</div>
    <div class="st-reel" tabindex="0"></div><p class="st-name" aria-live="polite"></p>
    <div class="st-cta"><button type="button" class="st-go" data-new>${ic('plus')}<span>صمّم هذا المشهد</span></button><button type="button" class="st-glass st-luck" data-luck>${ic('luck')}<span>فاجئني</span></button></div>
    <h2 class="st-h" id="st-mine">أعمالي</h2>${w.length ? `<div class="st-grid">${w.map((x, i) => `<button type="button" class="st-tile" data-work="${i}"><img src="${/^data:image\/jpeg;base64,/.test(x.thumb) ? x.thumb : ''}" alt=""><i>${x.d.kind === 'image' ? uiTranslate('صورة') : clock(x.dur || 0)}</i><b data-no-translate translate="no">${esc(surah(x.d.c).name_arabic)} ${span(x.d.a, x.d.b)}</b></button>`).join('')}</div>` : `<p class="st-glass st-empty">كل صورة أو فيديو تحفظه يظهر هنا، جاهزًا للمشاركة في أي وقت.</p>`}</div>`;
  const q = s => app.querySelector(s), box = q('.st-reel'); let on = '', raf = 0;
  const cards = () => [...box.children], centre = c => c.offsetLeft - box.scrollLeft + c.offsetWidth / 2 - box.clientWidth / 2;
  const go = (c, soft = true) => c && box.scrollBy({ left: centre(c), behavior: soft && !calm() ? 'smooth' : 'auto' });
  const turnCards = reel = () => { raf = 0; let best = null, min = 1e9;
    for (const c of cards()) { const p = Math.max(-1.4, Math.min(1.4, centre(c) / c.offsetWidth)), a = Math.abs(p); if (!calm()) c.style.transform = a > 1.35 ? 'scale(.8)' : `perspective(900px) rotateY(${(p * -16).toFixed(2)}deg) scale(${(1 - a * .13).toFixed(3)})`; if (a < min) { min = a; best = c } }
    if (best && best.dataset.scene !== on) { on = best.dataset.scene; roll(best); cards().forEach(c => c.classList.toggle('on', c === best)); const s = scene(on); q('.st-name').textContent = uiTranslate(s.n); ambient(on) } };
  // the card in the middle comes alive when its scene is a filmed one
  let rolling = 0; const roll = c => { clearTimeout(rolling); box.querySelectorAll('video').forEach(v => { v.pause(); v.remove() }); const s = scene(c.dataset.scene); if (!s.film || calm()) return; rolling = setTimeout(() => E.Painter.whole('studio/v/' + s.id + '.mp4').then(u => { if (on !== s.id || !c.isConnected) return; const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('playsinline', ''); v.src = u; v.onplaying = () => v.classList.add('on'); c.querySelector('img').after(v); v.play().catch(() => v.remove()) }).catch(() => {}), 450) };
  const fill = () => { const list = STUDIO_SCENES.filter(s => kind === 'all' || (kind === 'film' ? s.film : s.k === kind)); on = ''; box.innerHTML = list.map(s => `<button type="button" class="st-card" data-scene="${s.id}" aria-label="${esc(uiTranslate(s.n))}"><img src="studio/m/${s.id}.webp" alt="" loading="lazy">${s.film ? `<i class="st-film">${ic('film')}</i>` : ''}${short(s.v)}</button>`).join('');
    cards().forEach(c => { c.onclick = () => { if (c.classList.contains('on')) design(c.dataset.scene); else { haptic('light'); go(c) } } }); requestAnimationFrame(() => { go(cards()[Math.max(0, list.findIndex(s => s.id === D.scenes[0]))], false); turnCards() }) };
  box.onscroll = () => { if (!raf) raf = requestAnimationFrame(turnCards) };
  box.onkeydown = e => { const by = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (by) { e.preventDefault(); const c = cards(); go(c[c.findIndex(x => x.dataset.scene === on) + by]) } };
  app.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; app.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); haptic('light'); fill() });
  q('[data-new]').onclick = () => design(on || STUDIO_SCENES[0].id);
  q('[data-luck]').onclick = () => mixSheet();
  app.querySelectorAll('[data-work]').forEach(b => b.onclick = () => workSheet(works()[+b.dataset.work]));
  fill(); uiLocalize?.(app);
}
/** Opens the design with the scene and the verses shown on its card. */
function design(id) { const s = scene(id); [D.c, D.a, D.b] = s.v; Object.assign(D, { scenes: [s.id], each: true, cast: { [`${D.c}:${D.a}~0`]: s.id }, pos: 'auto', mix: null }); tool = 'scene'; slot = 0; keep(); haptic('light'); studioEdit() }

/* ---------- the design ---------- */
const TOOLS = [['scene', 'المشهد'], ['ayah', 'الآية'], ['voice', 'القارئ'], ['words', 'الخط'], ['move', 'الحركة'], ['size', 'المقاس']];
const INK = { white: '#fff', cream: '#fff3dc', gold: '#f0cf87', sky: '#cfe3ff', rose: '#ffd5c6' };
const opts = (k, list) => `<div class="st-opts">${list.map(([v, n]) => `<button type="button" data-set="${k}" data-v="${v}" aria-pressed="${String(D[k]) === String(v)}">${n}</button>`).join('')}</div>`;
const slider = (k, n, a, b, step) => `<label class="st-slide"><span>${n}</span><input type="range" data-range="${k}" min="${a}" max="${b}" step="${step}" value="${D[k]}" style="--p:${(D[k] - a) / (b - a) * 100}%"></label>`;
const many = () => D.kind === 'video';
// the row under the picture: the scene in use first, then those that suit the verses; the whole library is one touch away
// what the verses behind the chosen scene speak of, and the scenes that show it, the best first
const spoken = () => { const c = many() && D.each && P?.spec?.scenes[slot]; if (c?.sees) return c.sees; for (let v = D.a; v <= D.b; v++) { const l = StudioMix.sees(D.c + ':' + v, E.words(ayah(D.c, v).text_uthmani)).map(x => x[0]).filter(x => x !== '='); if (l.length) return l } return [] };
const suited = () => StudioMix.like(spoken(), StudioMix.about(D.c, D.a)), near = id => [scene(id), ...suited().filter(s => s.id !== scene(id).id).slice(0, 23)];
const tile = (s, on) => `<button type="button" class="st-tile${on ? ' on' : ''}" data-scene="${s.id}" aria-label="${esc(uiTranslate(s.n))}"><img src="studio/m/${s.id}.webp" alt="" loading="lazy">${s.film ? `<i class="st-film">${ic('film')}</i>` : ''}</button>`;
function panel() {
  const p = app.querySelector('.st-panel'); if (!p) return; const x = p.querySelector('.st-strip')?.scrollLeft || 0, each = many() && D.each, count = each ? D.scenes.length : 1; if (slot >= count) slot = 0;
  p.innerHTML = { scene: () => `${many() ? `<div class="st-opts st-slots">${`<button type="button" data-set="each" data-v="${!D.each}" aria-pressed="${D.each}">مشهد لكل آية</button>`}${each && count > 1 ? Array.from({ length: count }, (_, i) => `<button type="button" class="st-slot" data-slot="${i}" aria-pressed="${i === slot}" aria-label="${T('المشهد {0}', N(i + 1))}"><img src="studio/m/${scene(D.scenes[i % D.scenes.length]).id}.webp" alt=""><b>${N(i + 1)}</b></button>`).join('') : ''}</div>` : ''}<div class="st-strip"><button type="button" class="st-tile st-all st-glass" data-library>${ic('grid')}<b>المكتبة</b></button>${near(each ? D.scenes[slot] : D.scenes[0]).map(s => tile(s, each ? D.scenes[slot] === s.id : D.scenes[0] === s.id)).join('')}</div>`,
    words: () => slider('size', 'حجم الخط', .6, 1.5, .02) + slider('shade', 'تظليل الخلفية', 0, 2, .05) + `<div class="st-opts st-inks">${Object.entries(INK).map(([k, c]) => `<button type="button" data-set="color" data-v="${k}" aria-pressed="${D.color === k}" aria-label="${{ white: 'أبيض', cream: 'عاجي', gold: 'ذهبي', sky: 'سماوي', rose: 'لون وردي' }[k]}"><i style="background:${c}"></i></button>`).join('')}<button type="button" data-set="ref" data-v="${!D.ref}" aria-pressed="${!!D.ref}">اسم السورة</button></div>`,
    move: () => opts('style', [['word', 'مع القارئ'], ['ayah', 'الآية كاملة'], ['rise', 'صعود هادئ']]) + `<small>${D.kind === 'image' ? 'الحركة تظهر في الفيديو فقط.' : D.style !== 'word' ? 'تظهر الآية كلها مع بداية تلاوتها.' : reader(D.r).w ? 'تظهر كل كلمة لحظة نطقها.' : 'مع هذا القارئ تظهر الآية كاملة. لتظهر كلمة بكلمة اختر قارئًا عليه علامة «كلمة بكلمة».'}</small>`,
    size: () => `<div class="st-fmts">${[['tall', 'ستوري', '9:16'], ['post', 'منشور', '4:5'], ['square', 'مربع', '1:1'], ['wide', 'يوتيوب', '16:9']].map(([k, n, r]) => `<button type="button" data-set="fmt" data-v="${k}" aria-pressed="${D.fmt === k}"><i class="${k}"></i><b>${n}</b><small dir="ltr">${r}</small></button>`).join('')}</div>` }[tool]?.() || '';
  const st = p.querySelector('.st-strip'); if (st) { st.scrollLeft = x; const on = st.querySelector('.on'); if (on && !p.dataset.t?.startsWith('scene')) st.scrollLeft += on.getBoundingClientRect().left - st.getBoundingClientRect().left - st.clientWidth / 2 + 36 } p.dataset.t = tool + slot;
  p.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { const k = b.dataset.set, v = b.dataset.v; D[k] = v === 'true' ? true : v === 'false' ? false : v; if (k === 'each') { D.cast = {}; D.scenes = D.scenes.slice(0, 1); slot = 0 } haptic('light'); panel(); refresh() });
  p.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => { slot = +b.dataset.slot; haptic('light'); panel(); if (P?.spec?.scenes[slot]) { jump(P.spec.scenes[slot].t0 + 1) } });
  p.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => pick(b.dataset.scene)); const lib = p.querySelector('[data-library]'); if (lib) lib.onclick = librarySheet;
  p.querySelectorAll('[data-range]').forEach(r => { const k = r.dataset.range; r.oninput = () => { const from = D[k]; D[k] = +r.value; r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); if (!P?.spec) return; if (k === 'shade') P.spec.shade = .2 + .29 * D.shade; else { P.base ??= from; P.live = { z: D.size / P.base } } if (!P.on) show() }; r.onchange = () => { P && (P.base = undefined); refresh() } });
  app.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool))); uiLocalize?.(p);
}
function pick(id) { if (many() && D.each) { D.scenes = [...D.scenes]; D.scenes[slot] = id; const k = P?.spec?.scenes[slot]?.key; if (k) D.cast = { ...D.cast, [k]: id } } else D.scenes = [id]; haptic('light'); if (tool === 'scene') panel(); refresh() }
/** Scenes that follow one another: the chosen one first, then those the verses speak of, none twice. */
function librarySheet() {
  stop(); let k = 'all'; const now = () => many() && D.each ? D.scenes[slot] : D.scenes[0], s = sheet(`<div class="st-sh"><h2>مكتبة المشاهد</h2><small>${T('{0} مشهدًا', N(STUDIO_SCENES.length))}</small></div><div class="st-ideas">${STUDIO_KINDS.map(([id, n]) => `<button type="button" data-kind="${id}" aria-pressed="${id === k}">${n}</button>`).join('')}</div><div class="st-lib"></div>`, 'st-tallsheet');
  const fill = () => { s.querySelector('.st-lib').innerHTML = STUDIO_SCENES.filter(x => k === 'all' || (k === 'film' ? x.film : x.k === k)).map(x => `<button type="button" data-scene="${x.id}" class="${x.id === now() ? 'on' : ''}"><img src="studio/m/${x.id}.webp" alt="" loading="lazy">${x.film ? `<i class="st-film">${ic('film')}</i>` : ''}<b>${x.n}</b></button>`).join(''); uiLocalize?.(s); s.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { s.shut(); pick(b.dataset.scene) }) };
  s.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { k = b.dataset.kind; s.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); haptic('light'); fill() }); fill();
}
function jump(t) { if (!P?.spec) return; const on = P.on; stop(); P.ended = false; P.t = Math.max(0, Math.min(P.spec.dur - .05, t)); show(); if (on) play() }
function editPage() {
  enterSection('studio-edit', 'n-home');
  app.innerHTML = `<div class="st-ed"><div class="st-amb" aria-hidden="true"></div><div class="st-bar screen-heading"><button class="round-action" data-back aria-label="رجوع" onclick="studioHome()">${uiIcon('back')}</button><div class="st-seg"><button type="button" data-k="video" aria-pressed="${D.kind === 'video'}">فيديو</button><button type="button" data-k="image" aria-pressed="${D.kind === 'image'}">صورة</button></div><button type="button" class="st-go" data-save>حفظ</button></div>
   <div class="st-stage wait"><canvas></canvas><span class="st-spin"></span><div class="st-say" hidden></div></div>
   <div class="st-ctl"><button type="button" data-play aria-label="تشغيل">${ic('play')}</button><div class="st-seek" data-seek><p class="st-line"><i></i></p></div><small data-time></small></div>
   <div class="st-dock st-glass"><div class="st-row"><button type="button" class="st-what" data-what data-no-translate translate="no"></button>${D.mix ? `<button type="button" class="st-more" data-more>${ic('luck')}<span>تصميم آخر</span></button>` : ''}</div><div class="st-panel"></div><div class="st-tools">${TOOLS.map(([k, n]) => `<button type="button" data-tool="${k}"><i>${ic(k)}</i>${n}</button>`).join('')}</div></div></div>`;
  const canvas = app.querySelector('canvas'), q = s => app.querySelector(s); try { P = { canvas, painter: E.Painter(canvas), t: 0, on: false }; P.painter.wake = () => { if (P && !P.on && P.spec && !P.spec.still) P.painter.draw(P.shown ?? P.t, P.live, false) } } catch (e) { P = null; say('تعذر عرض المعاينة على هذا الجهاز.'); q('.st-stage').classList.remove('wait') }
  app.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { haptic('light'); if (b.dataset.tool === 'ayah') return verseSheet(); if (b.dataset.tool === 'voice') return readerSheet(); tool = b.dataset.tool; panel() });
  const more = q('[data-more]'); if (more) more.onclick = () => mixMake(D.mix);
  app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { D.kind = b.dataset.k; app.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); haptic('light'); panel(); refresh() });
  q('[data-what]').onclick = verseSheet; q('[data-play]').onclick = () => P?.on ? stop() : play(); q('[data-save]').onclick = exportSheet;
  const seek = q('[data-seek]'); let held = null; const to = e => { const r = seek.getBoundingClientRect(), k = (e.clientX - r.left) / r.width; if (P?.spec) { P.t = P.spec.dur * Math.min(.999, Math.max(0, getComputedStyle(seek).direction === 'rtl' ? 1 - k : k)); show() } };
  seek.onpointerdown = e => { if (!P?.spec) return; held = { on: P.on }; stop(); P.ended = false; safe(() => seek.setPointerCapture(e.pointerId)); to(e) }; seek.onpointermove = e => held && to(e); seek.onpointerup = seek.onpointercancel = () => { const h = held; held = null; if (h?.on) play() };
  if (P) touch(q('.st-stage'), canvas); if (!safe(() => localStorage.getItem(HINT))) hint();
  top(); requestAnimationFrame(top); panel(); uiLocalize?.(app); refresh(true);
}
function hint() { const h = document.createElement('div'); h.className = 'st-hint'; h.innerHTML = `<b>المس الصورة نفسها</b><span>اسحب الآية إلى أعلى أو أسفل</span><span>باعد بإصبعين لتكبيرها</span><span>اسحب جانبًا لتغيير المشهد</span><button type="button" class="st-go">فهمت</button>`; app.querySelector('.st-stage').append(h); h.querySelector('button').onclick = () => { safe(() => localStorage.setItem(HINT, '1')); h.remove() } }
/** The picture under the fingers: up and down moves the verse, two fingers size it, sideways changes the scene, a tap plays. */
function touch(box, canvas) {
  const on = new Map(); let g = null; const px = () => P.spec.H / canvas.getBoundingClientRect().height, far = () => { const [a, b] = [...on.values()]; return Math.hypot(a.x - b.x, a.y - b.y) };
  const start = () => { g = { way: on.size > 1 ? 'zoom' : '', far: on.size > 1 ? far() : 0, x: [...on.values()][0].x, y: [...on.values()][0].y, moved: g?.moved || on.size > 1 } };
  canvas.onpointerdown = e => { if (!P?.spec) return; safe(() => canvas.setPointerCapture(e.pointerId)); on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (on.size < 3) start() };
  canvas.onpointermove = e => { if (!on.has(e.pointerId) || !g || !P?.spec) return; on.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.way === 'zoom') { if (on.size > 1) { P.live = { z: Math.max(.6, Math.min(1.5, D.size * far() / g.far)) / D.size }; if (!P.on) show() } return }
    const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.way && Math.hypot(dx, dy) > 9) { g.way = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; g.moved = true }
    if (g.way === 'y') { P.live = { dy: dy * px() }; canvas.classList.add('hold'); if (!P.on) show() } else if (g.way === 'x') canvas.style.transform = `translateX(${dx * .35}px)` };
  const end = e => { if (!on.delete(e.pointerId) || !g || !P?.spec) return; const w = g.way, x = e.clientX - g.x; canvas.classList.remove('hold'); canvas.style.transform = '';
    if (w === 'zoom') { if (on.size) return; const z = P.live?.z || 1; if (Math.abs(z - 1) > .02) { D.size = +(D.size * z).toFixed(2); haptic('light'); if (tool === 'words') panel(); refresh() } else { P.live = null; show() } }
    else if (w === 'y') { D.pos = +Math.max(.08, Math.min(.86, P.spec.cy + (P.live?.dy || 0) / P.spec.H - (D.ref ? .012 : 0))).toFixed(3); haptic('light'); refresh() }
    else if (w === 'x' && Math.abs(x) > 46) { const l = suited().filter((s, i) => i < 24 || s.id === (many() && D.each ? D.scenes[slot] : D.scenes[0])), i = l.findIndex(s => s.id === (many() && D.each ? D.scenes[slot] : D.scenes[0])); pick(l[(i + (x > 0 ? 1 : -1) + l.length) % l.length].id) }
    else if (!g.moved && e.type === 'pointerup') P.on ? stop() : play(); if (!on.size) g = null };
  canvas.onpointerup = canvas.onpointercancel = end;
}

/* ---------- sheets ---------- */
let X = null;   // the film being made: {id, s}
function sheet(html, cls = '', onclose) {
  document.querySelector('.st-sheet')?.remove(); const s = document.createElement('div'); s.className = 'st-sheet ' + cls; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.innerHTML = `<div>${html}</div>`;
  s.shut = () => { s.remove(); onclose?.() }; s.onclick = e => { if (e.target === s && !X) s.shut() }; document.body.append(s); uiLocalize?.(s); return s;
}
/* the verses: touched in the text itself, first and last */
function verseSheet() {
  stop(); const from = [D.c, D.a, D.b], s = sheet(`<div class="st-sh"><h2>الآية</h2><button type="button" class="st-glass" data-surah data-no-translate translate="no"></button></div><div class="st-ideas">${IDEAS.map(([c, a, b], i) => `<button type="button" data-idea="${i}" data-no-translate translate="no">${surah(c).name_arabic} ${span(a, b)}</button>`).join('')}</div>
    <div class="st-list" hidden><label class="st-find">${ic('find')}<input type="search" autocomplete="off" placeholder="ابحث باسم السورة أو رقمها"></label><div data-list></div></div>
    <div class="st-text" lang="ar" dir="rtl" translate="no" data-no-translate></div>
    <div class="st-len"><div><b data-len></b><small data-end></small></div><p class="st-line"><i></i></p></div><button type="button" class="st-go" data-ok><span>اعتمد الآية</span></button>`, 'st-tallsheet', () => { if (from.join() !== [D.c, D.a, D.b].join()) { slot = 0; if (!(many() && D.each)) D.scenes = [suited()[0].id]; panel(); refresh(true) } });
  const q = x => s.querySelector(x), text = q('.st-text'), list = q('.st-list'); let open = false;   // open: a first verse is chosen and the last one may follow
  const last = () => { let b = D.a; const n = surah(D.c).verses.length; while (b < n && sum(D.a, b + 1) <= ROOM) b++; return b };
  const bare = t => t.replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
  function fillText(scroll) { q('[data-surah]').innerHTML = `<b>${esc(name(D.c))}</b>${ic('down')}`; text.innerHTML = surah(D.c).verses.map((v, i) => `<span role="button" tabindex="0" data-v="${i + 1}">${esc(v.text_uthmani)} <em>﴿${F(i + 1)}﴾</em></span>`).join(' '); draw(); if (scroll !== false) requestAnimationFrame(() => { const e = text.querySelector('.on'); if (e) text.scrollTop = e.offsetTop - text.offsetTop - 14 }) }
  function draw() {
    const film = D.kind === 'video'; if (film && ready()) D.b = Math.min(D.b, last()); text.querySelectorAll('[data-v]').forEach(e => { const v = +e.dataset.v; e.classList.toggle('on', v >= D.a && v <= D.b) });
    const t = ready() ? sum(D.a, D.b) + E.LEAD + E.TAIL : 0, long = film && t > E.MAX; q('[data-len]').textContent = !film ? span(D.a, D.b) : t ? T('{0} ثانية', sec(t)) : '…'; q('.st-len i').style.width = film ? Math.min(100, t / E.MAX * 100) + '%' : 0; q('.st-len').classList.toggle('long', long); q('.st-line').hidden = !film;
    q('[data-end]').textContent = long ? uiTranslate('أطول من دقيقتين ونصف، تُحفظ صورة أو اختر قارئًا آخر') : open ? uiTranslate('المس آخر آية، أو اعتمدها وحدها') : film ? T('تنتهي مع نهاية الآية {0}', N(D.b)) : '';
  }
  const verse = v => { haptic('light'); if (open && v > D.a) { D.b = v; const most = D.kind === 'video' && ready() ? last() : v; if (v > most) { D.b = most; showSmallNotice(T('الحد دقيقتان ونصف: حتى الآية {0}', N(most))) } open = false } else { D.a = D.b = v; open = true } draw() };
  text.onclick = e => { const v = e.target.closest('[data-v]'); if (v) verse(+v.dataset.v) }; text.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click() } };
  const showList = on => { list.hidden = !on; for (const x of ['.st-text', '.st-len', '.st-ideas', '[data-ok]']) q(x).hidden = on; if (on) { q('input').value = ''; names('') } };
  const names = t => { const k = bare(t); q('[data-list]').innerHTML = chapters.filter(c => !k || bare(c.name_arabic).includes(k) || String(c.id) === k).map(c => `<button type="button" data-c="${c.id}" class="${c.id === D.c ? 'on' : ''}"><i>${F(c.id)}</i><b data-no-translate translate="no">${c.name_arabic}</b><small>${T('{0} آية', N(c.verses.length))}</small></button>`).join('') || `<p>${uiTranslate('لا توجد نتيجة')}</p>`; if (!k) requestAnimationFrame(() => { const e = q('[data-list] .on'); if (e) q('[data-list]').scrollTop = e.offsetTop - q('[data-list]').offsetTop - 60 }) };
  q('[data-surah]').onclick = () => showList(list.hidden); q('input').oninput = e => names(e.target.value);
  q('[data-list]').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; D.c = +b.dataset.c; D.a = D.b = 1; open = true; showList(false); fillText(false); text.scrollTop = 0 };
  s.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { [D.c, D.a, D.b] = IDEAS[+b.dataset.idea]; open = false; haptic('light'); showList(false); fillText() });
  q('[data-ok]').onclick = s.shut; fillText(); if (!ready()) loadTimes(book()).then(() => s.isConnected && draw()).catch(() => {});
}
/* the reciters: touched to hear and to choose */
let sample = null; const hush = () => { sample?.pause(); sample = null };
function readerSheet() {
  stop(); const from = D.r, s = sheet(`<div class="st-sh"><h2>القارئ</h2><small>المس الصورة لتسمع الآية بصوته</small></div><div class="st-readers">${READERS.map(r => `<button type="button" data-r="${r.id}" aria-pressed="${String(r.id) === String(D.r)}"><span class="st-face">${face(r)}<u>${ic('play')}</u></span><b>${r.n}</b>${r.s ? `<small>${r.s}</small>` : ''}${r.w ? '<em>كلمة بكلمة</em>' : ''}</button>`).join('')}<p class="st-credit">توقيت الكلمات لبعض القراء من مشروع <span dir="ltr">quran-align (Colin Fair, CC BY 4.0)</span></p></div><button type="button" class="st-go" data-ok><span>اعتمد القارئ</span></button>`, 'st-tallsheet', () => { hush(); if (from !== D.r) { panel(); refresh(true) } });
  s.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = reader(b.dataset.r), same = String(D.r) === String(r.id) && sample; hush(); s.querySelectorAll('.now').forEach(x => x.classList.remove('now')); D.r = r.id; s.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); haptic('light'); if (same) return;
    safe(() => playback.status === 'playing' && pauseAudio()); const a = sample = new Audio(soundOf(r, D.c, D.a)); b.classList.add('now'); a.onended = a.onerror = () => { b.classList.remove('now'); if (sample === a) sample = null }; a.play().catch(() => b.classList.remove('now')) });
  s.querySelector('[data-ok]').onclick = s.shut; requestAnimationFrame(() => { const l = s.querySelector('.st-readers'), e = l.querySelector('[aria-pressed=true]'); if (e) l.scrollTop = e.offsetTop - l.offsetTop - 90 });
}

/* ---------- «فاجئني»: a design made for its owner ---------- */
const ASK = 'mushafi.studio.ask.v1', SPANS = [[15, '١٥ ث'], [30, '٣٠ ث'], [60, 'دقيقة واحدة'], [90, 'دقيقة ونصف'], [120, 'دقيقتان'], [150, 'دقيقتان ونصف']];
const long = s => s < 60 ? T('{0} ثانية', N(s)) : N(Math.floor(s / 60)) + ':' + N(String(s % 60).padStart(2, '0'));
function mixSheet() {
  hush(); haptic('light'); const a = { seconds: 30, mood: 'all', kind: 'video', r: 'any', fmt: 'tall', ...(safe(() => JSON.parse(localStorage.getItem(ASK))) || {}) };
  const s = sheet(`<h2>كم تريد مدته؟</h2><div class="st-dial" data-dial><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="t" cx="100" cy="100" r="84"/><circle class="v" cx="100" cy="100" r="84" pathLength="100"/></svg><div><b data-n></b><small data-u></small></div><u></u></div>
    <div class="st-ideas st-spans">${SPANS.map(([v, n]) => `<button type="button" data-s="${v}">${n}</button>`).join('')}</div>
    <h3>المعنى</h3><div class="st-ideas">${StudioMix.MOODS.map(([k, n]) => `<button type="button" data-a="mood" data-v="${k}">${n}</button>`).join('')}</div>
    <h3>القارئ</h3><div class="st-ideas"><button type="button" data-a="r" data-v="any">نوّع لي</button>${READERS.filter(r => r.w && r.i && !r.s).map(r => `<button type="button" data-a="r" data-v="${r.id}" class="st-face1"><img src="images/${r.i}.png" alt="">${r.n}</button>`).join('')}</div>
    <h3>المقاس</h3><div class="st-ideas">${[['tall', 'ستوري'], ['post', 'منشور'], ['square', 'مربع'], ['wide', 'يوتيوب']].map(([k, n]) => `<button type="button" data-a="fmt" data-v="${k}">${n}</button>`).join('')}</div>
    <button type="button" class="st-go" data-do>${ic('luck')}<span>جهّز لي التصميم</span></button>`, 'st-ask');
  const q = x => s.querySelector(x), dial = q('[data-dial]'), set = v => { v = Math.max(15, Math.min(E.MAX, Math.round(v / 5) * 5)); if (v !== a.seconds) haptic('light'); a.seconds = v; paint() };
  const paint = () => { const k = (a.seconds - 15) / (E.MAX - 15); q('.v').style.strokeDashoffset = 100 - k * 100; q('u').style.transform = `rotate(${k * 360}deg)`; q('[data-n]').textContent = a.seconds < 60 ? N(a.seconds) : long(a.seconds); q('[data-u]').textContent = uiTranslate(a.seconds < 60 ? 'ثانية' : 'دقيقة'); s.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.s === a.seconds))); s.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-pressed', String(String(a[b.dataset.a]) === b.dataset.v))) };
  let last = null; const at = e => { const r = dial.getBoundingClientRect(), g = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / Math.PI / 2 + 1) % 1; if (last !== null && Math.abs(g - last) > .5) return set(last > .5 ? E.MAX : 15); last = g; set(15 + g * (E.MAX - 15)) };
  dial.onpointerdown = e => { safe(() => dial.setPointerCapture(e.pointerId)); last = null; at(e) }; dial.onpointermove = e => last !== null && at(e); dial.onpointerup = dial.onpointercancel = () => { last = null };
  s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => set(+b.dataset.s)); s.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { a[b.dataset.a] = b.dataset.v; haptic('light'); paint() });
  q('[data-do]').onclick = () => { safe(() => localStorage.setItem(ASK, JSON.stringify(a))); mixMake(a) }; paint();
}
let making = 0, met = null;   // met: what a new design used, noted once its film is laid out and its scenes are known
/** Chooses, gets everything ready, and only then shows it: what is said on the way is what is being done. */
async function mixMake(a) {
  const my = ++making; stop(); hush(); const t0 = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), slow = calm() ? .4 : 1, off = () => my !== making || !s.isConnected;
  const s = sheet(`<div class="st-orbit" aria-hidden="true"><i></i><i></i>${Array.from({ length: 7 }, (_, i) => `<span style="--i:${i}"><img alt=""></span>`).join('')}<em>${ic('luck')}</em></div><p class="st-verse" lang="ar" dir="rtl" translate="no" data-no-translate></p><h2 data-say></h2><p class="st-line"><i></i></p><button type="button" class="st-alt" data-shut>إلغاء</button>`, 'st-mix', () => { making++ });
  const q = x => s.querySelector(x), tellMix = (m, p) => { const h = q('[data-say]'); if (off()) return; h.textContent = uiTranslate(m); h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; q('.st-line i').style.width = p + '%' }, fly = ids => s.querySelectorAll('.st-orbit img').forEach((im, i) => { im.src = `studio/m/${ids[i % ids.length]}.webp` });
  q('[data-shut]').onclick = s.shut; fly(STUDIO_SCENES.map(x => x.id).sort(() => Math.random() - .5)); tellMix('نختار لك الآيات', 8);
  try {
    const lost = []; let d = null;
    for (let i = 0; i < 4 && !d; i++) {   // a choice whose recording cannot be reached gives way to another
      const keepD = D, r = a.r === 'any' ? StudioMix.reader(READERS.filter(x => (x.w || a.seconds > 25) && !lost.includes(x))) : reader(a.r); try {
        D = { ...fresh(), fmt: a.fmt, r: r.id, q: keepD.q }; await loadTimes(book()); const m = StudioMix.passage({ seconds: a.seconds, mood: a.mood, len: (c, f, to) => { D.c = c; return sum(f, to) + E.LEAD + E.TAIL } });
        [D.c, D.a, D.b] = [m.c, m.a, m.b]; const v = await verses(), k = StudioMix.look(), [style, color, size] = StudioMix.LOOKS[k];
        d = { ...D, each: true, cast: {}, style, color, size, pos: 'auto', mix: a }; const list = E.plan(d, v); d.cast = Object.fromEntries(list.map(x => [x.key, x.id])); d.scenes = list.map(x => x.id); d.done = { key: m.key, scenes: d.scenes, r: r.id, look: k };
      } catch (e) { lost.push(r); if (e.message === 'net' || i === 3) throw e } finally { D = keepD }
      if (off()) return;
    }
    const line = E.words(ayah(d.c, d.a).text_uthmani), few = line.slice(0, 9).join(' ') + (line.length > 9 ? ' …' : ''); q('.st-verse').innerHTML = E.words(few).map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ');
    await wait(1300 * slow); if (off()) return; tellMix('نختار لكل آية مشهدها', 36); fly(d.scenes);
    await Promise.all([wait(1500 * slow), ...d.scenes.slice(0, 3).map(id => { const x = scene(id), i = new Image(); i.src = 'studio/' + x.id + '.jpg'; return Promise.race([Promise.all([i.decode().catch(() => {}), x.film ? E.Painter.whole('studio/v/' + x.id + (d.fmt === 'wide' ? '-w' : '') + '.mp4').catch(() => {}) : 0]), wait(6000)]) })]); if (off()) return;
    tellMix('نضع الآية في أهدأ مكان من الصورة', 68); q('.st-orbit').classList.add('close'); await wait(1200 * slow); if (off()) return; tellMix('نضبط الكلمات على صوت القارئ', 92); await wait(Math.max(700 * slow, 4600 * slow - (Date.now() - t0))); if (off()) return;
    met = d.done; delete d.done; D = d; tool = 'scene'; slot = 0; keep(); s.classList.add('out'); haptic('success'); making++; window.studioEdit(); document.body.append(s); setTimeout(() => s.remove(), 650);
  } catch (e) { console.warn('studio mix', e.message); if (off()) return; making++; const f = sheet(`<h2>${e.message === 'audio' || e.message === 'slow' ? 'تعذر تحميل التلاوة، تأكد من الاتصال بالإنترنت.' : 'تعذر تجهيز التصميم'}</h2><button type="button" class="st-go" data-again><span>إعادة المحاولة</span></button><button type="button" class="st-alt" data-shut>إلغاء</button>`); f.querySelector('[data-again]').onclick = () => mixMake(a); f.querySelector('[data-shut]').onclick = f.shut }
}

/* ---------- saving ---------- */
// what the phone's own film maker can do; an iPhone answers nothing and can do them all
const can = (w, h) => { const f = R()?.studioCan; return typeof f !== 'function' || safe(() => R().studioCan(w, h)) !== false };
const QUALITY = [[2, '4K', 'أعلى وضوح'], [1, 'Full HD', 'الأنسب للمشاركة'], [2 / 3, 'HD', 'حجم أصغر']];
const megs = q => { const [w, h] = E.FORMATS[D.fmt], s = P?.spec?.dur || 0; return Math.max(1, Math.round((Math.min(4e7, w * q * h * q * 6) * (s > 62 ? .65 : 1) + 192e3) * s / 8e6)) };
function exportSheet() {
  if (!P?.spec) return; stop(); const film = D.kind === 'video', [w, h] = E.FORMATS[D.fmt], list = QUALITY.filter(([q]) => q > 1 ? !film || can(w * q, h * q) : film || q === 1); if (!list.some(x => x[0] === D.q)) D.q = 1;
  const s = sheet(`<h2>${film ? 'جودة الفيديو' : 'جودة الصورة'}</h2><div class="st-qs">${list.map(([q, n, t]) => `<button type="button" data-q="${q}" aria-pressed="${q === D.q}"><b dir="ltr">${n}</b><span>${t}</span><small dir="ltr">${Math.round(w * q)} × ${Math.round(h * q)}</small>${film ? `<small>${T('نحو {0} م.ب', N(megs(q)))}</small>` : ''}</button>`).join('')}</div>${film && !list.some(x => x[0] === 2) ? '<p>جهازك لا يدعم حفظ فيديو 4K بهذا المقاس.</p>' : ''}<button type="button" class="st-go" data-start>${ic('save')}<span>${autoGallery() ? 'حفظ في صور جوالي' : 'حفظ في أعمالي'}</span></button><button type="button" class="st-alt" data-shut>إلغاء</button>`);
  s.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { D.q = +b.dataset.q; keep(); haptic('light'); s.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', String(x === b))) });
  s.querySelector('[data-shut]').onclick = s.shut; s.querySelector('[data-start]').onclick = () => make();
}
async function thumb(v) { const c = document.createElement('canvas'), p = E.Painter(c); try { const s = await E.build({ ...D, kind: 'image' }, v, { scale: 1 / 3 }); await p.set(s); p.draw(0); return c.toDataURL('image/jpeg', .78) } finally { p.free() } }
async function make() {
  if (X) return; if (D.kind === 'video' && !canFilm()) { sheet('<h2>حفظ الفيديو يعمل داخل التطبيق</h2>'); return }
  const id = 'st' + Date.now().toString(36), film = D.kind === 'video', s = sheet(`<div class="st-ring" style="--p:0"><img alt="" hidden><b data-p>${N(0)}٪</b></div><h2>${film ? 'جارٍ تجهيز الفيديو' : 'جارٍ تجهيز الصورة'}</h2><p>يُجهَّز داخل جوالك، أبقِ التطبيق مفتوحًا.</p><button type="button" class="st-alt" data-stop>إلغاء</button>`, 'st-making');
  X = { id, s, d: { ...D, scenes: [...D.scenes] } }; s.querySelector('[data-stop]').onclick = () => { safe(() => R().studioCancel()); X = null; s.shut() };
  try {
    const v = await verses(), one = v.length > 1 && film ? [v[0]] : v; X.thumb = await thumb(one); if (X?.id !== id) return; const im = s.querySelector('img'); im.src = X.thumb; im.hidden = false;
    const spec = await E.build(D, v, { scale: D.q || 1 }); if (X?.id !== id) return; X.dur = spec.dur;
    if (!film) { const c = document.createElement('canvas'), p = E.Painter(c); await p.set(spec); p.draw(0); const b = c.toDataURL('image/jpeg', .94); p.free(); X.img = b; if (R()?.studioImage) R().studioImage(id, b.split(',')[1]); else done({ id, state: 'done' }) }
    else R().studioExport(JSON.stringify({ ...E.portable(spec), id }));
  } catch (e) { console.warn('studio', e.message); if (X?.id === id) fail(e.message === 'audio' || e.message === 'slow' ? 'net' : '') }
}
function fail(code) { if (!X) return; const big = X.d.q > 1 && code !== 'net' && code !== 'space'; X = null; const s = sheet(`<h2>${code === 'space' ? 'لا توجد مساحة كافية في الجهاز' : code === 'net' ? 'تعذر التحميل، تأكد من الاتصال بالإنترنت.' : 'تعذر حفظ العمل'}</h2>${big ? '<p>قد لا يحتمل جهازك هذه الجودة. جرّب Full HD.</p>' : ''}<button type="button" class="st-go" data-again><span>إعادة المحاولة</span></button><button type="button" class="st-alt" data-shut>إلغاء</button>`); s.querySelector('[data-again]').onclick = () => { if (big) D.q = 1; s.shut(); exportSheet() }; s.querySelector('[data-shut]').onclick = s.shut }
// before Android 10 saving to Photos needs the share list, so it is not done by itself there
const autoGallery = () => typeof R()?.studioGallery === 'function' && !(+(navigator.userAgent.match(/Android (\d+)/) || [])[1] < 10);
function done(m) {
  const w = { id: m.id, d: X.d, thumb: X.thumb, dur: X.dur, at: Date.now() }, list = works(); X.s.remove(); X = null; haptic('success');
  const all = [w, ...list], full = saveWorks(all); if (!full) { const left = new Set(works().map(x => x.id)); all.forEach(x => { if (!left.has(x.id)) safe(() => R()?.studioDelete?.(x.id)) }) }
  studioHome(); workSheet(w, true); if (autoGallery()) toGallery(w.id);
}
/* Saving to the phone's Photos, told in the open sheet itself: on its way, saved, or not. */
let G = {};
function toGallery(id) { G[id] = 'going'; status(id); safe(() => R().studioGallery(id)); setTimeout(() => { if (G[id] === 'going') { G[id] = 'no'; status(id) } }, 300000) }
function status(id) {
  const e = document.querySelector(`.st-sheet [data-state="${id}"]`); if (!e) return; const saved = works().find(x => x.id === id)?.gal, g = G[id] || (saved ? 'ok' : '');
  e.className = 'st-state ' + g; e.innerHTML = g === 'going' ? `<span class="st-spin"></span><b>${uiTranslate('يُحفظ في صور جوالك…')}</b>` : g === 'ok' ? `${ic('ok')}<b>${uiTranslate('محفوظ في صور جوالك')}</b><button type="button">${uiTranslate('نسخة أخرى')}</button>` : g === 'no' ? `<b>${uiTranslate('لم يُحفظ في صور جوالك')}</b><button type="button">${uiTranslate('إعادة المحاولة')}</button>` : `${ic('save')}<b>${uiTranslate('حفظ في صور جوالك')}</b><button type="button">${uiTranslate('حفظ')}</button>`;
  const b = e.querySelector('button'); if (b) b.onclick = () => toGallery(id);
}
window.onStudio = m => { if (typeof m === 'string') m = safe(() => JSON.parse(m)); if (!m) return;
  if (m.state === 'gallery') { if (!G[m.id]) return void (m.ok || showSmallNotice(uiTranslate('تعذر الحفظ في الجوال'))); G[m.id] = m.ok ? 'ok' : 'no'; if (m.ok) { saveWorks(works().map(x => x.id === m.id ? { ...x, gal: 1 } : x)); haptic('success') } if (document.querySelector(`.st-sheet [data-state="${m.id}"]`)) status(m.id); else showSmallNotice(uiTranslate(m.ok ? 'حُفظ في صور جوالك' : 'تعذر الحفظ في الجوال')); return }
  if (!X || m.id !== X.id) return; if (m.state === 'progress') { const n = Math.round(m.p * 100); X.s.querySelector('.st-ring')?.style.setProperty('--p', n); const l = X.s.querySelector('[data-p]'); if (l) l.textContent = N(n) + '٪' } else if (m.state === 'done') done(m); else fail(m.code) };
function workSheet(w, isNew) {
  if (!w) return; const q = QUALITY.find(x => x[0] === w.d.q)?.[1] || 'Full HD';
  const s = sheet(`<div class="st-work"><img src="${w.thumb}" alt=""><div>${isNew ? '<strong>عملك جاهز</strong>' : ''}<b data-no-translate translate="no">${esc(name(w.d.c))} ${span(w.d.a, w.d.b)}</b><small>${esc(reader(w.d.r).n)}</small><small><span>${w.d.kind === 'image' ? 'صورة' : 'فيديو'}</span> · <span dir="ltr">${q}</span></small></div></div><div class="st-state" data-state="${w.id}"></div><button type="button" class="st-go" data-share>${ic('share')}<span>مشاركة</span></button><div class="st-two"><button type="button" class="st-alt" data-edit>${ic('edit')}<span>تعديل</span></button><button type="button" class="st-alt st-del" data-del>${ic('bin')}<span>حذف</span></button></div>`);
  if (typeof R()?.studioGallery === 'function') status(w.id); else s.querySelector('.st-state').remove();
  s.querySelector('[data-share]').onclick = () => safe(() => R().studioShare(w.id));
  s.querySelector('[data-edit]').onclick = () => { D = { ...fresh(), ...w.d }; tool = 'scene'; slot = 0; keep(); s.shut(); studioEdit() };
  const del = s.querySelector('[data-del]'); del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.lastChild.textContent = uiTranslate('تأكيد الحذف'); return } safe(() => R()?.studioDelete?.(w.id)); saveWorks(works().filter(x => x.id !== w.id)); s.shut(); studioHome() };
}
const back0 = window.handleNativeBack; window.handleNativeBack = function () { const s = document.querySelector('.st-sheet'); if (s) { if (!X) s.shut(); return true } return back0.apply(this, arguments) };

/* ---------- the way back: design → studio → the page the studio was opened from, whatever was opened, saved or edited between ---------- */
let from = null; const page = { studioHome: home, studioEdit: editPage };
window.studioHome = home; window.studioEdit = editPage; for (const n in page) { navWrap(n); page[n] = window[n] }
window.studioHome = () => { const r = page.studioHome(); systemBackParents.set('studio', () => from === 'more' ? moreHome() : window.home()); return r };
window.studioEdit = () => { const r = page.studioEdit(); systemBackParents.set('studio-edit', () => window.studioHome()); return r };
window.studio = { open: () => { from = view === 'more' ? 'more' : 'home'; studioHome() }, get design() { return D }, set design(d) { D = { ...fresh(), ...d }; slot = 0 }, state: () => P, works, verses, make, readers: READERS };
})();
