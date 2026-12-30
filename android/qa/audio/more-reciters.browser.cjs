// The whole-surah reciters: lists, partial recordings, choice kept on the device, sync safety, languages and layout.
// Usage: node more-reciters.browser.cjs [part] with the app served at BASE (default http://127.0.0.1:8765).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const BASE=process.env.BASE||'http://127.0.0.1:8765',SHOT=process.env.SHOT,assets=path.join(__dirname,'../../assets');
const more=JSON.parse(fs.readFileSync(path.join(assets,'surah-audio-more.json'),'utf8')),ids=Object.keys(more).map(Number);
let bad=0;const ok=(name,pass,extra)=>{if(!pass)bad++;console.log((pass?'ok   ':'FAIL ')+name+(pass||extra===undefined?'':' '+JSON.stringify(extra)))};
let browser;
async function open(store={},size={width:393,height:851}){
 const c=await browser.newContext({viewport:size}),p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
 await p.addInitScript(s=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiWelcomeVersion:'99',...s})},store);
 await p.goto(BASE+'/index.html');await p.waitForFunction(()=>typeof surahCatalog!=='undefined'&&Object.keys(surahCatalog).length>=25,null,{timeout:20000});return p}
const parts={
 async lists(){
  const p=await open();
  ok('15 more reciters after the first ten',await p.evaluate(()=>surahReaderList().length===25&&surahReaderList().slice(0,10).every(id=>audioReaderOrder.includes(id))));
  ok('verse reciters unchanged',await p.evaluate(()=>audioReaderOrder.length===10&&surahOnlyReaders.every(id=>!audioIndex[id])));
  await p.evaluate(()=>recitationHub());ok('player shows them all',await p.locator('.pv-reader').count()===25);
  ok('each without a photo has initials',await p.locator('.pv-reader .reciter-mono').count()===25-await p.evaluate(()=>Object.keys(surahReaderPortraits).length)&&await p.evaluate(()=>Promise.all([...document.querySelectorAll('.pv-reader img')].map(i=>{i.loading='eager';return i.decode().then(()=>true,()=>false)})).then(a=>a.length>=14&&a.every(Boolean))));
  if(SHOT){await p.locator('.pv-readers').scrollIntoViewIfNeeded();await p.waitForTimeout(500);await p.screenshot({path:SHOT+'/player.png'})}
  await p.evaluate(()=>openHomeRecitation('readers'));ok('reciters page shows them all',await p.locator('.rv-rd').count()===25);
  await p.fill('.rv-readers-p input','الدوسري');ok('search finds a new reciter',await p.locator('.rv-rd').count()===1);
  await p.fill('.rv-readers-p input','');if(SHOT){await p.evaluate(()=>document.querySelector('[data-home-reader="2107"]').scrollIntoView());await p.waitForTimeout(700);await p.screenshot({path:SHOT+'/readers.png'})}
  await p.click('.rv-credits');await p.waitForTimeout(500);ok('photo credits open above the list',await p.evaluate(()=>{const n=[...document.querySelectorAll('.small-note')].find(e=>e.textContent.includes('MAL MALDIVE'));if(!n)return false;n.scrollIntoView();const b=n.getBoundingClientRect(),t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return n.contains(t)}));if(SHOT)await p.screenshot({path:SHOT+'/credits.png'});await p.evaluate(()=>closeFeatureSheet());
  await p.click('[data-home-reader="2092"]');ok('all 114 surahs',await p.locator('.rv-row').count()===114);
  ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async partial(){
  // every offered reciter is complete; surahs are taken away here to prove a gap could never stop or mislead the player
  const p=await open();await p.evaluate(()=>{for(const c of [2,36,67,114])delete surahCatalog[2107].chapters[c];for(const c of [3,4,5,18])delete surahCatalog[2092].chapters[c]});
  const r=await p.evaluate(ids=>ids.map(id=>{const own=Object.keys(surahCatalog[id].chapters).map(Number),walk=[];let c=own[0];while(c){walk.push(c);c=surahStep(id,c,1)}const back=[];c=own.at(-1);while(c){back.unshift(c);c=surahStep(id,c,-1)}
   const auto=[];let k=own[0]+':'+chapters[own[0]-1].verses_count;while(k){const n=+k.split(':')[0];auto.push(n);const next=recitationNextKey(n+':'+chapters[n-1].verses_count,'continuous',Math.random,x=>!!fullSurahEntry(id,x));k=next}
   let random=true;for(let i=0;i<300;i++)random=random&&own.includes(+recitationNextKey(own[0]+':'+chapters[own[0]-1].verses_count,'random',Math.random,x=>!!fullSurahEntry(id,x)).split(':')[0]);
   return [id,walk.join()===own.join(),back.join()===own.join(),auto.join()===own.join(),random]}),ids);
  ok('next, previous, continuous and random stay on recorded surahs',r.every(x=>x.slice(1).every(Boolean)),r.filter(x=>!x.slice(1).every(Boolean)));
  ok('full reciters still end at An-Nas',await p.evaluate(()=>recitationNextKey('114:6','continuous')===null&&recitationNextKey('1:7','continuous')==='2:1'));
  ok('suggested surah gets a reciter who has it',await p.evaluate(()=>{surahReader=2107;const a=surahReaderWith(2),b=[18,36,67].map(surahReaderWith);return a!==2107&&!!fullSurahEntry(a,2)&&b.every((r,i)=>fullSurahEntry(r,[18,36,67][i]))}));
  await p.evaluate(()=>{surahReader=2107;openHomeRecitation('chapters');homeRecitationSession.reader=2107;homeRecitationSession.chapter=1;renderHomeRecitation('mode')});
  await p.click('[data-step="1"]');await p.waitForTimeout(500);ok('from Al-Fatihah to Aal Imran when Al-Baqarah is missing',await p.evaluate(()=>homeRecitationSession.chapter)===3);
  ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async choice(){
  const p=await open({surahReader:'133'});
  await p.evaluate(()=>rhOpenReader(2092));let s=await p.evaluate(()=>[localStorage.surahReader,localStorage.surahReaderHere,JSON.parse(cloudCapture()).data.surahReader,JSON.stringify(buildBackup()).includes('2092'),surahReader]);
  ok('new choice stays on this device and out of sync',s[0]==='133'&&s[1]==='2092'&&s[2]==='133'&&!s[3]&&s[4]===2092,s);
  await p.reload();await p.waitForFunction(()=>surahCatalog[2092]);ok('kept after reopening',await p.evaluate(()=>surahReader)===2092);
  await p.evaluate(()=>cloudRefreshRuntime());ok('a sync does not undo it',await p.evaluate(()=>surahReader)===2092);
  await p.evaluate(()=>rhOpenReader(7));s=await p.evaluate(()=>[localStorage.surahReader,localStorage.surahReaderHere??null,surahReader]);ok('back to a main reciter',s[0]==='7'&&s[1]===null&&s[2]===7,s);
  await p.evaluate(()=>{startFullSurah(2069,1,'mushaf')});ok('without sure timings a surah is for listening only',await p.evaluate(()=>!surahHasVerseTimings(2069,1)&&localStorage.surahViewMode!=='mushaf'));
  ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async data(){
  const quran=fs.readFileSync(path.join(assets,'quran.js'),'utf8'),ch=JSON.parse(quran.slice(quran.indexOf('[')).replace(/;\s*$/,''));let n=0,timed=0;const wrong=[];
  for(const id of ids)for(const [c,t] of Object.entries(more[id].chapters)){n++;const v=ch[c-1].verses_count,T=t.timings;if(t.verseTimingVerified)timed++;
   if(!/^https:\/\/cdn\.mp3quran\.net\/audio\/[a-z-]+\/r1\/\d{3}\.mp3$/.test(t.url)||+t.url.slice(-7,-4)!==+c||t.verseCount!==v||!(t.duration>3000)||(t.verseTimingVerified?T.length!==v||T.some((x,i)=>x[0]!==i+1||x[2]<=x[1]||(i&&x[1]<T[i-1][1]))||T.at(-1)[2]>t.duration+350:T.length))wrong.push(id+':'+c)}
  ok(n+' recordings, '+timed+' with verses, all well formed',n===15*114&&ids.every(i=>Object.keys(more[i].chapters).length===114)&&!wrong.length,wrong.slice(0,9));
  const names=JSON.parse(fs.readFileSync(path.join(assets,'locales/en.json'),'utf8'));ok('names translated',ids.every(i=>names[more[i].name]&&names[more[i].style]));
  ok('no verse reciter id reused',new Set(ids).size===15&&ids.every(i=>i>2000))},
 async languages(){
  for(const lang of (process.argv[3]||'en,ur,bn,tr,fr,am,ru,ar').split(','))for(const width of [320,393]){
   const p=await open({appLanguage:lang,mushafiFirstTourPending:'0'},{width,height:760});
   await p.evaluate(()=>openHomeRecitation('readers'));await p.waitForTimeout(500);
   const r=await p.evaluate(()=>{const box=e=>e.getBoundingClientRect(),cards=[...document.querySelectorAll('.rv-rd')],over=cards.filter(e=>[...e.querySelectorAll('b,small')].some(t=>t.scrollWidth>t.clientWidth+1)).map(e=>e.innerText),touch=cards.filter((e,i)=>{const n=cards[i+1];if(!n||Math.abs(box(e).top-box(n).top)>2)return false;const x=box(e.querySelector('.rv-rf')),y=box(n.querySelector('.rv-rf'));return x.left<y.right&&y.left<x.right}).length,names=[...document.querySelectorAll('.rv-rd b')].map(e=>e.textContent);return {over:over.slice(0,4),touch,first:names[10],wide:document.documentElement.scrollWidth>innerWidth+1}});
   ok(lang+' '+width+' '+r.first,!r.over.length&&!r.touch&&!r.wide&&(lang==='ar')===(r.first==='ياسر الدوسري'),r);
   if(SHOT&&width===320&&lang==='ru'){await p.evaluate(()=>document.querySelector('[data-home-reader="2012"]').scrollIntoView());await p.waitForTimeout(600);await p.screenshot({path:SHOT+'/ru.png'})}
   await p.context().close()}}
};
(async()=>{const only=process.argv[2];browser=await chromium.launch();try{for(const [k,f] of Object.entries(parts))if(!only||only===k){console.log('# '+k);await f()}}catch(e){bad++;console.log('FAIL',e.message)}finally{await browser.close()}console.log(bad?bad+' FAILED':'PASS');process.exit(bad?1:0)})();
