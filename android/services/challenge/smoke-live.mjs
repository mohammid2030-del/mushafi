// Live smoke test against a deployed worker: two players, a friends room, a whole match over real WebSockets.
const base = process.argv[2]; if (!base) throw new Error('usage: node smoke-live.mjs wss://host');
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
function player(url, name, avatar) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url), p = {ws, states: [], reacts: 0, send: m => ws.send(JSON.stringify(m))};
    ws.onopen = () => { p.send({t: 'hello', key: key(), name, avatar}); resolve(p); };
    ws.onerror = e => reject(new Error(name + ' socket error ' + (e.message || '')));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'state') { p.states.push(m); p.onstate?.(m); } if (m.t === 'react') p.reacts++; if (m.t === 'error') reject(new Error(name + ': ' + m.text)); };
  });
}
const wait = (p, fn, ms = 30000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout waiting')), ms); const chk = s => { if (fn(s)) { clearTimeout(t); p.onstate = null; res(s); } }; const last = p.states.at(-1); if (last && fn(last)) { clearTimeout(t); return res(last); } p.onstate = chk; });
const t0 = Date.now();
const a = await player(base + '/v2/live?mode=create', 'Smoke A', 'b-cap');
const lobby = await wait(a, s => s.phase === 'lobby');
console.log('room', lobby.code, 'created in', Date.now() - t0, 'ms');
const b = await player(base + '/v2/live?mode=join&code=' + lobby.code, 'Smoke B', 'g-teal');
await wait(a, s => s.players.length === 2);
a.send({t: 'start'});
for (let qi = 0; qi < 10; qi++) {
  const sa = await wait(a, s => s.phase === 'question' && s.q.index === qi);
  await new Promise(r => setTimeout(r, Math.max(0, sa.q.at - sa.now) + 200));
  a.send({t: 'answer', qi, option: 0}); b.send({t: 'answer', qi, option: 1});
  const r = await wait(a, s => s.phase === 'reveal' && s.q.index === qi, 20000);
  if (r.reveal.counts.reduce((x, y) => x + y) !== 2) throw new Error('both answers should count');
  if (qi === 0) b.send({t: 'react', r: 0});
}
const fin = await wait(a, s => s.phase === 'final', 20000);
if (fin.final.review.length !== 10 || fin.players.length !== 2) throw new Error('bad final');
if (!a.reacts) throw new Error('reaction not relayed');
console.log('PASS live smoke: match finished in', Math.round((Date.now() - t0) / 1000), 's; scores', fin.players.map(p => p.name + ' ' + p.score).join(', '));
a.ws.close(); b.ws.close(); process.exit(0);
