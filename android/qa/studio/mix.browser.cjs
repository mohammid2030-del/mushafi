// «فاجئني»: what is asked for is what is made, nothing comes twice, films play behind the verse, two and a half minutes
// node mix.browser.cjs ask|film|verse|away|again|long
const { open } = require('./lib.cjs'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const part = process.argv[2] || 'ask';
(async () => {
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)) };
  const { b, p } = await open({ theme: process.env.THEME || 'dark', dpr: 1, ls: { 'mushafi.studio.last.v1': '{"r":3}', 'mushafi.studio.hint.v1': '1' } });
  const w = t => p.waitForTimeout(t), E = (f, a) => p.evaluate(f, a), shot = n => p.screenshot({ path: (process.env.SHOT || os.tmpdir()) + '/studio-mix-' + n + '.png' });
  const until = async (f, s = 40) => { for (let i = 0; i < s * 10; i++) { if (await E(f)) return; await w(100) } throw Error('timeout ' + f) };
  // this browser cannot open H.264; the same films in an open format stand in for them
  await p.route('**/studio/v/*.mp4', r => {
    const n = r.request().url().split('/').pop(), f = os.tmpdir() + '/studio-' + n + '.webm';
    if (!fs.existsSync(f)) execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-t', '4', '-i', __dirname + '/../../studio-library/v/' + n, '-vf', 'scale=iw/4:-2', '-c:v', 'libvpx', '-b:v', '700k', '-deadline', 'realtime', '-y', f]);
    return r.fulfill({ status: 200, contentType: 'video/webm', body: fs.readFileSync(f) });
  });
  await E('window.AndroidReader = Object.assign(window.AndroidReader || {}, { studioExport() {}, studioCancel() {}, studioCan: () => true })');
  const made = () => E(() => { const s = studio.state().spec, d = studio.design; return { c: d.c, a: d.a, b: d.b, r: d.r, ids: d.scenes, look: d.color + ' ' + d.style, dur: s.dur, used: s.scenes.map(x => [x.src, x.t0, x.t1, x.film, x.cy]), end: Math.max(...s.audio.map(a => a.at + a.len)) } });
  // verses that name something to be seen, behind which none of it was shown while they were read
  const lost = () => E(() => { const s = studio.state().spec, d = studio.design; return s.audio.flatMap((a, i) => { const k = d.c + ':' + (d.a + i), see = StudioMix.sees(k, StudioEngine.words(chapters[d.c - 1].verses[d.a + i - 1].text_uthmani)).map(x => x[0]).filter(x => x !== '='), on = s.scenes.filter(x => x.t0 < a.at + a.len - .3 && x.t1 > a.at + .3).map(x => STUDIO_SCENES.find(z => z.id === x.id)); return !see.length || on.some(x => x.s.split(' ').some(y => see.includes(y))) ? [] : [[k, see, on.map(x => x.id)]] }) });
  const go = async a => { await E(a => localStorage.setItem('mushafi.studio.ask.v1', JSON.stringify(a)), a); await until('!!document.querySelector("[data-luck]")'); await E('document.querySelector("[data-luck]").click()'); await w(350); await p.click('[data-do]') };
  const ready = () => until('!document.querySelector(".st-mix") && !!studio.state()?.spec && !!studio.state()?.on', 50);
  await E('openStudio()');
  if (part === 'ask') {
    await until('!!document.querySelector("[data-luck]")'); await E('document.querySelector("[data-luck]").click()'); await w(500);
    ok('asks for the time', (await p.textContent('.st-ask')).includes('كم تريد مدته'));
    const d = await p.locator('[data-dial]').boundingBox(), cx = d.x + d.width / 2, cy = d.y + d.height / 2, R = d.width * .42;
    await p.mouse.move(cx, cy - R); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(cx + R * Math.sin(i * Math.PI / 6), cy - R * Math.cos(i * Math.PI / 6)); await p.mouse.up();
    ok('the ring turns under the finger', /^١:٢/.test(await p.textContent('[data-n]')), await p.textContent('[data-n]'));
    await p.click('[data-s="60"]'); ok('a touch on «دقيقة»', (await p.textContent('[data-n]')) === '١:٠٠', await p.textContent('[data-n]'));
    await p.click('[data-v="ponder"]'); await shot('ask'); await p.click('[data-do]'); await w(1700); ok('says what it is doing', !!(await p.textContent('.st-mix [data-say]'))); await shot('making'); await ready();
    const m = await made(); console.log('    ', JSON.stringify(m).slice(0, 600));
    ok('about a minute', m.dur > 42 && m.dur < 68, m.dur); ok('ends with the end of a verse', Math.abs(m.dur - m.end - await E('StudioEngine.TAIL')) < .01, [m.dur, m.end]);
    ok('no scene twice', new Set(m.used.map(x => x[0])).size === m.used.length, m.used); ok('time to look at each scene', m.used.every(x => x[2] - x[1] >= 1.4), m.used); const l = await lost(); ok('every verse has what it speaks of', !l.length, l);
    ok('the meaning asked for', await E(m => StudioMix.P.some(x => x[0] === m.c && x[1] === m.a && x[3] === 'ponder'), m)); await w(2500); await shot('made');
    ok('another one is one touch away', !!(await p.$('[data-more]'))); await p.click('[data-more]'); await w(500); await p.click('.st-mix [data-shut]'); await w(700);
    const n = await made(); ok('cancelled: the design stays', n.c === m.c && n.a === m.a, [m, n]);
    await p.click('[data-library]'); await w(700); ok('the whole library', (await p.$$('.st-lib button')).length === await E('STUDIO_SCENES.length'));
    await p.click('.st-tallsheet [data-kind=film]'); await w(500); ok('films by themselves', (await p.$$('.st-lib button')).length === await E('STUDIO_SCENES.filter(s => s.film).length')); await shot('library');
    await p.click('.st-lib button'); await w(1500); ok('a scene from it is used', await E('STUDIO_SCENES.some(s => s.film && studio.design.scenes.includes(s.id))'));
  }
  if (part === 'film') {
    await E('studio.design = { r: 3, c: 88, a: 17, b: 18, each: true, cast: { "88:17~0": "camels-film", "88:18~0": "blue-sky" } }; studioEdit()'); await ready(); await until('studio.state().t > 4.5');
    const px = () => E(() => { const c = document.querySelector('.st-stage canvas'), g = c.getContext('webgl'), o = []; for (let i = 0; i < 40; i++) { const q = new Uint8Array(4); g.readPixels(c.width * (.05 + .0225 * i) | 0, c.height * (i % 2 ? .3 : .42) | 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, q); o.push(q[0] + q[1] + q[2]) } return o });
    ok('the scene is a film', (await made()).used.every(x => /v\/.*mp4/.test(x[3])), await made()); const f = await E('studio.state().painter.playing()'); ok('it plays with the preview', f > 0, f);
    const a = await px(); await w(1500); const z = await px(); ok('and moves', a.some((v, i) => Math.abs(v - z[i]) > 4), [a, z]); await shot('film');
    await E('document.querySelector("[data-play]").click()'); await w(300); ok('a pause pauses it', !(await E('studio.state().on')) && !(await E('studio.state().painter.playing()')));
  }
  if (part === 'verse') {
    for (const [c, a, b, must] of [[88, 17, 20, ['camel', 'sky', 'mount', 'earth']], [91, 1, 6, ['sun', 'day', 'night', 'sky', 'earth']], [80, 24, 32, ['fruit', 'rain', 'crops', 'grapes', 'trees']], [36, 37, 41, ['night', 'sun', 'moon', 'ship']], [16, 66, 69, ['camel', 'bee']], [106, 1, 4, ['kaaba']], [95, 1, 3, ['olive', 'mount', 'kaaba']]]) {
      await E(d => { studio.design = { r: 3, each: true, ...d }; studioEdit() }, { c, a, b }); await until(`studio.state()?.spec?.audio?.length === ${b - a + 1} && studio.design.c === ${c}`); const l = await lost(), s = await E(() => studio.state().spec.scenes.map(x => [x.id, STUDIO_SCENES.find(z => z.id === x.id).s.split(' '), +(x.t1 - x.t0).toFixed(1), x.key]));
      ok(`${c}:${a}–${b} ${s.map(x => x[0] + ' ' + x[2]).join(' · ')}`, !l.length && must.every(m => s.some(x => x[1].includes(m))), [l, s]);
    }
    await E('studio.design = { r: 3, c: 88, a: 17, b: 20, each: true }; studioEdit()'); await until('studio.state()?.spec?.audio?.length === 4 && studio.design.scenes.length === 4'); const one = await E('studio.design.scenes'); await p.click('[data-slot="1"]'); await w(500); const near = await E('[...document.querySelectorAll(".st-strip [data-scene]")].slice(0, 8).map(x => x.dataset.scene)');
    ok('the row offers what the chosen verse speaks of', near.every(id => id && true) && await E(n => n.slice(1).every(id => STUDIO_SCENES.find(s => s.id === id).s.split(' ').includes('sky')), near), near); await p.click('.st-strip [data-scene]:nth-of-type(4)'); await w(1500); const two = await E('studio.design.scenes'); ok('one verse is given another scene, the others keep theirs', one[1] !== two[1] && [0, 2, 3].every(i => one[i] === two[i]), [one, two]);
    await E('Object.assign(studio.design, { r: "shuraim" }); studioEdit()'); await until('studio.state()?.spec?.audio?.length === 4'); await w(600); ok('and so with another reciter', JSON.stringify(await E('studio.design.scenes')) === JSON.stringify(two), [two, await E('studio.design.scenes')]); await shot('verse');
  }
  if (part === 'away') {
    // a reciter who cannot be reached: another one reads
    await p.route('https://everyayah.com/**', r => /Ayyoub|Dussary|Shuraym|Sudais|Minshawy/.test(r.request().url()) ? r.abort() : r.fallback()); await E(() => { StudioMix.__r = StudioMix.reader; let n = 0; StudioMix.reader = l => n++ ? StudioMix.__r(l.filter(x => !/Ayyoub|Dussary|Shuraym|Minshawy/.test(x.d || '') && ![7, 6, 2, 3].includes(x.id))) : l.find(x => x.id === 'dosari') });
    await go({ seconds: 30, mood: 'all', kind: 'video', r: 'any', fmt: 'tall' }); await ready(); ok('a reciter who cannot be reached gives way to another', (await made()).r !== 'dosari', await made());
  }
  if (part === 'again') {
    const seen = new Set(), scenes = new Set(), looks = []; await go({ seconds: 30, mood: 'all', kind: 'video', r: '3', fmt: 'post' });
    for (let i = 0; i < 5; i++) {
      await ready(); const m = await made(), k = m.c + ':' + m.a; ok(`design ${i + 1} is new: ${k} · ${m.used.map(x => x[0].slice(7, -4))} · ${m.look} · ${m.dur.toFixed(1)} s`, !seen.has(k) && !m.used.some(x => scenes.has(x[0])) && m.dur < 36 && m.dur > 16, m);
      seen.add(k); m.used.forEach(x => scenes.add(x[0])); looks.push(m.look); if (i < 4) { await p.click('[data-more]'); await w(300) }
    }
    ok('looks change', new Set(looks).size >= 4, looks);
  }
  if (part === 'long') {
    await go({ seconds: 150, mood: 'all', kind: 'video', r: '3', fmt: 'wide' }); await ready(); const m = await made(); console.log('    ', m.c, m.a, m.b, m.dur, m.used.length, 'scenes');
    ok('near two and a half minutes', m.dur > 84 && m.dur <= 151.5, m.dur); ok('each scene once', new Set(m.used.map(x => x[0])).size === m.used.length, m.used.map(x => x[0]));
    ok('wide films for a wide picture', m.used.every(x => !x[3] || /-w\.mp4/.test(x[3])), m.used); await w(2500); await shot('long');
  }
  ok('no page errors', !p.errs.length, p.errs); console.log(bad ? 'FAILED ' + bad : 'ALL PASS ' + part); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message.slice(0, 400)); process.exit(1) });
