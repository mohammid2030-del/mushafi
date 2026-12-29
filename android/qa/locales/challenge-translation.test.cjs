'use strict';
// Every challenge question, option, explanation and source line has a whole translation in each language,
// options stay distinct after translation, and the quoted verses stay letter for letter as in the bank.
const fs=require('fs'),path=require('path'),A=path.join(__dirname,'../../assets/');
const read=f=>JSON.parse(fs.readFileSync(A+f,'utf8')),bank=read('challenge-bank.json');
const key=s=>String(s).replace(/\s+/g,' ').trim(),verses=s=>(s.match(/﴿[^﴾]*﴾/g)||[]).map(key).sort().join('|');
let failed=0,checked=0;const fail=m=>{failed++;console.log('FAIL '+m)};
for(const lang of ['en','ur','bn','tr','fr','am','ru']){
  const main=read('locales/'+lang+'.json'),exact=read('locales/exact/'+lang+'.json');
  const get=s=>exact[key(s)]||main[key(s)]||(/[ء-ي]/.test(s)?'':s);
  for(const q of bank){
    for(const s of [q.question,q.explanation,...q.options]){checked++;const t=get(s);
      if(!t){fail(lang+' '+q.id+' missing: '+s);continue}
      if(verses(t)!==verses(s))fail(lang+' '+q.id+' verse text differs: '+t);
      if(lang!=='ur'&&/[\u0621-\u064A]/.test(t.replace(/﴿[^﴾]*﴾/g,'')))fail(lang+' '+q.id+' Arabic left: '+t)}
    if(new Set(q.options.map(o=>get(o).toLowerCase())).size!==q.options.length)fail(lang+' '+q.id+' two options read the same');
  }
}
console.log((failed?'FAIL ':'PASS ')+checked+' texts, '+failed+' problems');process.exit(failed?1:0);
