'use strict';
let dailyReminderContent=null;
function dailyCivilDay(date){return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)}
function dailyDuaSlot(date=new Date()){return dailyCivilDay(date)*2+(date.getHours()<8?-1:date.getHours()<20?0:1)}
function dailyPoolItem(date=new Date()){const pool=dailyReminderContent?.pool;if(!pool?.length)return devotionById.worry;return pool[((dailyDuaSlot(date)%pool.length)+pool.length)%pool.length]}
// Home: the words of the dua alone (its source is in the notification's sheet and the adhkar pages)
function dailyDuaHomeMarkup(){const item=dailyPoolItem();return `<div class="daily-dua-card" data-daily-id="${esc(item.id)}"><p translate="no" lang="ar" dir="rtl">${esc(item.text)}</p></div>`}
function refreshDailyDua(){const card=document.querySelector('.daily-dua-card');if(card&&card.dataset.dailyId!==dailyPoolItem().id){card.outerHTML=dailyDuaHomeMarkup();uiLocalize(document.querySelector('.daily-dua-card'))}}
function dailySource(url){if(window.AndroidReader?.openSourceUrl)AndroidReader.openSourceUrl(url);else window.open(url,'_blank','noopener')}
function openDailyDua(id){const item=dailyReminderContent?.pool.find(x=>x.id===id)||dailyPoolItem();const root=featureSheet('دعاء ومصدره','daily-dua');root.innerHTML=`<article class="daily-prayer-detail"><h3>${esc(item.title)}</h3><p class="daily-prayer-text" translate="no" lang="ar" dir="rtl">${esc(item.text)}</p><p class="daily-prayer-source">${esc(item.reference)}</p><small>${esc(item.grade)}</small><button class="action" data-daily-source>عرض المصدر</button></article>`;root.querySelector('[data-daily-source]').onclick=()=>dailySource(item.url);uiLocalize(root)}
/* The Friday card (Al-Kahf, sunnahs, virtues) lives in app-cards.js. */
window.openDailyReminderFromNotification=async function(){if(view==='onboarding'||localStorage.mushafiFirstTourPending==='1')return;await dailyReminderReady;const data=JSON.parse(window.AndroidReader?.consumeDailyReminderOpen?.()||'{}');if(!data.kind)return;closeFeatureSheet();if(data.kind==='dua'||data.kind==='fridayDua')openDailyDua(data.id);else if(data.kind==='salawat'){const root=featureSheet('الصلاة على النبي ﷺ','salawat-reminder');root.innerHTML=`<p class="daily-prayer-text" translate="no" lang="ar" dir="rtl">${esc(dailyReminderContent.salawat.text)}</p><p class="small-note">الأحزاب ٥٦</p><p>اللهم صل وسلم على نبينا محمد.</p>`;uiLocalize(root)}else if(data.kind==='morning'||data.kind==='evening')duaHome(data.kind);else if(data.kind==='charity'){if(ehsanAvailable())ehsanDonate()}else if(data.kind==='white'){prayerHome();prayerTab='month';try{const d=new Date();d.setDate(d.getDate()+1);ppSelected=d;ppMonth={y:d.getFullYear(),m:d.getMonth()}}catch(e){}renderPrayerPage()}else{const root=featureSheet('ذكرك وقراءتك قبل النوم','night-reminder');root.innerHTML='<p>اختر ما تبدأ به، وتابع أذكارك وقراءتك بهدوء.</p><div class="daily-reminder-actions"><button class="action" data-night-dhikr>أذكار اليوم</button><button class="action" data-night-mulk>قراءة سورة الملك</button></div>';root.querySelector('[data-night-dhikr]').onclick=()=>{closeFeatureSheet();duaHome()};root.querySelector('[data-night-mulk]').onclick=()=>{closeFeatureSheet();showPage(versePages['67:1'],'67:1')};uiLocalize(root)}};
const dailyHome=home;home=function(...args){dailyHome(...args);refreshDailyDua();setTimeout(()=>window.openDailyReminderFromNotification(),300)};
const dailyFinishTour=finishFirstTour;finishFirstTour=function(...args){dailyFinishTour(...args);window.openDailyReminderFromNotification()};
const dailyReminderReady=fetch('daily-reminders.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{dailyReminderContent=data;refreshDailyDua();try{const sky=document.querySelector('.hl-dua'),item=dailyPoolItem();if(view==='home'&&sky&&typeof hlSameDua==='function'&&hlSameDua(sky.textContent,item.text))home()}catch(e){}return data}).catch(()=>null);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;refreshDailyDua();window.openDailyReminderFromNotification()});
setInterval(()=>{if(document.hidden)return;refreshDailyDua()},30000);
function commitDailyReminderConsent(enabled){if(window.AndroidReader?.setDailyReminderConsent&&AndroidReader.setDailyReminderConsent(enabled)===false)throw Error('reminder consent');localStorage.dailyReminderConsent=enabled?'1':'0';localStorage.removeItem('dailyReminderSettings')}
if(localStorage.mushafiWelcomeCompleted==='1')window.AndroidReader?.initializeDailyReminderConsent?.();
/* تذكيرات مستقلة اختيارية: أذكار الصباح، أذكار المساء، قبل النوم، والدعاء (مرة يوميًا ٨:٠٠ مساءً) */
const DAILY_KINDS=[
 ['morning','أذكار الصباح','٥:٠٠ صباحًا'],
 ['evening','أذكار المساء','٥:٠٠ مساءً'],
 ['night','ذكرك وقراءتك قبل النوم','١٠:٣٠ مساءً'],
 ['dua','دعاء يطمئن به قلبك','مرة يوميًا ٨:٠٠ مساءً'],
 ['white','تذكير بالأيام البيض','قبلها بيوم، ٦:٠٠ مساءً']
];
// The Ehsan reminder on the 27th: a switch of its own, only where Ehsan works.
const CHARITY_KIND=['charity','تذكير الصدقة عبر إحسان','يوم 27 من كل شهر، 9:30 صباحًا'];
function dailyKindsHere(){return typeof ehsanAvailable==='function'&&ehsanAvailable()?[...DAILY_KINDS,CHARITY_KIND]:DAILY_KINDS}
function dailyKinds(){try{if(window.AndroidReader?.dailyReminderKinds)return JSON.parse(AndroidReader.dailyReminderKinds()||'{}')}catch(e){}const saved=readJSON('dailyReminderKinds',null);if(saved)return saved;const on=localStorage.dailyReminderConsent==='1';return Object.fromEntries([...DAILY_KINDS,CHARITY_KIND].map(([k])=>[k,k==='white'?false:on]))}
function setDailyKind(kind,on){if(kind!=='charity'&&!DAILY_KINDS.some(([k])=>k===kind))return false;if(window.AndroidReader?.setDailyReminderKind){if(AndroidReader.setDailyReminderKind(kind,!!on)===false)return false}const all=dailyKinds();all[kind]=!!on;saveJSON('dailyReminderKinds',all);return true}
function dailyKindsSwitches(prefix,values){return DAILY_KINDS.map(([k,label,hint])=>prayerSwitch(label,prefix+k,!!values[k],hint)).join('')}
function dailyNeedPermission(){const st=readPrayerData(true).status||{};if(!st.notifications&&window.AndroidReader?.requestPrayerNotifications)AndroidReader.requestPrayerNotifications()}
function dailyInjectSettings(){const first=app.querySelector('.prayer-settings-card');if(!first||app.querySelector('.daily-kinds'))return;const values=dailyKinds();first.insertAdjacentHTML('afterend',`<div class="prayer-section-head"><h2>تذكيرات الأذكار والدعاء</h2></div><div class="prayer-settings-card daily-kinds">${dailyKindsSwitches('daily-kind-',values)}<p class="small-note">اختيارية ومستقلة عن تنبيهات الصلاة؛ فعّل ما يناسبك منها.</p></div>`);for(const [k] of DAILY_KINDS){const input=document.getElementById('daily-kind-'+k);if(!input)continue;input.onchange=e=>{if(!setDailyKind(k,e.target.checked)){e.target.checked=!e.target.checked;showSmallNotice('تعذر حفظ التذكير');return}if(e.target.checked)dailyNeedPermission()}}try{uiLocalize(app.querySelector('.daily-kinds'));uiLocalize(app.querySelector('.daily-kinds').previousElementSibling)}catch(e){}}


try{if(localStorage.hijriOffset)window.AndroidReader?.setHijriOffset?.(parseInt(localStorage.hijriOffset,10)||0)}catch(e){}
