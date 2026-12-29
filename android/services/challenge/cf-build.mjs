// Builds the Cloudflare Workers bundle (cf/index.js): inlines the question bank once, adds the live-match
// module (its Durable Object classes stay exported) and keeps only the default export of the v1 API.
import fs from 'node:fs';
const imp = "import bank from './bank.json' with {type:'json'};";
// The earlier bank stays in the bundle for lookups by id (stored daily sets, rooms, reviews); new rounds never pick from it.
const retiredLine = /^import bankRetired from '\.\/bank-retired\.json' with \{type:'json'\};.*$/m;
// CHALLENGE_ACTIVE_BANK=retired builds the rollback bundle: rounds are picked from the earlier bank again, and the
// current bank stays available for lookups, so rounds and days that already use current ids keep working.
const ACTIVE = process.env.CHALLENGE_ACTIVE_BANK || 'current';
if (!['current', 'retired'].includes(ACTIVE)) throw new Error('CHALLENGE_ACTIVE_BANK must be current or retired');
const current = fs.readFileSync('worker/bank.json', 'utf8'), retired = fs.readFileSync('worker/bank-retired.json', 'utf8');
for (const [name, b] of [['bank.json', current], ['bank-retired.json', retired]]) { const ids = JSON.parse(b).map(q => q.id); if (!ids.length || new Set(ids).size !== ids.length) throw new Error(name + ': empty or duplicate ids'); }
let api = fs.readFileSync('worker/index.js', 'utf8'), live = fs.readFileSync('worker/live.js', 'utf8'), daily = fs.readFileSync('worker/daily.js', 'utf8');
let majlis = fs.readFileSync('worker/majlis.js', 'utf8'), majlisWeb = fs.readFileSync('worker/majlis-web.js', 'utf8');
for (const [name, src] of [['index', api], ['live', live], ['majlis', majlis], ['daily', daily]]) if (!src.includes(imp) || !retiredLine.test(src)) throw new Error('bank imports not found in ' + name);
[api, live, daily] = [api, live, daily].map(x => x.replace(retiredLine, ''));
api = api.replace(imp, '').replace("import {handleLive} from './live.js';", '').replace("export {LiveRoom,Matchmaker} from './live.js';", '').replace("export {MajlisRoom} from './majlis.js';", '');
api = api.replace(/^export (async function|function|const|let) /gm, '$1 ');
if (/^export (?!default)/m.test(api)) throw new Error('unexpected named export');
daily = daily.replace(imp, '').replace(/^export (async function|function|const|let) /gm, '$1 ');
if (/^export /m.test(daily)) throw new Error('unexpected export in daily.js');
// «وضع المجلس» gets a nested scope: it sees the live helpers (cleanName, json…) without clashing with them.
const strip = src => src.replace(/^import .*$/gm, '').replace(/^export (async function|function|const|let|class) /gm, '$1 ');
majlis = strip(majlisWeb) + '\n' + strip(majlis);
if (/^export /m.test(majlis)) throw new Error('unexpected export in majlis.js');
live = daily + '\n' + live.replace("import {handleMajlis} from './majlis.js';", '').replace("import {handleDaily} from './daily.js';", '').replace(imp, '').replace(/^export (async function|function|const|let|class) /gm, '$1 ');
if (/^export /m.test(live)) throw new Error('unexpected export in live.js');
live += '\nconst {MajlisRoom,handleMajlis}=(()=>{\n' + majlis + '\nreturn {MajlisRoom,handleMajlis};})();';
// The live module gets its own scope so its helpers never clash with the v1 API's.
const src = 'const bank=' + (ACTIVE === 'current' ? current : retired) + ';\nconst bankRetired=' + (ACTIVE === 'current' ? retired : current) + ';\nconst {LiveRoom,Matchmaker,MajlisRoom,handleLive}=(()=>{\n' + live + '\nreturn {LiveRoom,Matchmaker,MajlisRoom,handleLive};})();\nexport {LiveRoom,Matchmaker,MajlisRoom};\n' + api;
fs.mkdirSync('cf', { recursive: true });
fs.writeFileSync('cf/index.js', src);
console.log('cf/index.js', src.length, 'bytes, rounds picked from the', ACTIVE, 'bank');
