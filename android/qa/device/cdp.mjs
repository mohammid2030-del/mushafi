// Runs one JavaScript expression in the app's WebView through the DevTools port forwarded to 127.0.0.1:9222
// (emulator tests only; system images built as userdebug expose WebView debugging). Prints the value as JSON text.
const expr = process.argv[2];
const timer = setTimeout(() => { console.error('cdp: timeout'); process.exit(2); }, 30000);
const list = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = list.find(t => t.type === 'page' && /index\.html/.test(t.url)) || list.find(t => t.type === 'page');
if (!page) { console.error('cdp: no page ' + JSON.stringify(list)); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id !== 1) return;
  clearTimeout(timer);
  const r = m.result || {};
  if (r.exceptionDetails) { console.error('cdp: ' + JSON.stringify(r.exceptionDetails).slice(0, 500)); process.exit(1); }
  const v = r.result ? r.result.value : undefined;
  console.log(typeof v === 'string' ? v : JSON.stringify(v));
  ws.close(); process.exit(0);
};
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
