// Release safety of the challenge service, without touching Cloudflare:
// 1. ops/d1-guard.mjs against a fake Cloudflare API: it stops when the production database is missing, duplicated or
//    has another id, never sends anything but GET (never creates a database), and passes only on an exact match.
// 2. The workflows: no deploy or migration from a push, a deploy needs main + the typed confirmation + the D1 guard,
//    no automatic database creation, android-test is never deleted, publish-apk never runs on its own.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';

const ID = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b', OTHER = '11111111-2222-4333-8444-555555555555';
let databases = [], methods = [];
const server = http.createServer((req, res) => {
  methods.push(req.method + ' ' + req.url.split('?')[0]);
  res.setHeader('content-type', 'application/json');
  if (req.method === 'GET' && /\/accounts\/acc\/d1\/database$/.test(req.url.split('?')[0])) return res.end(JSON.stringify({success: true, result: databases}));
  res.statusCode = 405; res.end(JSON.stringify({success: false, errors: [{code: 1, message: 'not allowed in test'}]}));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const run = (expected, extra) => new Promise(resolve => import('node:child_process').then(({spawn}) => {
  const p = spawn(process.execPath, ['ops/d1-guard.mjs'], {env: {...process.env, CF_API_BASE: base, CLOUDFLARE_API_TOKEN: 'test-token', CLOUDFLARE_ACCOUNT_ID: 'acc', EXPECTED_D1_ID: expected, GITHUB_OUTPUT: '', ...extra}});
  let text = ''; p.stdout.on('data', d => text += d); p.stderr.on('data', d => text += d); p.on('close', code => resolve({code, text}));
}));

databases = []; let r = await run(ID); assert.equal(r.code, 1); assert.match(r.text, /no database named "mushafi-challenge".*Nothing was created/);
databases = [{name: 'mushafi-challenge', uuid: ID}, {name: 'mushafi-challenge', uuid: OTHER}]; r = await run(ID); assert.equal(r.code, 1); assert.match(r.text, /2 databases/);
databases = [{name: 'mushafi-challenge', uuid: OTHER}]; r = await run(ID); assert.equal(r.code, 1); assert.match(r.text, /not the confirmed/);
databases = [{name: 'mushafi-challenge-copy', uuid: ID}]; r = await run(ID); assert.equal(r.code, 1, 'a similar name is not the database');
databases = [{name: 'mushafi-challenge', uuid: ID}]; r = await run(''); assert.equal(r.code, 1); assert.match(r.text, /expected_d1_id is required/);
r = await run('not-an-id'); assert.equal(r.code, 1);
r = await run(ID, {CLOUDFLARE_API_TOKEN: ''}); assert.equal(r.code, 1);
r = await run(ID.toUpperCase()); assert.equal(r.code, 0, r.text); assert.match(r.text, new RegExp(ID));
assert.ok(!r.text.includes('test-token'), 'the token is never printed');
assert.equal(methods.length, 5, 'one read per case that gets past the input checks'); assert.ok(methods.every(m => m.startsWith('GET ')), 'the guard only reads: ' + methods.join(', '));
server.close();
console.log('PASS d1-guard: stops on missing, duplicated, other-id or similar-name databases and on missing input; only reads; passes on an exact match');

// ---------- the workflows (read as text from the repository)
const wf = f => fs.readFileSync('../../../.github/workflows/' + f, 'utf8');
const job = (src, name) => { const m = src.match(new RegExp('\\n  ' + name + ':\\n([\\s\\S]*?)(?=\\n  [a-z][\\w-]*:\\n|$)')); assert.ok(m, 'job ' + name); return m[1]; };
{ const w = wf('challenge-worker.yml'), deploy = job(w, 'deploy'), test = job(w, 'test');
  assert.match(deploy, /if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main' && inputs\.confirm == 'deploy-production'/);
  assert.ok(!/wrangler@4 deploy\b|migrations apply|d1\/database/.test(test), 'the push job neither deploys nor migrates');
  assert.ok(!/-X POST|--data|d1 create/.test(w), 'no database is ever created');
  assert.ok(deploy.indexOf('ops/d1-guard.mjs') < deploy.indexOf('migrations list') && deploy.indexOf('migrations list') < deploy.indexOf('wrangler@4 deploy |'), 'guard, then migrations check, then deploy');
  assert.match(deploy, /APPLY" != "true" \]; then .*exit 1/, 'pending migrations stop the deploy unless ticked');
  assert.match(deploy, /deployments list/); assert.match(deploy, /time-travel info/);
  assert.match(test, /test-retired-bank\.mjs/); }
{ const a = wf('android.yml'); assert.ok(!/release delete android-test\b/.test(a), 'android.yml never deletes the android-test release');
  assert.ok(!/select\(\.draft and \.name == "android-test"\)/.test(a) || /android-test-draft/.test(a)); }
{ const p = wf('publish-apk.yml'); assert.ok(!/^\s*workflow_run:/m.test(p), 'publish-apk runs only by hand'); assert.match(p, /workflow_dispatch/); }
{ const b = wf('challenge-d1-backup.yml');
  assert.ok(!/\n\s+push:|\n\s+schedule:|workflow_run/.test(b), 'backups run only by hand');
  assert.match(b, /ops\/d1-guard\.mjs/); assert.match(b, /BACKUP_PASSPHRASE/); assert.match(b, /openssl enc -aes-256-cbc -pbkdf2/);
  assert.ok(!/--remote --command "(INSERT|UPDATE|DELETE|DROP|CREATE)/i.test(b) && !/migrations apply|time-travel restore|wrangler@4 deploy\b/.test(b), 'the backup never writes to production');
  assert.ok(b.indexOf('openssl enc') < b.indexOf('upload-artifact'), 'only the encrypted file is uploaded');
  assert.ok(!/path: .*\.sql\b/.test(b), 'the plain export is never uploaded'); }
console.log('PASS workflows: deploy only by hand on main with confirmation and D1 guard, no database creation, android-test kept, publish-apk manual, backup encrypted and read-only');
