// «وضع المجلس» smoke test against a deployed worker: a host, a browser player, the page, one question, an early end.
const base = process.argv[2]; if (!base) throw new Error('usage: node smoke-majlis.mjs wss://host');
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
function player(url, hello) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url), p = {states: [], send: m => ws.send(JSON.stringify(m)), close: () => ws.close()};
    ws.onopen = () => { p.send({t: 'hello', key: key(), ...hello}); resolve(p); };
    ws.onerror = e => reject(new Error('socket error ' + (e.message || '')));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'state') { p.states.push(m); p.onstate?.(m); } if (m.t === 'error') reject(new Error(m.text)); };
  });
}
const wait = (p, fn, ms = 20000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout waiting')), ms); const last = p.states.at(-1); if (last && fn(last)) { clearTimeout(t); return res(last); } p.onstate = s => { if (fn(s)) { clearTimeout(t); p.onstate = null; res(s); } }; });
const host = await player(base + '/v2/majlis?mode=create', {name: 'Smoke Host', avatar: 'b-cap', setup: {teams: ['الذهب', 'الزمرد'], count: 5, prize: '', tv: false, opts: {wheel: false, buzz: false, aids: true, double: true, age: true}}});
const lobby = await wait(host, s => s.phase === 'lobby');
console.log('majlis', lobby.code);
const page = await fetch(base.replace('wss', 'https') + '/m/' + lobby.code); if (page.status !== 200 || !(await page.text()).includes(lobby.code)) throw new Error('page failed');
const js = await fetch(base.replace('wss', 'https') + '/m/app.js'); if (js.status !== 200) throw new Error('page script failed');
host.send({t: 'team', team: 0});
const web = await player(base + '/v2/majlis?mode=join&code=' + lobby.code, {web: true, name: 'Smoke Web', team: 1});
await wait(host, s => s.teams.every(t => t.n === 1));
host.send({t: 'start'});
const q = await wait(web, s => s.phase === 'question', 15000);
await new Promise(r => setTimeout(r, Math.max(0, q.q.at - q.now) + 200));
web.send({t: 'aid', kind: 'cut'}); web.send({t: 'answer', qi: 0, option: [0, 1, 2, 3].find(i => !(web.states.at(-1).q.cut[web.states.at(-1).me] || []).includes(i))});
await wait(host, s => s.phase === 'reveal', 30000);
host.send({t: 'end'});
const fin = await wait(web, s => s.phase === 'final'); if (fin.final.teams.length !== 2) throw new Error('bad final');
host.close(); web.close();
console.log('majlis smoke ok');
