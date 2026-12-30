// Fajr iqama: 25 minutes in Saudi Arabia, 20 elsewhere, and the person's own value is never replaced.
// Needs android/assets on http://127.0.0.1:8765.
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x))};const errors=[];
(async()=>{
 const browser=await chromium.launch();
 // stored: what an earlier version left on the phone
 const open=async(stored,lang='ar')=>{const page=await(await browser.newContext({viewport:{width:360,height:740},timezoneId:'Asia/Riyadh'})).newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(([stored,lang])=>{if(sessionStorage.seeded)return;sessionStorage.seeded='1';localStorage.clear();Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:lang,asrIqama20_v1:'1',regional_method_v1:'1'});if(stored)localStorage.prayerSettings=JSON.stringify(stored)},[stored,lang]);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForFunction(()=>typeof prayerHome==='function'&&chapters.length===114);return page};
 const old=(zone,fajr)=>({version:1,confirmed:true,enabled:false,city:'x',latitude:24.7136,longitude:46.6753,timezone:zone,method:'UMM_AL_QURA',autoMethod:true,onlineSource:false,asr:'SHAFI',ramadan:'auto',reminderMinutes:5,duhaOffset:15,zawalOffset:10,voice:'afasy',offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map((k,i)=>[k,{iqama:[fajr,20,20,10,20][i],adhan:true,reminder:true,atIqama:true}]))});
 const row=page=>page.evaluate(()=>{const s=readPrayerData(true).settings;return prayerKeys.map(k=>s.prayers[k].iqama).join()});
 const cases=[['new install',null,'25,20,20,10,20'],['Saudi, untouched',old('Asia/Riyadh',20),'25,20,20,10,20'],['Saudi, own 15',old('Asia/Riyadh',15),'15,20,20,10,20'],['Saudi, own 30',old('Asia/Riyadh',30),'30,20,20,10,20'],['Egypt, untouched',old('Africa/Cairo',20),'20,20,20,10,20'],['Egypt, own 25',old('Africa/Cairo',25),'25,20,20,10,20'],['Kuwait, untouched',old('Asia/Kuwait',20),'20,20,20,10,20']];
 await Promise.all(cases.map(async([name,stored,want])=>{const page=await open(stored),got=await row(page);ok(name,got===want,got);
  const backup=await page.evaluate(()=>{const t=JSON.stringify(readPrayerData(true).settings),v=validatePrayerBackup(t);return [v.prayers.fajr.iqama,v.fajrIqamaAuto,JSON.parse(t).prayers.fajr.iqama,JSON.parse(t).fajrIqamaAuto]});ok(name+': backup keeps it',backup[0]===backup[2]&&backup[1]===backup[3],backup);
  const cap=await page.evaluate(()=>{const a=cloudCapture();readPrayerData(true);return a===cloudCapture()&&!!JSON.parse(a).data.prayerSettings});ok(name+': account copy is steady',cap);await page.context().close()}));
 // the person's own choice on the screen, 20 included
 const page=await open(null);await page.evaluate(()=>{openPrayerSettings('iqama')});await page.waitForSelector('#ms2-iqdef',{timeout:8000});
 const shown=()=>page.evaluate(()=>document.querySelector('.ms2-iq').innerText.replace(/\s+/g,' '));ok('iqama screen shows 25',/25|٢٥/.test(await shown()),await shown());
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/fajr-iqama.png'});
 for(let i=0;i<5;i++)await page.locator('.ms2-iq').first().locator('[data-d="-1"]').click();
 await page.waitForTimeout(900);ok('lowered by hand to 20 stays 20',(await row(page)).startsWith('20,'),await row(page));
 await page.reload();await page.waitForFunction(()=>typeof prayerHome==='function'&&chapters.length===114);ok('still 20 after a restart',(await row(page)).startsWith('20,'),await row(page));
 await page.evaluate(()=>openPrayerSettings('iqama'));await page.waitForSelector('#ms2-iqdef',{timeout:8000});await page.click('#ms2-iqdef');await page.waitForTimeout(300);ok('restore defaults gives 25',(await row(page))==='25,20,20,10,20',await row(page));
 const travel=await page.evaluate(()=>{const f=z=>{savePrayerConfig({...copyPrayerSettings(),timezone:z});return readPrayerData(true).settings.prayers.fajr.iqama};return [f('Europe/London'),f('Asia/Riyadh')]});ok('follows the country when travelling',travel.join()==='20,25',travel);
 ok('no page errors',!errors.length,errors.slice(0,3));await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)
})();
