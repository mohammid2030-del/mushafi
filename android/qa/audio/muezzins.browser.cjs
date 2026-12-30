// The muezzins: one list in the web page, Java and Swift with a sound for each; the sectioned picker, preview, choice,
// copies that older versions can still read, languages and layout.
// Usage: node muezzins.browser.cjs [part] [langs] with the app served at BASE (default http://127.0.0.1:8765).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const BASE=process.env.BASE||'http://127.0.0.1:8765',SHOT=process.env.SHOT,root=path.join(__dirname,'../../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let bad=0;const ok=(name,pass,extra)=>{if(!pass)bad++;console.log((pass?'ok   ':'FAIL ')+name+(pass||extra===undefined?'':' '+JSON.stringify(extra)))};
let browser;
// A phone that behaves like the real ones: starting a clip first reports that the previous one stopped, a moment later.
const phone=()=>{let on=false;const later=f=>setTimeout(f,30);window.calls=[];window.AndroidReader={stopPrayerVoice(){calls.push('stop');later(()=>{if(on){on=false;window.onPrayerPreview?.(false)}})},previewPrayerVoice(v){calls.push(v);later(()=>{on=true;window.onPrayerPreview?.(true)})}};window.clipEnds=()=>{on=false;window.onPrayerPreview?.(false)}};
async function open(store={},size={width:393,height:851},native=true){
 const c=await browser.newContext({viewport:size}),p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
 await p.addInitScript(s=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiWelcomeVersion:'99',mushafiFirstTourPending:'0',appLanguage:'ar',...s})},store);
 await p.goto(BASE+'/index.html');await p.waitForFunction(()=>typeof openMuezzinSheet==='function'&&typeof prayerPortable==='function'&&chapters.length===114,null,{timeout:20000});
 if(native)await p.evaluate(phone);return p}
const parts={
 async lists(){
  const quoted=s=>[...s.matchAll(/"(\w+)"/g)].map(m=>m[1]),java=read('android/src/com/mushafi/app/PrayerSettings.java'),swift=read('ios/Shared/PrayerEngine.swift');
  const J=quoted(java.match(/VOICES=\{(.*?)\}/)[1]),N=java.match(/VOICE_NAMES=\{(.*?)\}/)[1].split(',').length,S=quoted(swift.match(/static let voices = \[([\s\S]*?)\]/)[1]);
  const p=await open(),W=await p.evaluate(()=>({voices:Object.keys(prayerVoices),placed:MUEZZIN_PLACES.flatMap(x=>x[3]),names:MUEZZIN_PLACES.flatMap(x=>x[3]).filter(v=>!prayerVoices[v]),seconds:Object.keys(MUEZZIN_SECONDS),photos:MUEZZIN_PHOTOS,heroes:MUEZZIN_PLACES.map(x=>x[0])}));
  ok(W.voices.length+' voices, same in the page, Java and Swift',W.voices.length===31&&W.voices.join()===J.join()&&J.join()===S.join()&&N===J.length,[J,S]);
  const m=W.voices.filter(v=>!['announce','silent'].includes(v));
  ok('each of the 29 muezzins is in one section',m.length===29&&W.placed.length===29&&new Set(W.placed).size===29&&!W.names.length);
  ok('a sound for each on Android and iPhone',m.every(v=>fs.existsSync(path.join(root,`android/res/raw/adhan_${v}.mp3`))&&fs.existsSync(path.join(root,`ios/Mushafi/Resources/Sounds/adhan_${v}.caf`))&&W.seconds.includes(v)));
  // CAF: 'desc' holds the rate, 'data' the samples; iPhone refuses a notification sound over 30 seconds.
  const caf=v=>{const b=fs.readFileSync(path.join(root,`ios/Mushafi/Resources/Sounds/adhan_${v}.caf`));let at=8,rate,frame,secs;while(at<b.length){const t=b.toString('latin1',at,at+4),n=Number(b.readBigInt64BE(at+4));if(t==='desc'){rate=b.readDoubleBE(at+12);frame=b.readUInt32BE(at+28)}if(t==='data'){secs=((n<0?b.length-at-12:n)-4)/frame/rate;break}at+=12+n}return secs};
  const secs=await Promise.all(m.map(async v=>[v,caf(v),await p.evaluate(v=>MUEZZIN_SECONDS[v],v)]));
  ok('every iPhone sound is under 30 seconds and as long as the ring says',secs.every(([,a,b])=>a>10&&a<30&&Math.abs(a-b)<.15),secs.filter(([,a,b])=>!(a<30)||Math.abs(a-b)>=.15));
  ok('every picture exists; three have none',Object.values(W.photos).concat(W.heroes).every(f=>fs.existsSync(path.join(root,'android/assets/images',f)))&&m.filter(v=>!W.photos[v]).sort().join()==='ghazi,omar,raml');
  await p.context().close()},
 async pick(){
  const p=await open({},{width:393,height:851}),state=()=>p.evaluate(()=>({play:[...document.querySelectorAll('.play[data-mz]')].map(e=>e.dataset.mz).join(),bar:document.querySelector('.mz-bar strong').textContent,ok:document.querySelector('.mz-ok').disabled,tab:document.querySelector('.mz-tabs [aria-selected=true]').textContent,last:calls.at(-1)}));
  await p.evaluate(()=>openMuezzinSheet());await p.waitForTimeout(500);let s=await state();
  ok('opens on the section of the current muezzin',s.tab==='قرّاء معروفون'&&s.ok&&s.bar==='مشاري العفاسي'&&await p.locator('.mz-one').count()===10,s);
  for(const [i,n] of [[0,6],[1,6],[2,1],[3,6],[4,10]]){await p.locator('.mz-tabs button').nth(i).click();await p.waitForTimeout(800);
   const r=await p.evaluate(async i=>{const h=document.querySelector('.mz-hero').getBoundingClientRect(),d=document.querySelectorAll('.mz-hero>div')[i].getBoundingClientRect();const im=[...document.querySelectorAll('.muezzin-sheet img')];return {n:document.querySelectorAll('.mz-one').length,near:Math.abs(d.left+d.width/2-h.left-h.width/2)<8,img:(await Promise.all(im.map(x=>x.decode().then(()=>1,()=>0)))).every(Boolean)}},i);
   ok('section '+(i+1)+': '+n+' muezzins, its photo in view, all pictures load',r.n===n&&r.near&&r.img,r);if(SHOT)await p.screenshot({path:`${SHOT}/s${i}.png`})}
  await p.evaluate(()=>{const h=document.querySelector('.mz-hero');h.scrollTo({left:0,behavior:'smooth'})});await p.waitForTimeout(1200);s=await state();ok('swiping the photos changes the section',s.tab==='الحرم المكي'&&await p.locator('.mz-one').count()===6,s);
  await p.click('[data-mz=mulla]');await p.waitForTimeout(150);s=await state();ok('a tap plays him',s.play==='mulla'&&s.last==='mulla'&&s.bar==='علي أحمد ملا'&&!s.ok,s);
  if(SHOT)await p.screenshot({path:SHOT+'/play.png'});
  await p.click('[data-mz=naif]');await p.waitForTimeout(200);s=await state();ok('another tap moves to the next one',s.play==='naif'&&s.last==='naif',s);
  await p.click('[data-mz=naif]');await p.waitForTimeout(150);s=await state();ok('tapping him again stops',s.play===''&&s.last==='stop',s);
  await p.click('[data-mz=naif]');await p.waitForTimeout(150);await p.evaluate(()=>clipEnds());s=await state();ok('the mark clears when the clip ends',s.play===''&&s.bar==='نايف فيده',s);
  await p.click('[data-mz=naif]');await p.waitForTimeout(150);await p.evaluate(()=>closeFeatureSheet());await p.waitForTimeout(150);ok('closing stops the sound',await p.evaluate(()=>calls.at(-1)==='stop'&&readPrayerData().settings.voice==='afasy'));
  await p.waitForTimeout(500);await p.evaluate(()=>openMuezzinSheet());await p.waitForTimeout(400);await p.locator('.mz-tabs button').first().click();await p.waitForTimeout(800);await p.click('[data-mz=hadrawi]');await p.click('.mz-ok');await p.waitForTimeout(500);
  ok('choosing saves and closes',await p.evaluate(()=>JSON.parse(localStorage.prayerSettings).voice==='hadrawi'&&!document.querySelector('.muezzin-sheet')&&calls.at(-1)==='stop'));
  await p.reload();await p.waitForFunction(()=>typeof prayerPortable==='function'&&chapters.length===114);await p.evaluate(phone);ok('kept after a restart',await p.evaluate(()=>readPrayerData(true).settings.voice)==='hadrawi');
  await p.evaluate(()=>openPrayerSettings('alerts'));await p.waitForTimeout(500);ok('prayer settings show him',(await p.locator('.ms2-mz').innerText()).includes('فاروق حضراوي'));if(SHOT)await p.locator('.ms2-mz').scrollIntoViewIfNeeded(),await p.screenshot({path:SHOT+'/settings.png'});
  await p.click('.ms2-mz');await p.waitForTimeout(500);await p.locator('.mz-extra[data-mz=silent]').click();await p.click('.mz-ok');await p.waitForTimeout(400);ok('no adhan sound can still be chosen, and settings follow',await p.evaluate(()=>readPrayerData(true).settings.voice)==='silent'&&(await p.locator('.ms2-mz').innerText()).includes('بدون صوت الأذان'));
  await p.focus('.ms2-mz');await p.keyboard.press('Enter');await p.waitForTimeout(500);await p.evaluate(()=>closeFeatureSheet());await p.waitForTimeout(400);ok('focus returns to the button',await p.evaluate(()=>document.activeElement?.classList.contains('ms2-mz')));
  ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async copies(){
  const p=await open({},undefined,false),r=await p.evaluate(()=>{const known=['afasy','nafees','mansour','mustafa','announce','silent'],out=[];
   for(const v of Object.keys(prayerVoices)){const s={...copyPrayerSettings(),voice:v};saveJSON('prayerSettings',s);prayerData=null;prayerReadAt=0;
    const file=buildBackup().data.prayerSettings,cloud=JSON.parse(cloudCapture()).data.prayerSettings,a=JSON.parse(file),b=JSON.parse(cloud),back=x=>JSON.parse(parseBackup({format:'mushafi-backup',version:1,data:{prayerSettings:x}}).prayerSettings);
    out.push([v,known.includes(a.voice)&&known.includes(b.voice),back(file).voice===v&&back(cloud).voice===v,!('muezzin' in back(cloud))&&(known.includes(v)?!('muezzin' in a):a.muezzin===v),JSON.parse(localStorage.prayerSettings).voice===v]);
    cloudApply(cloudCapture());if(readPrayerData(true).settings.voice!==v)out.push([v,'lost on sync']);if(cloudCapture()!==cloudBaseline)out.push([v,'account copy not steady'])}return out});
  ok('copies for the account and the backup file: readable by 3.1.75, choice kept, steady',r.length===31&&r.every(x=>x.slice(1).every(y=>y===true)),r.filter(x=>x.slice(1).some(y=>y!==true)));
  const odd=await p.evaluate(()=>{const s=copyPrayerSettings(),t=o=>{try{return JSON.parse(parseBackup({format:'mushafi-backup',version:1,data:{prayerSettings:JSON.stringify({...s,...o})}}).prayerSettings).voice}catch(e){return 'refused'}};return [t({voice:'afasy',muezzin:'__proto__'}),t({voice:'afasy',muezzin:'someone'}),t({voice:'someone'}),t({voice:'nafees',muezzin:'mulla'}),t({voice:'ali_mulla'})]});
  ok('unknown names are ignored or refused; a later choice on an old phone wins',odd.join()==='afasy,afasy,refused,nafees,afasy',odd);
  ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async welcome(){
  const c=await browser.newContext({viewport:{width:393,height:851}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  await p.goto(BASE+'/index.html');await p.waitForFunction(()=>document.querySelector('#wv2 .wv-voices'),null,{timeout:20000});
  const n=await p.evaluate(()=>[document.querySelectorAll('#wv2 .wv-vc').length,document.querySelectorAll('#wv2 .wv-vc .av :is(img,svg)').length]);ok('first run offers the short list, each with a picture',n[0]===6&&n[1]===6&&!errors.length,[n,errors]);await c.close()},
 async languages(){
  const langs=(process.argv[3]||'en,ur,bn,tr,fr,am,ru,ar').split(',');
  await Promise.all(langs.map(async lang=>{for(const [width,big,dark] of [[320,false,false],[320,true,false],[390,false,true]]){
   const p=await open({appLanguage:lang,themeMode:dark?'dark':'light',...(big?{uiTextSize:'large'}:{})},{width,height:760});if(big)await p.evaluate(()=>document.documentElement.classList.add('ts-l'));
   await p.waitForFunction(l=>l==='ar'||Object.keys(uiExact).length,lang);await p.evaluate(()=>openMuezzinSheet());await p.waitForTimeout(400);const all=[];await p.addStyleTag({content:'#tk-all,.tk-ov{display:none!important}'});
   for(let i=0;i<5;i++){await p.locator('.mz-tabs button').nth(i).click();await p.waitForTimeout(700);
    all.push(...await p.evaluate(([ar,ur])=>{const out=[],box=e=>e.getBoundingClientRect(),sheet=document.querySelector('.muezzin-sheet'),S=box(sheet);
     for(const e of sheet.querySelectorAll('.mz-n,.mz-tabs button,.mz-ok,.mz-bar strong,.mz-hero p')){const r=box(e);if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')out.push('cut:'+e.textContent);if(!e.closest('.mz-hero,.mz-tabs')&&(r.left<S.left-1||r.right>S.right+1))out.push('out:'+e.textContent);if(!ar&&!ur&&/[ء-ي]/.test(e.textContent))out.push('arabic:'+e.textContent)}
     if(!ar&&!ur&&/[ء-ي]/.test(sheet.innerText))out.push('arabic somewhere:'+sheet.innerText.match(/.*[ء-ي].*/)[0]);
     const g=[...sheet.querySelectorAll('.mz-one')];g.forEach((a,k)=>g.slice(k+1).forEach(b=>{const x=box(a),y=box(b);if(x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1)out.push('overlap:'+a.innerText)}));
     const bar=box(sheet.querySelector('.mz-bar'));if(bar.bottom>innerHeight+1||bar.height<40)out.push('bar');const C=box(sheet.querySelector('#sheet-content'));if(sheet.scrollLeft||sheet.querySelector('#sheet-content').scrollLeft||sheet.querySelector('.mz-scroll').scrollLeft)out.push('shifted sideways');for(const e of sheet.querySelectorAll('.mz-note,.mz-ring,.mz-extra,.mz-bar-face,.mz-ok')){const r=box(e);if(r.left<C.left+8||r.right>C.right-8)out.push('edge:'+e.className)}if(document.documentElement.scrollWidth>innerWidth+1||sheet.querySelector('.mz-scroll').scrollWidth>sheet.querySelector('.mz-scroll').clientWidth+1)out.push('wide');return out},[lang==='ar',lang==='ur']))
    if(SHOT&&i===(lang==='ru'?0:3))await p.screenshot({path:`${SHOT}/${lang}-${width}${big?'-big':''}${dark?'-dark':''}.png`})}
   await p.click('.mz-credits');if(lang!=='ar'&&lang!=='ur'&&await p.evaluate(()=>/[ء-ي]/.test(document.querySelector('.mz-credit-text').textContent)))all.push('credits');
   ok(`${lang} ${width}${big?' large text':''}${dark?' dark':''}`,!all.length&&!p.errors.length,[[...new Set(all)].slice(0,5),p.errors]);await p.context().close()}}))}
};
(async()=>{const only=process.argv[2];browser=await chromium.launch();try{for(const [k,f] of Object.entries(parts))if(!only||only===k){console.log('# '+k);await f()}}catch(e){bad++;console.log('FAIL',e.message)}finally{await browser.close()}console.log(bad?bad+' FAILED':'PASS');process.exit(bad?1:0)})();
