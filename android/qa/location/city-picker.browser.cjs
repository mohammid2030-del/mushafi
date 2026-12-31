// «اختيار المدينة»: search, prayer times of the chosen city, and that nothing moves it except the person.
// Needs android/assets on http://127.0.0.1:8765 (run-browser-suite.sh starts it). SHOTS=folder saves pictures.
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x))};
const errors=[];
// A stand-in for the phone with the same rules as AutomaticLocation.java / AutomaticLocation.swift.
const phone=([lang,opts])=>{
 if(!sessionStorage.seeded){sessionStorage.seeded='1';localStorage.clear();if(!opts.onboarding)Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0'});localStorage.appLanguage=lang;sessionStorage.phone=JSON.stringify({manual:null,fix:opts.fix||null,permission:!!opts.permission,settings:null})}
 const P=window.__phone=JSON.parse(sessionStorage.phone),keep=()=>{sessionStorage.phone=JSON.stringify(P)};window.__asked=0;window.__pushed=[];
 const overlay=s=>{const place=P.manual||(P.fix&&{...P.fix,city:'موقعي الحالي'});return place?{...s,...place,confirmed:true}:s};
 const snap=()=>{P.settings=P.settings||overlay(defaultPrayerSettings());P.settings.method=P.settings.autoMethod?prayerEffectiveMethod({...P.settings,method:'AUTO'}):P.settings.method;keep();return JSON.stringify(browserPrayerSnapshot(JSON.parse(JSON.stringify(P.settings))))};
 window.AndroidReader={prayerSnapshot:snap,savePrayerSettings:t=>{P.settings=overlay(JSON.parse(t));return snap()},syncDeviceState:t=>{P.settings=overlay(JSON.parse(t));keep();return '{"ok":true}'},
  setManualPlace:t=>{if(window.__refuse)return '{"error":"x"}';P.manual=t?JSON.parse(t):null;P.settings=overlay(P.settings||defaultPrayerSettings());setTimeout(()=>onAutomaticLocationChanged(),5);return snap()},
  automaticLocationSnapshot:()=>JSON.stringify({permission:P.permission,denied:false,providers:true,manual:!!P.manual,hasFix:!!P.fix,error:P.manual||P.permission?'':'إذن الموقع غير مفعّل؛ نستخدم آخر موقع محفوظ إن وُجد.'}),
  requestPrayerLocation:()=>{__asked++},requestQiblaLocation:()=>{__asked++},cancelPrayerLocation(){},openLocationSettings(){},startQibla(){},stopQibla(){},cloudSnapshot:()=>'{"status":"signedOut","uid":""}',cloudPush:p=>__pushed.push(p),cloudRetry(){}};
};
(async()=>{
 const browser=await chromium.launch();
 const open=async(lang='ar',opts={})=>{const page=await (await browser.newContext({viewport:{width:360,height:740},timezoneId:opts.zone||'Asia/Riyadh'})).newPage();page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(phone,[lang,opts]);await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);return page};
 const shot=async(page,n)=>{if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${n}.png`})};
 const names=page=>page.$$eval('.city-row',r=>r.map(x=>x.innerText.replace(/\s+/g,' ').trim()));
 const type=async(page,t)=>{await page.fill('#city-search',t);await page.waitForTimeout(260);return names(page)};
 const settings=page=>page.evaluate(()=>readPrayerData(true).settings);

 const main=async()=>{let page=await open();
  ok('data file is not loaded at start-up',await page.evaluate(()=>typeof cityData==='undefined'));
  await page.evaluate(()=>prayerHome());ok('prayer page without a place offers the choice',!!await page.$('.prayer-page .city-link'));await shot(page,'ar-prayer-setup');
  await page.click('.prayer-page .city-link');await page.waitForSelector('.city-row');let list=await names(page);ok('before typing: cities on this clock',list.slice(0,4).some(x=>x.startsWith('الرياض'))&&list.length===40,list.slice(0,5));await shot(page,'ar-picker');
  const find=async(q,want,at=1)=>{const r=await type(page,q);ok('search «'+q+'»',r.slice(0,at).some(x=>x.startsWith(want)),r.slice(0,5))};
  await find('الرياض','الرياض');await find('رياض','الرياض',3);await find('مكه','مكة المكرمة');await find('المدينه المنوره','المدينة المنورة');await find('جده','جدة');await find('بريده','بريدة');await find('Jeddah','جدة');await find('istanbul','إسطنبول');await find('إسطنبول','إسطنبول');await find('اسطنبول','إسطنبول');await find('القدس','القدس',2);await find('احمدي','الأحمدي',3);await find('عمان','عمّان');await find('Кайро','القاهرة').catch(()=>{});
  list=await type(page,'السعودية');
  ok('a country lists its cities',list.length>10&&list.every(x=>/السعودية/.test(x)),list.slice(0,4)||0);
  list=await type(page,'مممم');ok('nothing found says so',!list.length&&/لا توجد مدينة/.test(await page.innerText('#city-note')));
  await type(page,'لندن');await page.evaluate(()=>{window.__refuse=true});await page.click('.city-row');ok('a city the phone refuses: says so, list stays',/تعذر حفظ هذه المدينة/.test(await page.innerText('.undo-toast'))&&!!await page.$('.city-row'));await page.evaluate(()=>{window.__refuse=false});
  await page.click('.city-row');await page.waitForTimeout(200);let s=await settings(page);
  ok('chosen city becomes the place',s.city==='لندن'&&s.confirmed&&s.timezone==='Europe/London'&&Math.abs(s.latitude-51.5074)<.01&&!await page.$('.feature-sheet'),s);
  // Europe: Muslim World League, with the three minutes its printed timetables add to sunset (prayer-regions.cjs)
  ok('its times are shown on its own clock, by its region',await page.evaluate(()=>{const d=readPrayerData(true),p=new adhan.PrayerTimes(new adhan.Coordinates(51.5074,-.1278),new Date(d.days[1].date+'T12:00:00'),adhan.CalculationMethod.MuslimWorldLeague());return Math.abs(+p.maghrib+3*60000-d.days[1].maghrib)<61000&&document.querySelector('#app').innerText.includes('لندن')}));
  await shot(page,'ar-prayer-london');
  // nothing but the person may move it
  await page.evaluate(()=>{__phone.permission=true;__phone.fix={latitude:24.7,longitude:46.7,timezone:'Asia/Riyadh'};onAutomaticLocationChanged();const x=copyPrayerSettings();x.reminderMinutes=7;savePrayerConfig(x)});s=await settings(page);ok('the device location and other settings do not move it',s.city==='لندن'&&s.reminderMinutes===7,s);
  const cap=await page.evaluate(()=>JSON.parse(JSON.parse(cloudCapture()).data.prayerSettings));ok('the city is not sent to the account',cap.city==='الرياض'&&cap.confirmed===false&&cap.latitude===24.7136,cap);
  await page.evaluate(()=>cloudApply(JSON.stringify({format:'mushafi-backup',version:1,data:{}})));s=await settings(page);ok('the account does not replace it',s.city==='لندن'&&s.confirmed,s);
  await page.reload();await page.waitForTimeout(900);ok('still there after a restart, on Home too',(await page.innerText('#app')).includes('لندن')&&!/يحتاج السماح|غير مفعّل/.test(await page.innerText('#app')),(await page.innerText('#app')).slice(0,200));await shot(page,'ar-home');
  await page.evaluate(()=>openQibla());await page.waitForTimeout(150);let t=await page.innerText('#app');ok('qibla is from the city and asks for no location',/القبلة محسوبة من المدينة التي اخترتها/.test(t)&&await page.evaluate(()=>document.getElementById('qibla-location-button').hidden),t.slice(0,300));
  await page.evaluate(()=>openPrayerSettings('location'));await page.waitForTimeout(150);t=await page.innerText('#app');ok('settings show the chosen city',/لندن/.test(t)&&/مدينة اخترتها بنفسك/.test(t)&&/العودة إلى موقعي التلقائي/.test(t)&&!/السماح بالموقع/.test(t),t.slice(0,400));await shot(page,'ar-settings');
  await page.click('#ms2-auto');await page.waitForTimeout(200);s=await settings(page);ok('back to the automatic location',s.city==='موقعي الحالي'&&s.timezone==='Asia/Riyadh'&&await page.evaluate(()=>__asked===1&&!!document.getElementById('ms2-city')&&!document.getElementById('ms2-auto')),s);
  await page.click('#ms2-city');await page.waitForSelector('.city-row');await page.evaluate(()=>handleNativeBack());ok('the back button closes the list only',!await page.$('.feature-sheet')&&await page.evaluate(()=>view==='prayer-settings'));
  await page.context().close();
 };
 const offline=async()=>{let page=await open('ar',{zone:'Africa/Cairo'});await page.route('**/cities.js',r=>r.abort());await page.evaluate(()=>openCityPicker());await page.waitForTimeout(900);ok('a list that cannot open says so',/تعذر فتح قائمة المدن/.test(await page.innerText('#city-note')));
  await page.unroute('**/cities.js');await page.evaluate(()=>{closeFeatureSheet();openCityPicker()});await page.waitForSelector('.city-row');ok('and opens the next time, for this clock',(await names(page))[0].startsWith('القاهرة'),(await names(page)).slice(0,3));await page.context().close();
  page=await open('ar',{onboarding:true});await page.evaluate(()=>{onboardingState.wv2={stage:'setup',page:0};onboardingPersist()});await page.reload();await page.waitForTimeout(900);
  const at=await page.evaluate(()=>{const b=document.querySelector('.wv-city');return !!b});ok('the welcome screens have the choice',at);
  if(at){await page.click('.wv-city');await page.waitForSelector('.city-row');await type(page,'دبي');// The welcome is inert while the list is open, so touches pass through it even when it hides the list: check what is drawn on top.
   const top=await page.evaluate(()=>{document.querySelectorAll('[inert]').forEach(e=>e.removeAttribute('inert'));const r=document.querySelector('.city-row').getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.city-row')});ok('the list is above the welcome screen',top);await shot(page,'ar-welcome');await page.click('.city-row');await page.waitForTimeout(200);
   const r=await page.evaluate(()=>({city:onboardingState.settings.city,ok:onboardingState.settings.confirmed,msg:document.querySelector('.wv-locmsg').textContent}));ok('the welcome screen shows it',r.city==='دبي'&&r.ok&&/مدينتك المختارة · دبي/.test(r.msg),r);
   await page.click('[data-act=loc]');ok('turning the switch off forgets it',await page.evaluate(()=>!__phone.manual&&!onboardingState.settings.confirmed))}
  await page.context().close()};
 const lang=async(l,q,want)=>{const page=await open(l);await page.evaluate(()=>prayerHome());const link=await page.innerText('.prayer-page .city-link');await page.click('.prayer-page .city-link');await page.waitForSelector('.city-row');const list=await type(page,q),sheet=await page.innerText('.city-sheet'),ph=await page.getAttribute('#city-search','placeholder');
  const wide=await page.evaluate(()=>document.querySelector('.city-sheet').scrollWidth>document.querySelector('.city-sheet').clientWidth+1);
  ok(l+' picker: translated, finds «'+q+'»',!/اختر|ابحث|البحث داخل|مدينتك/.test(link+ph+sheet.replace(/\n.*…/,''))&&list[0]?.startsWith(want)&&!wide,[link,ph,list[0],wide]);await shot(page,l+'-picker');
  await page.click('.city-row');await page.waitForTimeout(200);await page.evaluate(()=>openPrayerSettings('location'));await page.waitForTimeout(200);const t=await page.innerText('#app');ok(l+' settings with a chosen city',t.includes(want)&&!/المدينة المختارة|العودة إلى|لا يستخدم التطبيق|بنفسك/.test(t),t.slice(0,300));await page.context().close()};
 const part=process.argv[2];
 if(!part||part==='main')await Promise.all([main(),offline()]);
 if(!part||part==='langs'){await Promise.all([lang('en','mecca','Makkah'),lang('ur','مکہ','مکہ مکرمہ'),lang('bn','ঢাকা','ঢাকা'),lang('tr','kahire','Kahire')]);await Promise.all([lang('fr','la mecque','La Mecque'),lang('am','አዲስ አበባ','አዲስ አበባ'),lang('ru','москва','Москва')])}
 ok('no page errors',!errors.length,errors);await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
})();
