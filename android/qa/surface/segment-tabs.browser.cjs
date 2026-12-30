// The gold highlight of a two-part switch lies under the chosen part, in right-to-left and left-to-right languages.
// Needs android/assets on http://127.0.0.1:8765. SHOTS=folder saves pictures.
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x))};
(async()=>{const browser=await chromium.launch();
 const under=(page,seg,pill,on)=>page.evaluate(([seg,pill,on])=>{const s=document.querySelector(seg),p=s.querySelector(pill).getBoundingClientRect(),b=s.querySelector(on).getBoundingClientRect();return {gap:Math.abs((p.x+p.width/2)-(b.x+b.width/2)),inside:p.x>=s.getBoundingClientRect().x&&p.right<=s.getBoundingClientRect().right+1}},[seg,pill,on]);
 await Promise.all(['ar','ur','en','ru'].map(async lang=>{
  const page=await (await browser.newContext({viewport:{width:392,height:850}})).newPage();
  await page.addInitScript(l=>Object.assign(localStorage,{appLanguage:l,themeMode:'dark',mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',tkSettings:'{"auto":false}'}),lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);
  await page.evaluate(()=>duaHome());await page.waitForSelector('.az2-seg');await page.waitForTimeout(500);
  for(const tab of ['duas','azkar']){const b=`[data-tab=${tab}]`;await page.click(b);await page.waitForTimeout(600);const r=await under(page,'.az2-seg','.az2-seg-pill','button.on');ok(`${lang} adhkar/supplications: ${tab}`,r.gap<6&&r.inside,r);if(process.env.SHOTS&&tab==='duas'){await page.locator('.az2-seg').scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.SHOTS}/${lang}-azkar.png`})}}
  for(const me of ['evening','morning']){await page.click(`.az2-sw [data-me=${me}]`);await page.waitForTimeout(700);const r=await under(page,'.az2-sw','.az2-sw-pill','button.on');ok(`${lang} morning/evening: ${me}`,r.gap<6&&r.inside,r)}
  // the travel switch, drawn alone with the page's own styles
  for(const second of [false,true]){await page.evaluate(second=>{app.innerHTML=`<div class="tv-seg mini${second?' alt':''}"><i></i><button class="${second?'':'on'}">1</button><button class="${second?'on':''}">2</button></div>`},second);await page.waitForTimeout(450);const r=await under(page,'.tv-seg','i','button.on');ok(`${lang} travel: ${second?'second':'first'}`,r.gap<6&&r.inside,r)}
  await page.context().close();
 }));
 await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
