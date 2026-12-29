// Finds the production D1 database of «تحدي مصحفي» and stops unless it is exactly the expected one.
// Never creates, renames or writes anything: it only reads the list of databases. Prints the id, never a secret.
// Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, EXPECTED_D1_ID (the id the person confirmed), D1_NAME (default
// mushafi-challenge), CF_API_BASE (tests only). Exit 0 and prints the id when it matches; exit 1 otherwise.
const NAME = process.env.D1_NAME || 'mushafi-challenge';
const BASE = process.env.CF_API_BASE || 'https://api.cloudflare.com/client/v4';
const T = process.env.CLOUDFLARE_API_TOKEN || '', A = process.env.CLOUDFLARE_ACCOUNT_ID || '', EXPECTED = (process.env.EXPECTED_D1_ID || '').trim().toLowerCase();
const fail = m => { console.log('::error::' + m); process.exit(1); };
if (!T || !A) fail('Cloudflare credentials are missing');
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(EXPECTED)) fail('expected_d1_id is required: the id of the production database "' + NAME + '" (Cloudflare → D1 → ' + NAME + ')');
let r;
try { r = await (await fetch(`${BASE}/accounts/${A}/d1/database?name=${encodeURIComponent(NAME)}&per_page=100`, {headers: {authorization: 'Bearer ' + T}})).json(); }
catch (e) { fail('could not read the D1 list: ' + e.message); }
if (!r || !r.success) fail('the token cannot read D1 (Account → D1 → Read is needed): ' + ((r && r.errors) || []).map(e => e.code + ' ' + e.message).join('; '));
const same = (r.result || []).filter(d => d.name === NAME);
if (same.length === 0) fail(`no database named "${NAME}" in this account: stopping. Nothing was created; check the account and the name.`);
if (same.length > 1) fail(`${same.length} databases are named "${NAME}": stopping, pick the right one by hand.`);
if (same[0].uuid.toLowerCase() !== EXPECTED) fail(`the database named "${NAME}" is ${same[0].uuid}, not the confirmed ${EXPECTED}: stopping.`);
console.log(`D1 "${NAME}" = ${same[0].uuid} (matches the confirmed id)`);
if (process.env.GITHUB_OUTPUT) (await import('node:fs')).appendFileSync(process.env.GITHUB_OUTPUT, `id=${same[0].uuid}\n`);
