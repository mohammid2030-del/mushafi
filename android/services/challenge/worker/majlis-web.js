// The browser page of «وضع المجلس»: anyone in the gathering can join from any phone, no app and no sign-in.
const MJ_ICON = 'data:image/webp;base64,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';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export function majlisPage(code) {
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0e0e11"><meta name="robots" content="noindex">' +
    '<title>مجلس مصحفي · ' + esc(code) + '</title><link rel="icon" href="' + MJ_ICON + '"><style>' + MJ_CSS + '</style></head><body data-code="' + esc(code) + '" data-icon="' + MJ_ICON + '">' +
    '<main id="app"><div class="hd"><img src="' + MJ_ICON + '" alt=""><div><b>مصحفي · وضع المجلس</b><small>نجهّز المجلس…</small></div></div></main><script src="/m/app.js"></script></body></html>';
}

const MJ_CSS = `*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{background:#0e0e11;color:#f4efe6;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
body{min-height:100vh;min-height:100dvh}
main{max-width:520px;margin:0 auto;padding:18px 16px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;min-height:100vh;min-height:100dvh}
.hd{display:flex;align-items:center;gap:10px}.hd img{width:44px;height:44px;border-radius:12px}.hd b{font-size:19px;display:block}.hd small{display:block;font-size:12.5px;color:#9a948a}
.card{border-radius:20px;padding:14px;background:radial-gradient(120% 120% at 100% 0,rgba(230,200,134,.18),transparent 60%),#18171b;border:1px solid rgba(230,200,134,.4)}
.card b{font-size:17px}.card small{display:block;font-size:12.5px;color:#9a948a;margin-top:2px}
.lbl{font-size:14px;color:#9a948a;margin:4px 2px -4px}
input[type=text]{width:100%;height:54px;border-radius:16px;border:1px solid rgba(230,207,154,.6);background:#18171b;color:#f4efe6;padding:0 14px;font:inherit;font-size:17px;outline:0}
input[type=text]:focus{border-color:#e6cf9a;box-shadow:0 0 0 3px rgba(230,207,154,.18)}
.teams{display:flex;flex-direction:column;gap:9px}
.tm{display:flex;align-items:center;gap:9px;width:100%;padding:14px;border-radius:16px;font:inherit;font-weight:800;font-size:16px;text-align:start;background:#18171b;border:1px solid #2e2b30;color:#f4efe6;cursor:pointer}
.tm i{width:12px;height:12px;border-radius:50%;flex:none}.tm em{font-style:normal;margin-inline-start:auto;font-size:13px;color:#9a948a;font-weight:500}
.tm.on{border-width:2px}.tm.on em::after{content:" ✓"}
.kid{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;border:1px solid #2e2b30;font-size:14.5px;cursor:pointer}.kid input{width:22px;height:22px;accent-color:#e6cf9a}
.btn{display:grid;place-items:center;width:100%;min-height:54px;border:0;border-radius:16px;font:inherit;font-weight:800;font-size:17px;background:linear-gradient(145deg,#ead39f,#b48f48);color:#1a150b;cursor:pointer}
.btn:disabled{opacity:.4}.btn.out{background:transparent;border:1px solid rgba(230,207,154,.55);color:#e6cf9a}
.err{color:#ff8f8f;font-size:13.5px;text-align:center;min-height:18px}.note{text-align:center;font-size:12px;color:#7d776d}.gold{color:#e6cf9a}
.grow{flex:1}.center{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center}
.big{font-size:64px;line-height:1}.center h2{font-size:23px}.center p{font-size:14.5px;color:#9a948a}
.sc{display:flex;justify-content:space-between;align-items:center;font-size:14px;gap:8px}.sc b{font-weight:800}
.bar{height:6px;border-radius:3px;background:#2a292f;overflow:hidden}.bar i{display:block;height:100%;background:#e6cf9a;transition:width .2s linear}
.q{font-size:19px;font-weight:700;line-height:1.6;text-align:center;padding:14px;border-radius:18px;background:#18171b;border:1px solid #2e2b30}
.q small{display:block;font-size:12px;color:#9a948a;font-weight:500;margin-bottom:4px}
.pad{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.op{position:relative;min-height:96px;border:0;border-radius:20px;padding:12px 10px 10px;color:#fff;font:inherit;font-size:15.5px;font-weight:700;line-height:1.45;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;transition:transform .12s,opacity .2s}
.op span{font-size:22px;opacity:.9}.op:active{transform:scale(.96)}.op:disabled{cursor:default}
.o0{background:linear-gradient(150deg,#8a6a2e,#4a3a1c)}.o1{background:linear-gradient(150deg,#1f6e57,#123c30)}.o2{background:linear-gradient(150deg,#2f4f86,#1a2b49)}.o3{background:linear-gradient(150deg,#8a3a3a,#4a1f1f)}
.op.cut{opacity:.12;pointer-events:none}.op.dim{opacity:.35}.op.pick{outline:3px solid #fff;outline-offset:-3px}.op.ok{outline:3px solid #8cf0c9;outline-offset:-3px;opacity:1}.op.bad{opacity:.6}
.pwr{display:flex;gap:8px}.pwr button{flex:1;padding:11px 6px;border-radius:14px;font:inherit;font-size:13.5px;font-weight:700;background:#18171b;border:1px solid rgba(230,207,154,.4);color:#e6cf9a;cursor:pointer}.pwr button:disabled{opacity:.35}
.bell{width:min(64vw,260px);aspect-ratio:1;border-radius:50%;border:0;font-size:82px;background:radial-gradient(circle at 35% 30%,#ff8a7a,#c0392b 60%,#7d1d14);box-shadow:0 14px 40px rgba(192,57,43,.45),inset 0 -8px 0 rgba(0,0,0,.25);cursor:pointer;animation:pulse 1.2s infinite}
.bell:active{transform:scale(.95)}@keyframes pulse{50%{box-shadow:0 14px 60px rgba(255,100,80,.7),inset 0 -8px 0 rgba(0,0,0,.25)}}
.rows{display:flex;flex-direction:column;gap:8px;width:100%}
.row{display:flex;align-items:center;gap:10px;padding:11px 14px;border-radius:16px;background:#18171b;border:1px solid #2e2b30;font-size:15px;font-weight:700}
.row i{width:12px;height:12px;border-radius:50%}.row b{margin-inline-start:auto;direction:ltr}.row em{font-style:normal;color:#8cf0c9;font-size:13px;direction:ltr}
.row.mine{border-color:rgba(230,207,154,.6)}
.wheel{display:flex;flex-direction:column;gap:6px;width:100%}.wheel span{padding:10px;border-radius:12px;background:#18171b;border:1px solid #2e2b30;font-weight:700;transition:all .15s}.wheel span.on{background:linear-gradient(145deg,#ead39f,#b48f48);color:#1a150b;transform:scale(1.04)}
.who{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.who span{font-size:13px;padding:4px 10px;border-radius:12px;background:#18171b;border:1px solid #2e2b30}
.inv{border-radius:22px;padding:16px;background:radial-gradient(120% 120% at 100% 0,rgba(230,200,134,.22),transparent 60%),#18171b;border:1px solid rgba(230,200,134,.5);display:flex;flex-direction:column;gap:12px;text-align:start}
.inv .r{display:flex;align-items:center;gap:12px}.inv img{width:56px;height:56px;border-radius:15px}.inv b{font-size:17px}.inv small{display:block;font-size:12.5px;color:#9a948a}
.inv a{display:grid;place-items:center;height:48px;border-radius:14px;font-weight:800;background:#f4efe6;color:#111;text-decoration:none}
.cd{font-size:110px;font-weight:900;color:#e6cf9a;direction:ltr}
.x2{display:inline-block;background:#e6cf9a;color:#1a150b;border-radius:10px;padding:1px 9px;font-size:13px;font-weight:800}`;

/* ------- the page script (serialized with toString, runs in the player's browser) ------- */
function majlisMain() {
  const CODE = document.body.dataset.code, ICON = document.body.dataset.icon, app = document.getElementById('app');
  const COLORS = ['#e6c886', '#5fd3a6', '#7aa7ff', '#ff8fa3'], SHAPES = ['◆', '●', '▲', '■'];
  const CATS = {quran: 'القرآن وعلومه', prophets: 'قصص الأنبياء', sira: 'السيرة النبوية', sahaba: 'الصحابة والخلفاء', history: 'التاريخ والغزوات', hadith: 'الحديث الشريف', fiqh: 'الفقه والعبادات', general: 'المعرفة الإسلامية', scholars: 'علماء المسلمين'};
  const e = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const n = x => Number(x).toLocaleString('en-US');
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  let key = store('mjKey'); if (!/^[a-f0-9]{48}$/.test(key || '')) { key = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join(''); store('mjKey', key); }
  const saved = (() => { try { const j = JSON.parse(store('mjJoin') || 'null'); return j && j.code === CODE ? j : null; } catch { return null; } })();
  let ws = null, st = null, offset = 0, rtt = 1e9, joined = !!saved, form = {name: saved?.name || store('mjName') || '', team: saved?.team ?? null, kid: !!saved?.kid}, err = '', retry = 0, sig = '', picked = null, ended = false;
  const now = () => Date.now() + offset;
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/v2/majlis?mode=join&code=' + CODE);
    ws.onopen = () => { retry = 0; ping(); joined ? hello() : ws.send(JSON.stringify({t: 'peek'})); };
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } onMsg(m); };
    ws.onclose = () => { if (ended) return; setTimeout(connect, Math.min(8000, 800 * 2 ** retry++)); };
  }
  const ping = () => { try { ws.send(JSON.stringify({t: 'ping', c: Date.now()})); } catch {} };
  const send = m => { try { ws.send(JSON.stringify(m)); } catch {} };
  const hello = () => send({t: 'hello', key, web: true, name: form.name, team: form.team, kid: form.kid});
  function onMsg(m) {
    if (m.t === 'pong') { const r = Date.now() - m.c; if (r < rtt) { rtt = r; offset = m.now + r / 2 - Date.now(); } return; }
    if (m.t === 'error') {
      if (['name', 'team', 'full'].includes(m.code)) { joined = false; err = m.text; store('mjJoin', ''); }
      else if (['ended', 'kicked', 'gone', 'idle'].includes(m.code)) { ended = true; return screen('<div class="center"><div class="big">🌙</div><h2>' + e(m.text) + '</h2><p>شكرًا لمشاركتك في المجلس</p></div>' + invite()); }
      else if (m.code === 'notready') { err = m.text; }
      sig = ''; return render();
    }
    if (m.t === 'notice') { err = m.text; sig = ''; return render(); }
    if (m.t !== 'state') return;
    if (rtt === 1e9) offset = m.now - Date.now();
    const prev = st; st = m;
    if (!prev || prev.qi !== m.qi || (prev.phase !== m.phase && m.phase === 'question')) picked = null;
    if (st.me) { joined = true; err = ''; const me = mePlayer(); if (me) store('mjJoin', JSON.stringify({code: CODE, name: me.name, team: me.team, kid: me.kid})); }
    if (prev && prev.phase !== m.phase && m.phase === 'reveal') buzz(myGain() > 0 ? 40 : [40, 60, 40]);
    render();
  }
  const mePlayer = () => st && st.players.find(p => p.id === st.me);
  const myGain = () => (st.reveal && st.reveal.gains[st.me]) || 0;
  const tdot = t => '<i style="background:' + COLORS[t] + '"></i>';
  const tname = t => st.teams[t] ? e(st.teams[t].name) : '';
  function screen(html) { app.innerHTML = html; }
  function head(sub) { return '<div class="hd"><img src="' + ICON + '" alt=""><div><b>مصحفي · وضع المجلس</b><small>' + sub + '</small></div></div>'; }
  function invite() {
    return '<div class="inv"><div class="r"><img src="' + ICON + '" alt=""><div><b>كمّل التحدي كل يوم</b><small>تحدّي اليوم، المصحف، الأذكار ومواقيت الصلاة في تطبيق واحد</small></div></div><a href="https://mushafiapp.com" target="_blank" rel="noopener">حمّل تطبيق مصحفي</a></div>';
  }
  function render() {
    if (!st) { screen(head('رمز المجلس ' + CODE) + '<div class="center"><div class="big">⏳</div><p>' + (err ? e(err) : 'نتصل بالمجلس…') + '</p></div>'); return; }
    if (!joined || !st.me) return joinForm();
    const me = mePlayer(); if (!me) return joinForm();
    const s = st, key2 = JSON.stringify([s.phase, s.qi, s.teams.map(t => [t.score, t.n, t.aids]), s.players.length, me.team, picked, s.q && [s.q.extra, s.q.cut, s.q.mine], s.bz && s.bz.who, s.locked, err]);
    if (key2 === sig) return tick(); sig = key2;
    if (me.team === null || me.team === undefined) return chooseTeam();
    const top = '<div class="sc"><span>' + e(me.name) + ' · <b style="color:' + COLORS[me.team] + '">' + tname(me.team) + '</b></span>' + (s.q ? '<span>السؤال <b dir="ltr">' + (s.q.index + 1) + '/' + s.total + '</b></span>' : '') + '</div>';
    const fn = {lobby: lobby, countdown: countdown, wheel: wheel, question: question, buzz: buzzView, buzzans: buzzAnswer, reveal: reveal, final: final}[s.phase];
    screen(top + (fn ? fn(me) : '')); tick();
  }
  function joinForm() {
    const s = st, host = s.players.find(p => p.id === s.host);
    screen(head('ادخل بدون تطبيق ولا تسجيل') +
      '<div class="card"><b>مجلس ' + e(host ? host.name : '') + '</b><small>' + n(s.players.filter(p => p.team >= 0).length) + ' لاعبين · ' + s.teams.length + ' فرق · ' + s.total + ' أسئلة' + (s.prize ? ' · 🎁 ' + e(s.prize) : '') + '</small></div>' +
      '<div class="lbl">اسمك</div><input type="text" id="nm" maxlength="16" autocomplete="nickname" placeholder="مثلًا: أبو فهد" value="' + e(form.name) + '">' +
      '<div class="lbl">اختر فريقك</div><div class="teams">' + s.teams.map((t, i) => '<button type="button" class="tm' + (form.team === i ? ' on' : '') + '" style="' + (form.team === i ? 'border-color:' + COLORS[i] + ';' : '') + 'color:' + COLORS[i] + '" data-team="' + i + '">' + tdot(i) + e(t.name) + '<em>' + n(t.n) + '</em></button>').join('') + '</div>' +
      (s.opts.age ? '<label class="kid"><input type="checkbox" id="kid"' + (form.kid ? ' checked' : '') + '>👶 أنا صغير · أسئلتي أسهل</label>' : '') +
      '<div class="grow"></div><p class="err">' + e(err) + '</p><button type="button" class="btn" id="go">ادخل المجلس</button>' +
      '<p class="note">عندك تطبيق مصحفي؟ ادخل من «تحدّي مصحفي» ← «وضع المجلس» واكتب الرمز <b class="gold" dir="ltr">' + CODE + '</b></p>');
    const nm = document.getElementById('nm');
    nm.oninput = () => { form.name = nm.value; };
    app.querySelectorAll('[data-team]').forEach(b => b.onclick = () => { form.team = +b.dataset.team; form.name = nm.value; sig = ''; joinForm(); });
    const kid = document.getElementById('kid'); if (kid) kid.onchange = () => { form.kid = kid.checked; };
    document.getElementById('go').onclick = () => {
      form.name = nm.value.replace(/\s+/g, ' ').trim();
      if ([...form.name].length < 2) { err = 'اكتب اسمك (حرفين على الأقل)'; return joinForm(); }
      if (form.team === null) { err = 'اختر فريقك'; return joinForm(); }
      store('mjName', form.name); err = ''; joined = true; hello();
    };
  }
  function chooseTeam() {
    screen(head('اختر فريقك') + '<div class="teams">' + st.teams.map((t, i) => '<button type="button" class="tm" style="color:' + COLORS[i] + '" data-team="' + i + '">' + tdot(i) + e(t.name) + '<em>' + n(t.n) + '</em></button>').join('') + '</div>');
    app.querySelectorAll('[data-team]').forEach(b => b.onclick = () => { form.team = +b.dataset.team; send({t: 'team', team: form.team}); });
  }
  function lobby(me) {
    const mates = st.players.filter(p => p.team === me.team);
    return '<div class="center"><div class="big">🎉</div><h2>أنت في المجلس!</h2><p>انتظر المضيف يبدأ التحدي…</p><div class="who">' + mates.map(p => '<span>' + e(p.name) + '</span>').join('') + '</div></div>' +
      (st.opts.age ? '<label class="kid"><input type="checkbox" id="kid2"' + (me.kid ? ' checked' : '') + '>👶 أنا صغير · أسئلتي أسهل</label>' : '') + '<p class="note">خلّ الصفحة مفتوحة · الأسئلة تظهر هنا</p>';
  }
  function countdown() { return '<div class="center"><p>استعدوا! يبدأ التحدي بعد</p><div class="cd" id="cd">3</div></div>'; }
  function wheel() {
    return '<div class="center"><div class="big">🎯</div><h2>عجلة المجالات</h2><div class="wheel">' + st.wheel.cats.map((c, i) => '<span data-w="' + i + '">' + e(CATS[c] || c) + '</span>').join('') + '</div></div>';
  }
  function question(me) {
    const q = st.q, cut = q.cut[st.me] || [], mine = q.mine[st.me], locked = mine !== undefined || picked !== null, aids = st.teams[me.team].aids;
    return '<div class="bar"><i id="tb"></i></div><div class="q"><small>' + e(CATS[q.category] || '') + (q.double ? ' · <span class="x2">×2</span>' : '') + ' · <span id="sec" dir="ltr"></span></small>' + e(q.text) + '</div>' +
      '<div class="pad">' + q.options.map((o, i) => '<button type="button" class="op o' + i + (cut.includes(i) ? ' cut' : '') + (locked ? ((mine ?? picked) === i ? ' pick' : ' dim') : '') + '" data-op="' + i + '"' + (locked ? ' disabled' : '') + '><span>' + SHAPES[i] + '</span>' + e(o) + '</button>').join('') + '</div>' +
      (locked ? '<p class="note gold">✓ تم تسجيل إجابتك · انتظر النتيجة</p>' : st.opts.aids ? '<div class="pwr"><button type="button" data-aid="cut"' + (aids.cut ? ' disabled' : '') + '>✂️ احذف إجابتين' + (aids.cut ? ' · ' + e(aids.cut) : '') + '</button><button type="button" data-aid="time"' + (aids.time ? ' disabled' : '') + '>⏱ +10 ثوانٍ' + (aids.time ? ' · ' + e(aids.time) : '') + '</button></div><p class="note">كل مساعدة مرة واحدة لفريقك في المجلس كله</p>' : '');
  }
  function buzzView(me) {
    const q = st.q, locked = (st.locked || []).includes(me.team), last = st.bres;
    return '<div class="q"><small>⚡ جولة السرعة' + (q.double ? ' · <span class="x2">×2</span>' : '') + '</small>' + e(q.text) + '</div>' +
      (last && !last.ok ? '<p class="note" style="color:#ff8f8f">' + e(last.name) + ' جاوب غلط · الفرصة للفرق الثانية!</p>' : '') +
      '<div class="center">' + (locked ? '<div class="big">🔒</div><p>فريقك جاوب · انتظر الفرق الثانية</p>' : '<button type="button" class="bell" id="bell">🔔</button><p id="bellnote">أول من يضغط الجرس يجاوب · <span id="sec" dir="ltr"></span></p>') + '</div>';
  }
  function buzzAnswer(me) {
    const q = st.q, bz = st.bz;
    if (bz.who !== st.me) return '<div class="q"><small>⚡ جولة السرعة</small>' + e(q.text) + '</div><div class="center"><div class="big">🔔</div><h2>' + e(bz.name) + '</h2><p>من فريق <b style="color:' + COLORS[bz.team] + '">' + tname(bz.team) + '</b> يجاوب الحين… <span id="sec" dir="ltr"></span></p></div>';
    return '<div class="q"><small>⚡ ضغطت الجرس! جاوب بسرعة · <span id="sec" dir="ltr"></span></small>' + e(q.text) + '</div><div class="pad">' + q.options.map((o, i) => '<button type="button" class="op o' + i + '" data-bop="' + i + '"><span>' + SHAPES[i] + '</span>' + e(o) + '</button>').join('') + '</div>';
  }
  function standings() {
    const rows = st.teams.map((t, i) => ({i, t})).sort((a, b) => b.t.score - a.t.score);
    const me = mePlayer(), g = st.reveal && st.reveal.teamGains;
    return '<div class="rows">' + rows.map(r => '<div class="row' + (r.i === me.team ? ' mine' : '') + '">' + tdot(r.i) + e(r.t.name) + (g && g[r.i] ? '<em>+' + n(g[r.i]) + '</em>' : '') + '<b>' + n(r.t.score) + '</b></div>').join('') + '</div>';
  }
  function reveal(me) {
    const q = st.q, r = st.reveal, gain = myGain(), b = r.buzz;
    let title, sub = '';
    if (b) { title = b.none ? 'محد ضغط الجرس ⏱' : b.ok ? (b.who === st.me ? 'كفو! جبتها 🎉' : 'جاوبها فريق ' + tname(b.team) + ' ✓') : 'ما أحد جابها'; }
    else { const mine = q.mine[st.me]; title = gain > 0 ? 'صح! 🎉' : mine === undefined ? 'فاتك الوقت ⏱' : 'قريبة! 💪'; if (gain > 0) sub = '+' + n(gain) + ' نقطة لك'; }
    return '<div class="center" style="flex:0;padding-top:6px"><h2>' + title + '</h2>' + (sub ? '<p class="gold">' + sub + '</p>' : '') + '</div>' +
      '<div class="pad">' + q.options.map((o, i) => '<div class="op o' + i + (i === r.correct ? ' ok' : ' dim') + '"><span>' + (i === r.correct ? '✓' : SHAPES[i]) + '</span>' + e(o) + '</div>').join('') + '</div>' +
      (r.explanation ? '<p class="note">' + e(r.explanation) + (r.source ? ' · ' + e(r.source) : '') + '</p>' : '') + standings() + '<p class="note">التالي بعد <span id="nx" dir="ltr"></span> ث</p>';
  }
  function final(me) {
    const f = st.final, place = f.teams.findIndex(t => t.i === me.team) + 1, mine = f.stats[st.me] || {correct: 0, score: 0};
    const top = f.teams[0].score, tie = f.teams.filter(t => t.score === top).length > 1, mineTop = st.teams[me.team] && st.teams[me.team].score === top;
    const medal = tie && mineTop ? '🤝' : ['🏆', '🥈', '🥉', '👏'][Math.min(place, 4) - 1];
    const title = tie && mineTop ? 'تعادل! فريق ' + tname(me.team) + ' في الصدارة' : place === 1 ? 'فريق ' + tname(me.team) + ' فاز!' : 'فريق ' + tname(me.team) + ' ' + ['', 'الأول', 'الثاني', 'الثالث', 'الرابع'][place];
    return '<div class="center" style="flex:0;padding-top:8px"><div class="big">' + medal + '</div><h2>' + title + '</h2><p>جاوبت ' + n(mine.correct) + ' من ' + n(f.played) + ' · كسبت ' + n(mine.score) + ' نقطة</p>' +
      (st.prize && place === 1 && !tie ? '<p class="gold">🎁 ' + e(st.prize) + '</p>' : '') + (f.mvp && f.mvp.score > 0 ? '<p>⭐ نجم المجلس: <b class="gold">' + e(f.mvp.name) + '</b></p>' : '') + '</div>' + standings() + '<div class="grow"></div>' + invite();
  }
  function tick() {
    if (!st) return; const t = now(), set = (id, v) => { const x = document.getElementById(id); if (x && x.textContent !== v) x.textContent = v; };
    if (st.phase === 'countdown') set('cd', String(Math.max(1, Math.ceil((st.countdownTo - t) / 1000))));
    if (st.phase === 'question' && st.q) {
      const me = mePlayer(), dl = st.q.qend + (st.q.extra.includes(me && me.team) ? st.extraMs : 0), left = Math.max(0, dl - Math.max(t, st.q.at)), win = st.questionMs + (st.q.extra.includes(me && me.team) ? st.extraMs : 0);
      set('sec', t < st.q.at ? 'اقرأ السؤال…' : Math.ceil(left / 1000) + ' ث'); const b = document.getElementById('tb'); if (b) b.style.width = (100 * Math.min(1, left / win)) + '%';
      app.querySelectorAll('[data-op]').forEach(x => { if (!x.classList.contains('pick') && !x.classList.contains('dim')) x.disabled = t < st.q.at || left <= 0; });
    }
    if (st.phase === 'buzz' && st.q) { set('sec', t < st.q.at ? 'استعد…' : Math.ceil(Math.max(0, st.q.end - t) / 1000) + ' ث'); const bell = document.getElementById('bell'); if (bell) bell.disabled = t < st.q.at; }
    if (st.phase === 'buzzans' && st.bz) set('sec', Math.ceil(Math.max(0, st.bz.until - t) / 1000) + ' ث');
    if (st.phase === 'reveal' && st.reveal) set('nx', String(Math.max(0, Math.ceil((st.reveal.next - t) / 1000))));
    if (st.phase === 'wheel' && st.wheel) {
      const left = st.wheel.end - t, total = 5500, spin = left > 1800, k = st.wheel.cats.length;
      const idx = spin ? Math.floor((total - left) / Math.max(70, 260 - (total - left) / 18)) % k : st.wheel.pick;
      app.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', +x.dataset.w === idx));
    }
  }
  app.addEventListener('click', ev => {
    const op = ev.target.closest('[data-op]'), aid = ev.target.closest('[data-aid]'), bop = ev.target.closest('[data-bop]');
    if (op && st && st.phase === 'question' && picked === null && !op.disabled) { picked = +op.dataset.op; send({t: 'answer', qi: st.qi, option: picked}); buzz(15); sig = ''; render(); }
    else if (aid && !aid.disabled) { send({t: 'aid', kind: aid.dataset.aid}); aid.disabled = true; }
    else if (ev.target.id === 'bell' && !ev.target.disabled) { send({t: 'buzz'}); buzz(30); ev.target.disabled = true; }
    else if (bop && st && st.phase === 'buzzans') { send({t: 'banswer', option: +bop.dataset.bop}); buzz(15); app.querySelectorAll('[data-bop]').forEach(x => x.disabled = true); }
  });
  app.addEventListener('change', ev => { if (ev.target.id === 'kid2') send({t: 'kid', on: ev.target.checked}); });
  setInterval(tick, 150); setInterval(() => { if (ws && ws.readyState === 1) ping(); }, 20000);
  render(); connect();
}

export const MAJLIS_PAGE_JS = '(' + majlisMain.toString() + ')();';
