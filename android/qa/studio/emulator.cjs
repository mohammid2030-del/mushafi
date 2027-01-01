'use strict';
// Drives the installed test build over the WebView's own debugging port (Node 22: fetch and WebSocket are built in).
const { execFileSync } = require('child_process'), fs = require('fs'), P = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const adb = (...a) => { say('adb ' + a.slice(0, 4).join(' ')); return execFileSync('adb', a, { timeout: 60000 }).toString().trim() }, say = m => console.log(new Date().toISOString().slice(11, 19), m); let n = 0, ws, meant = false; const wait = {};
  const connect = async () => {
    adb('shell', 'am', 'start', '-W', '-n', P + '/com.mushafi.app.MainActivity'); let page; adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', P).split(' ')[0]);
    for (let i = 0; i < 60 && !page; i++) { await sleep(1000); try { page = (await (await fetch('http://127.0.0.1:9222/json', { signal: AbortSignal.timeout(5000) })).json()).find(t => /index\.html/.test(t.url)) } catch (e) {} } if (!page) throw Error('the page never opened'); ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no }); ws.onmessage = m => { const d = JSON.parse(m.data); wait[d.id]?.(d) };
    ws.onclose = () => { if (!meant) { console.error('the page went away (the app closed or its page crashed)'); process.exit(1) } };
  };
  await connect();
  const run = async e => { const id = ++n, d = await new Promise((ok, no) => { setTimeout(() => no(Error('no answer from the page: ' + e.slice(0, 90))), 45000).unref(); wait[id] = ok; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })) }); if (d.result.exceptionDetails) throw Error(JSON.stringify(d.result.exceptionDetails)); return d.result.result.value };
  const until = async (e, s, what) => { for (let i = 0; i < s * 2; i++) { if (await run(e)) return; await sleep(500) } throw Error('timeout: ' + what + ' · ' + await run("document.querySelector('.st-sheet')?.innerText || document.querySelector('.st-say')?.innerText || view")) };
  const shot = f => fs.writeFileSync(__dirname + '/out/' + f, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
  console.log('WebView', await run('navigator.userAgent'));
  await run("localStorage.mushafiWelcomeCompleted='1';localStorage.mushafiFirstTourPending='0';localStorage.appLanguage='ar';localStorage.tkSettings='{\"auto\":false}';localStorage['mushafi.whatsNew.v1']='{\"seen\":\"999.0.0\"}';1"); say('page: ' + await run('(typeof view==="string"?view:"loading")+" "+document.visibilityState+" "+innerWidth+"x"+innerHeight'+(/probe/.test(process.env.SKIP||'')?'':'+" gl:"+!!document.createElement("canvas").getContext("webgl")'))); const only = /studio/.test(process.env.SKIP || ''); await until("document.readyState==='complete'&&typeof home==='function'" + (only ? '' : "&&typeof openStudio==='function'"), 90, 'the page'); await run('home();1');
  if (only) { for (let i = 1; i <= 9; i++) { await sleep(10000); say('Home after ' + i * 10 + ' s: ' + await run('view')) } shot('home.png'); console.log('PASSED'); process.exit(0) }
  await until("!!document.querySelector('.hx-studio')", 60, 'the card on Home'); say('the card is there'); await run("document.querySelector('.hx-studio').click()"); await until('!!window.studio&&view==="studio"', 30, 'the studio'); say('studio open'); shot('open.png');
  await run("localStorage['mushafi.studio.hint.v1']='1'"); const four = await run('AndroidReader.studioCan(2160,3840)'); console.log('4K encoder:', four);
  for (const [kind, d, name = kind] of [['video', "{r:7,each:true,color:'gold'}"], ['video', "{c:55,a:1,b:25,r:7,each:true,q:2/3}", 'long'], ['image', "{c:94,a:5,b:6,r:7,scenes:['madinah'],kind:'image',fmt:'square'}"], ...(four ? [['video', "{c:112,a:1,b:1,r:'maher',scenes:['peak'],q:2}", '4k']] : [])]) {
    const before = await run('studio.works().length'); await run(`studio.design=${d};studioEdit()`); say(name + ' editor');
    await run('window.__t=[];(function f(){const p=studio.state();if(p&&p.on)__t.push(p.t);requestAnimationFrame(f)})();1');
    await until("document.querySelector('.st-stage')&&!document.querySelector('.st-stage').classList.contains('wait')&&document.querySelector('.st-say').hidden&&!!studio.state().spec", 45, 'preview'); if (name === 'video') { await until('studio.state().t>6&&studio.state().audio[1].currentTime>.3', 60, 'the second verse is heard'); console.log('preview', await run('JSON.stringify({t:studio.state().t,heard:studio.state().audio.map(a=>a.currentTime)})')); const back = await run('__t.filter((t,i)=>i&&t<__t[i-1]-1e-6&&t>.2).length'); console.log('steps back in the preview:', back); console.log('films playing behind the verse:', await run('studio.state().painter.playing()'), await run('JSON.stringify(studio.state().spec.scenes.map(s=>s.film||s.src))')); if (back) throw Error('the preview steps back'); } else await sleep(1500); shot(name + '-edit.png');
    const t0 = Date.now(); await run("document.querySelector('[data-save]').click();document.querySelector('.st-sheet [data-start]').click()");
    await until(`studio.works().length>${before}`, 1100, 'export'); const w = await run('JSON.stringify((w=>({id:w.id,dur:w.dur}))(studio.works()[0]))'); console.log(name, 'made in', (Date.now() - t0) / 1000, 's', w); await sleep(800); shot(name + '-done.png');
    const f = JSON.parse(w).id + (kind === 'video' ? '.mp4' : '.jpg'); fs.writeFileSync(`${__dirname}/out/${name}${f.slice(-4)}`, execFileSync('adb', ['exec-out', 'run-as', P, 'cat', 'files/studio/' + f], { maxBuffer: 1 << 28 }));
    await until('!!document.querySelector(".st-sheet .st-state.ok")&&studio.works()[0].gal===1', 60, 'saved to Photos by itself'); shot(name + '-saved.png'); await run('document.querySelector(".st-sheet").shut()');
  }
  console.log(execFileSync('adb', ['shell', 'content query --uri content://media/external/video/media --projection _display_name:relative_path:duration:width:height']).toString());
  await run('document.querySelector("[data-work]").click();document.querySelector(".st-sheet [data-share]").click()'); await sleep(3000); shot('share.png'); console.log('PASSED'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1) });
