// The daily challenge's answer screen speaks the app's language, as the question before it does: choices, explanation, source.
// Every question of the bank in every language. Needs android/assets on http://127.0.0.1:8765. LANGS=en,fr limits it; SHOTS=folder saves pictures.
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x)?.slice(0,900))};const errors=[];
(async()=>{const browser=await chromium.launch();
 const run=async lang=>{const page=await(await browser.newContext({viewport:{width:360,height:780},reducedMotion:'reduce'})).newPage();page.on('pageerror',e=>errors.push(lang+' '+e.message));
  await page.route('**/v2/**',r=>r.fulfill({json:{name:'أنا',avatar:'guest',id:'me'}}));
  await page.addInitScript(l=>{if(!localStorage.appLanguage)Object.assign(localStorage,{appLanguage:l,mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',chSound:'off',tkSettings:'{"auto":false}'})},lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);
  const r=await page.evaluate(async lang=>{
   await challengeLoad();await challengeHome();const bad=[],arabic=/[\u0621-\u064a]/;let kept=0;const wait=()=>new Promise(r=>setTimeout(r,0));
   window.__reveal=async(q,index=0)=>{lvD={players:3,q:{index,total:10,text:q.question,category:q.category,options:q.options,ms:30000,left:30000,read:0},score:0,streak:0,picked:q.correct,epoch:challengeViewEpoch};lvDailyReveal({correct:q.correct,mine:q.correct,counts:[1,0,2,0],gain:180,explanation:q.explanation,source:q.source?.proofs?.[0]?.label||'مصدر',ms:2000,rank:2,total:3,score:180,streak:1});for(let i=0;i<4;i++)await wait()};
   for(const q of challengeBank){await __reveal(q);const box=document.querySelector('.lv-reveal'),opts=[...box.querySelectorAll('.lv-otext')].map(x=>x.textContent),src=box.querySelector('.lv-src'),span=src.querySelector('span').textContent,from=src.querySelector('bdi').textContent;
    if(lang==='ar'){if(opts.some((o,i)=>uiDigits(o)!==uiDigits(q.options[i]))||span!==q.explanation)bad.push([q.id,opts,span]);continue}
    // the question screen before it decides: the whole question is translated or none of it
    if(src.lang==='ar'||box.querySelector('.lv-opts[lang=ar]')){bad.push([q.id,'left in Arabic',opts]);continue}
    if(opts.some((o,i)=>arabic.test(q.options[i].replace(/﴿[^﴾]*﴾/g,''))&&o===q.options[i]&&!(lang==='ur'))||span===q.explanation||(lang!=='ur'&&(arabic.test(span.replace(/﴿[^﴾]*﴾/g,''))||arabic.test(from))))bad.push([q.id,opts,span,from])}
   const surah=uiTranslate('سورة العلق · 96:1');if(!/^[^·]*(Suresi|Surah|Sourate|سورہ|সূরা|ሱራ|Сура|سورة)[^·]* · 96:1$/.test(surah))bad.push(['surah',surah]);return{count:challengeBank.length,bad:bad.length,first:bad.slice(0,4)}},lang);
  ok(lang+': all '+r.count+' answer screens',r.count===358&&!r.bad,r);
  // layout: header button in line, calendar beside «Question», a space before the countdown, unknown question stays Arabic and right to left
  const lay=await page.evaluate(async()=>{const q=challengeBank.find(q=>q.id==='v2-gn-008');await __reveal(q);await new Promise(r=>setTimeout(r,300));const gap=(()=>{const b=document.getElementById('lv-dnext'),r=document.createRange(),t=[...b.childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());r.selectNodeContents(t);const a=r.getBoundingClientRect(),c=b.querySelector('bdi').getBoundingClientRect();return Math.max(c.left-a.right,a.left-c.right)})();return{gap}});ok(lang+': space before the countdown',lay.gap>=3,lay);
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/reveal-'+lang+'.png'});
  const top=await page.evaluate(async()=>{const q=challengeBank.find(q=>q.id==='v2-gn-008');lvD={players:3,q:{index:6,total:10,text:q.question,category:q.category,options:q.options,ms:30000,left:30000,read:0},score:0,streak:0};lvDailyQuestion();await new Promise(r=>setTimeout(r,300));const s=document.getElementById('lv-sound').getBoundingClientRect(),b=document.querySelector('.ch-back').getBoundingClientRect(),c=document.querySelector('.lv-top .lv-cal').getBoundingClientRect(),n=document.querySelector('.lv-top b bdi').getBoundingClientRect(),m=document.querySelector('.lv-live').getBoundingClientRect();return{over:Math.max(s.right-m.right,m.left-s.left),level:Math.abs((s.top+s.bottom)/2-(b.top+b.bottom)/2),line:Math.abs((c.top+c.bottom)/2-(n.top+n.bottom)/2),wide:document.documentElement.scrollWidth>innerWidth}});
  ok(lang+': header button and counter in line',top.over<=1&&top.level<=3&&top.line<=6&&!top.wide,top);
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/question-'+lang+'.png'});
  const un=await page.evaluate(async()=>{await __reveal({question:'سؤال لا يعرفه التطبيق؟',category:'quran',options:['أول','ثانٍ','ثالث','رابع'],correct:0,explanation:'شرح لا يعرفه التطبيق.'});const p=document.querySelector('.lv-src');return[document.querySelector('.lv-otext').textContent,p.querySelector('span').textContent,getComputedStyle(p).direction]});
  ok(lang+': an unknown question stays wholly Arabic, right to left',un.join()==='أول,شرح لا يعرفه التطبيق.,rtl',un);
  await page.context().close()};
 const langs=(process.env.LANGS||'ar,en,ur,bn,tr,fr,am,ru').split(',');await Promise.all([0,1].map(async w=>{for(let i=w;i<langs.length;i+=2)await run(langs[i])}));
 ok('no page errors',!errors.length,errors.slice(0,3));await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
