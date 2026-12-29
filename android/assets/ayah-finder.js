// اكتشف الآية (Ayah Finder): listen to a few seconds of recitation and find the verse.
// The phone writes what it heard (native speech model); this file finds that text in the Mushaf.
(function () {
  // asked once: every call crosses to the phone and blocks the page while it waits
  let nat = null;
  const native = () => nat !== null ? nat : (nat = !!(window.AndroidReader && AndroidReader.ayahFinderAvailable && AndroidReader.ayahFinderAvailable()));

  // ---- matcher (same as tools/ayah-finder-eval/matcher.py) ----
  const DIAC = /[ؐ-ًؚ-ٟۖ-ۭ࣓-ࣿـ]/g;
  function normWord(w) {
    return w.replace(/ٰ/g, 'ا').replace(DIAC, '').replace(/[ٱآأإ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/[^ء-ي]/g, '');
  }
  const normText = t => String(t || '').split(/\s+/).map(normWord).filter(Boolean);
  let Q = null;
  function quran() {
    if (Q) return Q;
    const words = [], where = [], index = new Map();
    chapters.forEach(ch => ch.verses.forEach(v => normText(v.text_uthmani).forEach(w => {
      const i = words.length; words.push(w); where.push(v.verse_key);
      let a = index.get(w); if (!a) index.set(w, a = []); a.push(i);
    })));
    return Q = { words, where, index };
  }
  function ratio(a, b) { // like difflib's ratio: 2*matches/(len a + len b), via longest common subsequence
    const n = a.length, m = b.length; if (!n && !m) return 1;
    let prev = new Uint16Array(m + 1), cur = new Uint16Array(m + 1);
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      [prev, cur] = [cur, prev];
    }
    return 2 * prev[m] / (n + m);
  }
  function find(heard, top = 3) {
    const { words, where, index } = quran(), q = normText(heard);
    if (q.length < 2) return [];
    const votes = new Map();
    q.forEach((w, i) => {
      const hits = index.get(w); if (!hits || hits.length > 3000) return;
      const weight = 1 / (1 + Math.sqrt(hits.length));
      for (const p of hits) votes.set(p - i, (votes.get(p - i) || 0) + weight);
    });
    const cands = [...votes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(e => e[0]);
    const qs = q.join(' '), scored = [];
    for (const start of cands) {
      let best = null;
      for (let s = start - 2; s <= start + 2; s++) for (const n of [q.length - 1, q.length, q.length + 1]) {
        if (s < 0 || n < 1 || s + n > words.length) continue;
        const r = ratio(qs, words.slice(s, s + n).join(' '));
        if (!best || r > best[0]) best = [r, s, n];
      }
      if (best) scored.push({ score: best[0], keys: [...new Set(where.slice(best[1], best[1] + best[2]))] });
    }
    scored.sort((a, b) => b.score - a.score);
    const out = [], seen = new Set();
    for (const s of scored) { const k = s.keys.join(','); if (seen.has(k)) continue; seen.add(k); out.push(s); if (out.length === top) break; }
    return out;
  }
  window.ayahFinderMatch = find;

  // ---- screens ----
  const I = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5zM12 6v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    tafsir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5"/></svg>',
    follow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/><path d="M12 8v4l3 2"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    again: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>'
  };
  const verseText = k => { const [c, v] = k.split(':').map(Number); return chapters[c - 1].verses[v - 1].text_uthmani };
  const suraName = k => chapters[+k.split(':')[0] - 1].name_arabic;
  const ayahNo = k => +k.split(':')[1];
  const juzOf = k => { const [c, v] = k.split(':').map(Number), id = chapters[c - 1].verses[v - 1].id; return (typeof juzIndex !== 'undefined' && juzIndex.find(j => id >= j.first_verse_id && id <= j.last_verse_id)?.juz_number) || '' };
  const light = () => !document.body.classList.contains('dark');
  // verse fragments that rise and fade behind the orb while listening
  const FLOAT_KEYS = ['2:255', '1:2', '112:1', '36:58', '55:13', '94:5', '2:286', '3:8', '67:1', '20:114', '17:24', '13:28', '39:53', '2:152', '65:3', '93:5', '2:201', '59:22'];
  function floaters(n) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const k = FLOAT_KEYS[i % FLOAT_KEYS.length], t = verseText(k).split(' ').slice(0, 4).join(' ');
      const x = 6 + ((i * 37) % 68), y = 14 + ((i * 113) % 66), sz = 14 + (i % 4) * 4, o = (.16 + ((i * 7) % 5) / 15).toFixed(2), d = (7 + (i % 5) * 1.6).toFixed(1), dl = (-(i * 1.3) % 9).toFixed(1);
      out += `<span class="af-fv" style="right:${x}%;top:${y}%;font-size:${sz}px;--o:${o};--d:${d}s;--dl:${dl}s">${t}</span>`;
    }
    return `<div class="af-flo" lang="ar" dir="rtl" translate="no" aria-hidden="true">${out}</div>`;
  }
  const steps = n => `<div class="af-steps">${['نسمع', 'نفهم', 'نجد الآية'].map((t, i) => `<span class="${i < n ? 'done' : i === n ? 'on' : ''}">${i + 1} ${t}</span>`).join('')}</div>`;
  function setStep(n) { const b = el?.querySelector('.af-steps'); if (b) b.outerHTML = steps(n) }
  let el = null, state = 'idle', last = null, returnTo = null;

  function frame(inner) {
    close(true);
    el = document.createElement('div');
    el.className = 'af' + (light() ? ' light' : '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'اكتشف الآية');
    el.innerHTML = `<div class="af-top"><button class="af-x" aria-label="إغلاق">${I.x}</button><div class="af-title">اكتشف الآية<small>Ayah Finder</small></div><span class="af-gap"></span></div>${inner}`;
    el.querySelector('.af-x').onclick = () => close();
    document.body.appendChild(el);
    document.body.classList.add('af-open');
    return el;
  }
  function close(silent) {
    if (state === 'listening' || state === 'thinking' || state === 'preparing' || state === 'downloading') { try { AndroidReader.ayahFinderCancel() } catch (e) { } }
    state = 'idle';
    document.querySelector('.af-sheet')?.remove();
    el?.remove(); el = null;
    document.body.classList.remove('af-open');
  }
  // Leave for the Mushaf or the player; coming back home shows this result again.
  function leave(go) { returnTo = { ...last, at: Date.now(), from: view, dest: null }; close(); go() }
  // When the reader/player is left (back, or any way out), go home and show the result again.
  setInterval(() => {
    if (!returnTo) return;
    if (Date.now() - returnTo.at > 60 * 60 * 1000) { returnTo = null; return }
    const reading = document.body.classList.contains('reading') || document.body.classList.contains('listening-screen');
    if (!returnTo.dest) { if (reading || view !== returnTo.from) returnTo.dest = view + (reading ? '+r' : ''); return }
    if (!reading && view !== returnTo.dest.replace('+r', '')) {
      const t = returnTo; returnTo = null;
      if (view !== 'home') home();
      setTimeout(() => result(t.heard, t.found), 80);
    }
  }, 350);
  const origBack = window.handleNativeBack;
  window.handleNativeBack = function () {
    if (el && !document.querySelector('.feature-sheet')) {
      const pick = document.querySelector('.af-sheet');
      if (pick) { pick.dataset.back ? pickBack(pick) : pick.remove(); } else close();
      return true;
    }
    return origBack ? origBack.apply(this, arguments) : false;
  };

  function listen() {
    returnTo = null; waits = 0;
    const rings = [1.18, 1.42, 1.7, 2.0].map((s, i) => `<i class="af-ring" style="--s:${s};--o:${[.5, .3, .16, .07][i]}"></i>`).join('');
    frame(`${floaters(12)}<button class="af-orb" aria-label="أوقف الاستماع">${rings}<i class="af-arc"></i><span class="af-gorb"><i class="af-e-aura"></i><span class="af-e-glass"></span><i class="af-e-sh"></i><span class="af-g-eq">${Array.from({ length: 7 }, (_, i) => `<i style="animation-delay:${(i * .11).toFixed(2)}s"></i>`).join('')}</span></span>${[[-6, 20, 0, 12], [150, 4, .8, 9], [158, 128, 1.6, 8], [4, 140, 1.1, 7]].map(([x, y, d, z]) => `<i class="af-e-sp" style="left:${x}px;top:${y}px;width:${z}px;height:${z}px;animation-delay:${d}s"></i>`).join('')}</button>
      <div class="af-wave">${Array.from({ length: 26 }, () => '<i></i>').join('')}</div>
      <div class="af-hint">نسمعك… قرّب الجوال من الصوت</div><div class="af-sub">يكفي 5 إلى 10 ثوانٍ من أي قارئ أو صوتك</div>${steps(0)}
      <div class="af-privacy">${I.lock}الصوت يُعالج في جوالك ولا يُحفظ</div>`);
    el.classList.add('is-listening');
    el.querySelector('.af-orb').onclick = () => { if (state === 'listening') try { AndroidReader.ayahFinderStop() } catch (e) { } };
    state = 'listening';
    try { AndroidReader.ayahFinderStart() } catch (e) { fail('mic') }
  }
  // The phone is still ending the previous try (closed a moment ago): say so, and start as soon as it is free.
  let waits = 0;
  function waitForPhone() {
    const again = state === 'downloading' ? 'ayahFinderDownload' : 'ayahFinderStart', screen = el;
    if (++waits > 12) { waits = 0; return fail('busy') }
    if (again === 'ayahFinderStart') setText('لحظة، ننهي المحاولة السابقة…', 'نبدأ الاستماع تلقائيًا بعدها');
    setTimeout(() => { if (el === screen && el) try { AndroidReader[again]() } catch (e) { fail('mic') } }, 700);
  }
  function setText(hint, sub) { if (!el) return; const h = el.querySelector('.af-hint'), s = el.querySelector('.af-sub'); if (h) h.textContent = hint; if (s) s.textContent = sub || '' }
  function level(v) {
    if (!el) return;
    const bars = el.querySelectorAll('.af-wave i'), t = Date.now() / 140;
    bars.forEach((b, i) => { const h = 8 + Math.min(1, v * 3.2) * 46 * (0.45 + 0.55 * Math.abs(Math.sin(t + i * .9))); b.style.height = h.toFixed(0) + 'px' });
    el.style.setProperty('--lvl', Math.min(1, v * 3).toFixed(2));
    el.querySelectorAll('.af-g-eq i').forEach((b, i) => { const h = .25 + Math.min(1, v * 3.4) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i * 1.1))); b.style.transform = `scaleY(${h.toFixed(2)})` });
  }

  function result(heard, found) {
    const best = found[0], key = best.keys[0], all = best.keys;
    const range = all.length > 1 ? `الآيات ${ayahNo(all[0])}–${ayahNo(all[all.length - 1])}` : `آية ${ayahNo(key)}`;
    const heardWords = new Set(normText(heard));
    let wi = 0;
    const joinMarks = ws => ws.reduce((o, w) => { if (o.length && /^[\u06D6-\u06ED\u08D3-\u08FF]+$/.test(w)) o[o.length - 1] += ' ' + w; else o.push(w); return o }, []);
    const text = all.map(k => joinMarks(verseText(k).split(' ')).map(w => { const d = (wi++ * .06).toFixed(2); return heardWords.has(normWord(w)) ? `<mark class="af-w" style="--d:${d}s">${w}</mark>` : `<span class="af-w" style="--d:${d}s">${w}</span>` }).join(' ')).join(' ۝ ');
    const wordsEnd = wi * .06;
    const pc = x => Math.round(Math.max(0, Math.min(1, x)) * 100);
    const near = found.slice(1).filter(f => f.score > 0.6).map(f => `<button class="af-row" data-key="${f.keys[0]}"><b>${suraName(f.keys[0])}</b><p lang="ar" dir="rtl" translate="no">${verseText(f.keys[0])}</p><small>آية ${ayahNo(f.keys[0])} · ${pc(f.score)}%</small></button>`).join('');
    const sure = best.score >= .65, strength = best.score >= .8 ? 'تطابق قوي' : sure ? 'تطابق جيد' : 'لسنا متأكدين';
    // calm reveal: a glass medallion draws its ring and shows the verse number, then the verse is written word by word
    const medal = `<div class="af-medal" aria-hidden="true"><svg viewBox="0 0 64 64"><circle class="af-medal-ring" cx="32" cy="32" r="29"/></svg><span class="af-medal-glass"></span><b>${ayahNo(key)}</b></div>`;
    frame(`${medal}<div class="af-found">${sure ? 'وجدناها في سورة' : 'قد تكون من سورة'} ${suraName(key)}</div>
      <div class="af-conf">${strength} <i style="--p:${pc(best.score)}%"></i> <bdi dir="ltr">${pc(best.score)}%</bdi></div>
      ${sure ? '' : `<p class="af-caution af-unsure" role="note">${I.info}لم نسمع المقطع بوضوح يكفي لنتأكد. قارن الآية بما سمعته، أو اسمع مرة ثانية بمقطع أطول.</p>`}
      <div class="af-card"><div class="af-sura"><b>سورة ${suraName(key)}</b><div class="af-meta"><span>${range}</span><span>صفحة ${versePages[key] || ''}</span>${juzOf(key) ? `<span>الجزء ${juzOf(key)}</span>` : ''}</div></div>
      <div class="af-verse" lang="ar" dir="rtl" translate="no">${text}</div>
      <div class="af-acts"><button class="main" data-act="open">${I.book}المصحف</button><button data-act="listen">${I.play}استمع</button><button data-act="tafsir">${I.tafsir}التفسير</button><button data-act="follow">${I.follow}تابع معه</button></div></div>
      ${sure ? `<p class="af-caution">${I.info}التعرّف على الآية آلي وقد يخطئ أحيانًا، فتأكّد من الآية في المصحف قبل الاعتماد عليها.</p>` : ''}
      ${near ? `<div class="af-near"><h4>قد تكون أيضاً</h4>${near}</div>` : ''}
      <button class="af-again">${I.again}اسمع مرة ثانية</button>`);
    state = 'result'; last = { heard, found };
    el.classList.add('is-result'); el.classList.toggle('is-unsure', !sure); el.style.setProperty('--words-end', wordsEnd.toFixed(2) + 's'); try { if (typeof tactile === 'function') tactile(1) } catch (e) { }
    el.querySelector('[data-act=open]').onclick = () => leave(() => showPage(versePages[key], key));
    el.querySelector('[data-act=listen]').onclick = () => listenPick(key);
    el.querySelector('[data-act=tafsir]').onclick = () => showTafsir(key);
    el.querySelector('[data-act=follow]').onclick = () => toast?.('المتابعة مع القارئ قريبًا');
    el.querySelectorAll('.af-row').forEach(b => b.onclick = () => { const k = b.dataset.key; leave(() => showPage(versePages[k], k)) });
    el.querySelector('.af-again').onclick = listen;
  }
  // Listening choices: this verse once, or the whole surah (with the Mushaf or in the player, from the start or from here)
  function surahReaderFor(c, needTimings) {
    if (typeof fullSurahEntry !== 'function') return null;
    const ok = r => fullSurahEntry(r, c) && (!needTimings || surahHasVerseTimings(r, c));
    const pref = typeof surahReader !== 'undefined' ? surahReader : 7;
    if (ok(pref)) return pref;
    return Object.keys(audioIndex).map(Number).find(ok) || null;
  }
  function sheet(title, options, back) {
    document.querySelector('.af-sheet')?.remove();
    // on the page itself (not inside the scrolling finder), so it always sits at the bottom of the screen
    const box = document.createElement('div'); box.className = 'af-sheet' + (light() ? ' light' : ''); 
    if (back) box.dataset.back = '1';
    box.innerHTML = `<div class="af-sheet-in"><div class="af-sheet-head">${back ? '<button class="af-sheet-back" aria-label="رجوع">›</button>' : '<span></span>'}<b>${title}</b><button class="af-sheet-x" aria-label="إغلاق">${I.x}</button></div>${options.map((o, i) => `<button class="af-opt" data-i="${i}"><span class="af-opt-ic">${o.icon}</span><span><strong>${o.title}</strong>${o.sub ? `<small>${o.sub}</small>` : ''}</span></button>`).join('')}${back && back.note ? `<p class="af-sheet-note">${back.note}</p>` : ''}</div>`;
    box.onclick = e => { if (e.target === box) box.remove() };
    box.querySelector('.af-sheet-x').onclick = () => box.remove();
    if (back) { box._back = back.go; box.querySelector('.af-sheet-back').onclick = () => back.go() }
    box.querySelectorAll('.af-opt').forEach(b => b.onclick = () => options[+b.dataset.i].go());
    document.body.appendChild(box);
  }
  function pickBack(box) { box._back ? box._back() : box.remove() }
  function listenPick(key) {
    const [c, v] = key.split(':').map(Number), name = chapters[c - 1].name_arabic;
    const whole = () => {
      const withMushaf = surahReaderFor(c, true), any = surahReaderFor(c, false);
      if (!any) { toast?.('تلاوة السورة كاملة غير متاحة حاليًا'); return }
      const where = [];
      if (withMushaf) where.push({ icon: I.book, title: 'مع المصحف', sub: 'تتظلل الآية المقروءة وتنقلب الصفحات تلقائيًا', go: () => from(withMushaf, 'mushaf') });
      where.push({ icon: I.play, title: 'في المشغل', sub: 'استماع فقط، ويستمر مع قفل الشاشة', go: () => from(withMushaf || any, 'listen') });
      sheet(`سورة ${name} كاملة`, where, { go: () => listenPick(key) });
    };
    const from = (reader, mode) => {
      const timed = surahHasVerseTimings(reader, c);
      const opts = [{ icon: I.again, title: 'من بداية السورة', sub: '', go: () => leave(() => startFullSurah(reader, c, mode, 0)) }];
      if (timed && v > 1) opts.push({ icon: I.follow, title: `من الآية ${v}`, sub: 'تكمل من الآية اللي سمعتها', go: () => leave(() => startFullSurah(reader, c, mode, v)) });
      sheet('من وين تبدأ؟', opts, { go: whole, note: `بصوت ${fullReaderName(reader)}` });
    };
    sheet('الاستماع', [
      { icon: I.play, title: 'هذه الآية', sub: 'مرة واحدة، وتبقى هنا', go: () => { document.querySelector('.af-sheet')?.remove(); showInlineVerseAudio(key); playInlineVerse() } },
      { icon: I.book, title: `سورة ${name} كاملة`, sub: 'مع المصحف أو في المشغل', go: whole }
    ]);
  }

  // a calm glass orb for the setup and error screens (the aura turns slowly; a ring shows the download)
  function orb(icon, tone) {
    return `<div class="af-sorb ${tone || ''}"><svg class="af-sring" viewBox="0 0 172 172" aria-hidden="true"><circle cx="86" cy="86" r="80" class="bg"/><circle cx="86" cy="86" r="80" class="fg"/></svg>
      <span class="af-gorb af-calm"><i class="af-e-aura"></i><span class="af-e-glass"></span><i class="af-e-sh"></i><span class="af-s-ic">${icon}</span><b class="af-s-pct" hidden></b></span></div>`;
  }
  const WIFI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg>';
  const OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5l3 2"/></svg>';
  function fail(kind, heard) {
    const msg = {
      none: ['ما قدرنا نحدد الآية', 'جرّب مقطعًا أطول أو قرّب الجوال من الصوت'],
      quiet: ['ما وصلنا صوت واضح', 'قرّب الجوال من القارئ وجرّب مرة ثانية'],
      permission: ['نحتاج إذن الميكروفون', 'اسمح لمصحفي باستخدام الميكروفون لتعمل الميزة'],
      busy: ['المحاولة السابقة لم تنتهِ بعد', 'انتظر ثواني قليلة ثم جرّب مرة ثانية'],
      mic: ['تعذر تشغيل الميكروفون', 'قد يكون تطبيق آخر يستخدمه'],
      model: ['تعذر تجهيز محرك التعرف', 'أعد المحاولة بعد قليل'],
      download: ['تعذر تحميل محرك التعرف', 'تأكد من اتصال الإنترنت وجرّب مرة ثانية'],
      paused: ['توقف الاستماع', 'خرجت من التطبيق أثناء الاستماع، جرّب مرة ثانية']
    }[kind] || ['حدث خطأ', ''];
    const tips = {
      none: ['مقطع من 5 إلى 10 ثوانٍ', 'صوت القارئ واضح بدون موسيقى أو ضجيج'],
      quiet: ['قرّب الجوال من مصدر الصوت', 'خفّف الضجيج من حولك']
    }[kind];
    // Once refused for good, the system no longer asks: only its settings can turn the microphone on.
    const settings = kind === 'permission' && !!AndroidReader.ayahFinderSettings;
    frame(`${floaters(10)}<div class="af-setup">${orb(kind === 'download' ? I.down : I.mic, 'warn')}
      <h3>${msg[0]}</h3><p>${msg[1]}</p>
      ${tips ? `<div class="af-feats">${tips.map(t => `<span>${I.info}${t}</span>`).join('')}</div>` : ''}
      ${settings ? `<button class="af-cta af-settings">${I.mic}<span>فتح الإعدادات</span></button><button class="af-again">${I.again}جرّب مرة ثانية</button>` : `<button class="af-cta af-retry">${I.again}<span>جرّب مرة ثانية</span></button>`}</div>`);
    state = 'failed';
    el.querySelector('.af-retry, .af-again').onclick = listen;
    if (settings) el.querySelector('.af-settings').onclick = () => { try { AndroidReader.ayahFinderSettings() } catch (e) { } };
  }

  // First use: the speech model (about 53 MB) is downloaded once, after the user agrees.
  function needModel(size) {
    const mb = Math.round(size / 1048576);
    frame(`${floaters(10)}<div class="af-setup">${orb(I.mic)}
      <h3>نجهّز «اكتشف الآية» لأول مرة</h3>
      <p class="af-s-p">نحمّل محرك التعرف مرة واحدة فقط، وبعدها تعمل الميزة في أي وقت.</p>
      <div class="af-feats"><span>${I.lock}صوتك لا يغادر جوالك</span><span>${OFF}يعمل دون إنترنت</span><span>${I.down}<bdi>${mb}</bdi> ميجا · مرة واحدة</span></div>
      <button class="af-cta af-dl">${I.down}<span>تحميل المحرك</span></button>
      <p class="af-tip">${WIFI}يفضّل الاتصال بشبكة Wi-Fi</p></div>`);
    state = 'need-model';
    el.querySelector('.af-dl').onclick = () => {
      el.classList.add('af-loading');
      el.querySelector('.af-s-p').textContent = 'جارٍ تحميل محرك التعرف… أبقِ التطبيق مفتوحًا';
      dlProgress(0);
      state = 'downloading';
      try { AndroidReader.ayahFinderDownload() } catch (e) { fail('download') }
    };
  }
  function dlProgress(p) {
    if (!el) return; p = Math.max(0, Math.min(100, Math.round(p || 0)));
    const fg = el.querySelector('.af-sring .fg'); if (fg) fg.style.strokeDashoffset = (502.65 * (1 - p / 100)).toFixed(1);
    const b = el.querySelector('.af-s-pct'); if (b) { b.hidden = false; b.innerHTML = `<bdi dir="ltr">${p}%</bdi>` }
  }

  window.onAyahFinder = function (e) {
    if (!el) return;
    if (e.type === 'error' && e.code === 'busy') return waitForPhone();
    waits = 0;
    if (e.type === 'need-model') return needModel(e.size || 55e6);
    if (e.type === 'download') return dlProgress(e.progress);
    if (e.type === 'model-ready') return listen();
    if (e.type === 'level') level(e.value || 0);
    else if (e.type === 'stage') {
      state = e.stage;
      if (e.stage === 'preparing') setText('نجهّز محرك التعرف', 'أول مرة فقط، ثوانٍ قليلة');
      if (e.stage === 'listening') { setText('نسمعك… قرّب الجوال من الصوت', 'المس الدائرة إذا انتهى المقطع'); setStep(0) }
      if (e.stage === 'thinking') { el.classList.remove('is-listening'); el.classList.add('is-thinking'); setText('نطابق ما سمعناه مع المصحف…', 'نبحث في 6236 آية'); setStep(1) }
    } else if (e.type === 'heard') {
      const found = find(e.text);
      if (found.length && found[0].score >= 0.5) result(e.text, found); else fail(normText(e.text).length < 2 ? 'quiet' : 'none', e.text);
    } else if (e.type === 'error') fail(e.code);
  };
  window.ayahFinderOpen = function () { if (native()) listen() };

  // the entry lives in More › أدواتك (more-v2.js), only where the phone can listen
  window.ayahFinderAvailable = () => native();
})();
