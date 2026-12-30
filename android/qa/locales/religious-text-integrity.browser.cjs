#!/usr/bin/env node
// Religious text must come out of a change of interface language exactly as it went in.
// Opens screens that show Quran, tafsir, hadith and dhikr text with the interface in Arabic, then opens the same screens
// from a fresh start with the interface in each of the seven other languages (a language change rebuilds the page and
// closes sheets, so the text a user sees is the text rendered in that language), and compares, code point by code
// point (letters, harakat, Quranic marks, verse-end signs, order):
//  - the tafsir excerpt under a selected verse (.lp2-q, all but its <b> label), the dhikr reader text and the basmala
//    label must be unchanged (they are partly unvocalized, so they are named here; 3.1.75 turned the tafsir into
//    «قد مضى على الإنسان Time of طويل» and «يُذكر» into «يُdhikr»);
//  - every other text node and label that is religious text (vocalized, or with Quranic marks) must be unchanged;
//  - a verse's spoken label («سورة …، الآية …: <the verse>») may translate its reference, but the verse after ': '
//    must be the verse, unchanged (runs of spaces in a label count as one: the label is spoken, not shown).
// Serve android/assets on 127.0.0.1:8765 (qa/tools/run-browser-suite.sh does). Usage: node qa/locales/religious-text-integrity.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const LANGS = ['en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
const SCREENS = [
  ['home', 'home()'],
  ['reader 76:1 with its verse sheet', 'showPage(578);setTimeout(()=>selectVerse("76:1"),900)'],
  ['reader 2:2 with its verse sheet', 'showPage(2);setTimeout(()=>selectVerse("2:2"),900)'],
  ['reader 3:1 with its verse sheet', 'showPage(50);setTimeout(()=>selectVerse("3:1"),900)'],
  ['morning adhkar reader', "duaHome('morning');setTimeout(()=>{const b=document.querySelector('[onclick^=\"openDevotion(\"]');if(b)b.click()},600)"],
  ['evening adhkar reader, third dhikr', "duaHome('evening');setTimeout(()=>{const b=document.querySelectorAll('[onclick^=\"openDevotion(\"]')[2];if(b)b.click()},600)"],
];
async function capture(b, lang, js) {
  const p = await (await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true })).newPage();
  await p.addInitScript(l => { if (sessionStorage.i) return; sessionStorage.i = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', dailyReminderConsent: '0', appLanguage: l, pageTurnChosen: '1', mushafZoomTip: '1' }); }, lang);
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'), null, { timeout: 30000 });
  await p.evaluate(js => { try { (0, eval)(js) } catch (e) { } }, js);
  await p.waitForTimeout(2600);
  const got = await p.evaluate(() => {
    const religious = s => /[\u0670\u0671\u06D6-\u06ED\u08D3-\u08FF]/.test(s) || (s.match(/[\u064B-\u0650\u0652]/g) || []).length >= 3;
    const named = [], text = [], verses = [];
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while (t = tw.nextNode()) {
      const v = t.nodeValue, el = t.parentElement; if (!v.trim() || !el || el.closest('script,style')) continue;
      if ((el.closest('.lp2-q') && !el.closest('b')) || el.closest('#devotion-text,.devotion-text')) named.push(v.trim());
      else if (religious(v)) text.push(v.trim());
    }
    for (const el of document.querySelectorAll('[aria-label]')) {
      const v = el.getAttribute('aria-label');
      if (el.matches('.basmala-line')) named.push(v);
      else if (el.matches('.qword')) { if (v.includes(': ')) verses.push(v.slice(v.indexOf(': ') + 2).replace(/\s+/g, ' ').trim()); }
      else if (religious(v)) text.push(v);
    }
    return { named, text: text.sort(), verses, lang: document.documentElement.lang };
  });
  await p.context().close();
  return got;
}
(async () => {
  const b = await chromium.launch(fs.existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] } : {});
  let failures = 0, checked = 0;
  for (const [name, js] of SCREENS) {
    const ar = await capture(b, 'ar', js);
    const n = ar.named.length + ar.text.length + ar.verses.length;
    if (!n || (/verse sheet/.test(name) && !ar.named.length)) { console.log(`FAIL ${name}: the screen did not show the text to compare`); failures++; continue; }
    for (const lang of LANGS) {
      const got = await capture(b, lang, js), bad = [];
      const same = (what, a, c) => { const len = Math.max(a.length, c.length); for (let i = 0; i < len; i++) if (a[i] !== c[i]) { bad.push(`${what}: «${(a[i] || '∅').slice(0, 70)}» became «${(c[i] || '∅').slice(0, 70)}»`); if (bad.length > 5) return; } };
      same('tafsir/dhikr/basmala', ar.named, got.named);
      same('verse in a spoken label', ar.verses, got.verses);
      same('vocalized text', ar.text, got.text);
      checked += n;
      if (bad.length) { failures++; console.log(`FAIL ${name} · ${lang} (page lang ${got.lang}):`); bad.slice(0, 6).forEach(x => console.log('   ' + x)); }
      else console.log(`PASS ${name} · ${lang}: ${n} religious texts and labels unchanged`);
    }
  }
  await b.close();
  console.log(failures ? `FAIL: ${failures} screen/language pairs changed religious text` : `PASS: religious text unchanged in all ${LANGS.length} languages (${checked} comparisons)`);
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
