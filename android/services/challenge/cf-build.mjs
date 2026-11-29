// Builds the Cloudflare Workers bundle (cf/index.js): inlines the question bank once, adds the live-match
// module (its Durable Object classes stay exported) and keeps only the default export of the v1 API.
import fs from 'node:fs';
const imp = "import bank from './bank.json' with {type:'json'};";
let api = fs.readFileSync('worker/index.js', 'utf8'), live = fs.readFileSync('worker/live.js', 'utf8'), daily = fs.readFileSync('worker/daily.js', 'utf8');
for (const [name, src] of [['index', api], ['live', live]]) if (!src.includes(imp)) throw new Error('bank import not found in ' + name);
api = api.replace(imp, '').replace("import {handleLive} from './live.js';", '').replace("export {LiveRoom,Matchmaker} from './live.js';", '');
api = api.replace(/^export (async function|function|const|let) /gm, '$1 ');
if (/^export (?!default)/m.test(api)) throw new Error('unexpected named export');
daily = daily.replace(imp, '').replace(/^export (async function|function|const|let) /gm, '$1 ');
if (/^export /m.test(daily)) throw new Error('unexpected export in daily.js');
live = daily + '\n' + live.replace("import {handleDaily} from './daily.js';", '').replace(imp, '').replace(/^export (async function|function|const|let|class) /gm, '$1 ');
if (/^export /m.test(live)) throw new Error('unexpected export in live.js');
// The live module gets its own scope so its helpers never clash with the v1 API's.
const src = 'const bank=' + fs.readFileSync('worker/bank.json', 'utf8') + ';\nconst {LiveRoom,Matchmaker,handleLive}=(()=>{\n' + live + '\nreturn {LiveRoom,Matchmaker,handleLive};})();\nexport {LiveRoom,Matchmaker};\n' + api;
fs.mkdirSync('cf', { recursive: true });
fs.writeFileSync('cf/index.js', src);
console.log('cf/index.js', src.length, 'bytes');
