'use strict';
let dailyReminderContent=null,dailyFridayTimer=0,dailyForeground=true,browserFridayPending='';
function dailyCivilDay(date){return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)}
function dailyDuaSlot(date=new Date()){return dailyCivilDay(date)*2+(date.getHours()<8?-1:date.getHours()<20?0:1)}
function dailyPoolItem(date=new Date()){const pool=dailyReminderContent?.pool;if(!pool?.length)return devotionById.worry;return pool[((dailyDuaSlot(date)%pool.length)+pool.length)%pool.length]}
function dailyFridayWindow(date=new Date()){const minutes=date.getHours()*60+date.getMinutes();return date.getDay()===5&&minutes>=450&&minutes<720}
function dailyDateKey(date=new Date()){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')}
function dailyDuaCanFav(id){return typeof devotionById!=='undefined'&&!!devotionById[id]&&typeof toggleDuaFavorite==='function'}
function dailyDuaIsFav(id){try{return duaFavorites().includes(id)}catch(e){return false}}
function dailyDuaHomeMarkup(){const item=dailyPoolItem(),fav=dailyDuaCanFav(item.id),on=fav&&dailyDuaIsFav(item.id);return `<div class="daily-dua-card" data-daily-id="${esc(item.id)}"><p translate="no">${esc(item.text)}</p><div class="daily-dua-foot"><span class="daily-reference">${esc(item.reference)}</span><span class="daily-dua-acts"><button type="button" class="daily-dua-act" onclick="dailyDuaShare()" aria-label="مشاركة">${uiIcon('share')}</button>${fav?`<button type="button" class="daily-dua-act daily-dua-fav${on?' on':''}" onclick="dailyDuaFav(this)" aria-label="${on?'إزالة من المفضلة':'حفظ في المفضلة'}" aria-pressed="${on}">${uiIcon('heart')}</button>`:''}</span></div></div>`}
async function dailyDuaShare(){const card=document.querySelector('.daily-dua-card'),id=card?.dataset.dailyId,item=dailyReminderContent?.pool.find(x=>x.id===id)||dailyPoolItem(),text=`${item.text}\n\n${item.reference}\n— مصحفي`;try{if(window.AndroidReader?.shareText)AndroidReader.shareText(text);else if(navigator.share)await navigator.share({text});else{await navigator.clipboard?.writeText(text);showSmallNotice('تم نسخ النص مع مرجعه')}}catch(e){}}
function dailyDuaFav(btn){const id=btn.closest('.daily-dua-card')?.dataset.dailyId;if(!dailyDuaCanFav(id))return;toggleDuaFavorite(id);const on=dailyDuaIsFav(id);btn.classList.remove('pop');void btn.offsetWidth;btn.classList.toggle('on',on);if(on)btn.classList.add('pop');btn.setAttribute('aria-pressed',on);const l=on?'إزالة من المفضلة':'حفظ في المفضلة';btn.setAttribute('aria-label',typeof uiTranslate==='function'?uiTranslate(l):l)}
function refreshDailyDua(){const card=document.querySelector('.daily-dua-card');if(card&&card.dataset.dailyId!==dailyPoolItem().id){card.outerHTML=dailyDuaHomeMarkup();uiLocalize(document.querySelector('.daily-dua-card'))}}
function dailySource(url){if(window.AndroidReader?.openSourceUrl)AndroidReader.openSourceUrl(url);else window.open(url,'_blank','noopener')}
function openDailyDua(id){const item=dailyReminderContent?.pool.find(x=>x.id===id)||dailyPoolItem();const root=featureSheet('دعاء ومصدره','daily-dua');root.innerHTML=`<article class="daily-prayer-detail"><h3>${esc(item.title)}</h3><p class="daily-prayer-text" translate="no" lang="ar" dir="rtl">${esc(item.text)}</p><p class="daily-prayer-source">${esc(item.reference)}</p><small>${esc(item.grade)}</small><button class="action" data-daily-source>عرض المصدر</button></article>`;root.querySelector('[data-daily-source]').onclick=()=>dailySource(item.url);uiLocalize(root)}
const fridayGuideTopics=[
 {id:'salawat',icon:'heart',title:'الصلاة على النبي ﷺ',sub:'تذكير بالإكثار من الصلاة والسلام عليه',items:[0]},
 {id:'adab',icon:'pillars',title:'آداب صلاة الجمعة',sub:'الاغتسال والتطيب والتبكير والإنصات',items:[2,3]},
 {id:'dua',icon:'duaHands',title:'الدعاء يوم الجمعة',sub:'تذكير بالدعاء وتحري ساعة الإجابة',items:[4]}
];
function fridayGuideHome(root){const g=dailyReminderContent.fridayGuide,kahf=g[1];root.innerHTML=`<div class="fg">
 <div class="fg-intro"><p>تذكير أسبوعي بسنن وآداب الجمعة</p><span class="fg-sun">${uiIcon('sun')}</span></div>
 <section class="fg-kahf"><div class="fg-kahf-head"><span class="fg-ic">${uiIcon('book')}</span><h3>سورة الكهف</h3></div><p>اجعل لك وقتًا لقراءة سورة الكهف يوم الجمعة.</p><button class="fg-cta" data-kahf><span>قراءة سورة الكهف</span>${uiIcon('arrow')}</button><button class="fg-src" data-friday-source="1">${esc(kahf.reference)}</button></section>
 ${fridayGuideTopics.map(t=>`<button class="fg-row" data-fg-topic="${t.id}"><span class="fg-ic">${uiIcon(t.icon)}</span><span class="fg-row-text"><strong>${t.title}</strong><small>${t.sub}</small></span><span class="fg-chev">${uiIcon('chevron')}</span></button>`).join('')}
 <p class="fg-note">الضغط على أي بطاقة يفتح الشرح والدليل الشرعي الخاص بها.</p></div>`;
 root.querySelector('[data-kahf]').onclick=()=>{closeFeatureSheet();showPage(versePages['18:1'],'18:1')};
 root.querySelectorAll('[data-fg-topic]').forEach(b=>b.onclick=()=>fridayGuideTopic(root,b.dataset.fgTopic));
 root.querySelectorAll('[data-friday-source]').forEach(b=>b.onclick=()=>dailySource(g[+b.dataset.fridaySource].url));
 uiLocalize(root)}
function fridayGuideTopic(root,id){const t=fridayGuideTopics.find(x=>x.id===id),g=dailyReminderContent.fridayGuide;if(!t)return;root.innerHTML=`<div class="fg">
 <button class="fg-back" data-fg-back>${uiIcon('back')}<span>جمعتك، ذكر وطمأنينة</span></button>
 <div class="fg-topic-head"><span class="fg-ic lg">${uiIcon(t.icon)}</span><h3>${t.title}</h3></div>
 ${t.items.map(i=>`<article class="fg-detail"><h4>${esc(g[i].title)}</h4><p>${esc(g[i].body)}</p><button class="fg-src" data-friday-source="${i}">${uiIcon('scroll')}<span>${esc(g[i].reference)}</span>${uiIcon('arrow')}</button></article>`).join('')}</div>`;
 root.querySelector('[data-fg-back]').onclick=()=>fridayGuideHome(root);
 root.querySelectorAll('[data-friday-source]').forEach(b=>b.onclick=()=>dailySource(g[+b.dataset.fridaySource].url));
 uiLocalize(root);root.closest('.feature-sheet')?.scrollTo?.(0,0)}
function showFridayGuide(force){if(!dailyReminderContent||(!force&&!dailyFridayWindow()))return;if(typeof iconPaths==='object'&&!iconPaths.chevron)iconPaths.chevron='<path d="m15 6-6 6 6 6"/>';const root=featureSheet('جمعتك، ذكر وطمأنينة','friday-guide');fridayGuideHome(root);clearTimeout(dailyFridayTimer);const end=new Date();end.setHours(12,0,0,0);if(!force)dailyFridayTimer=setTimeout(checkDailyFridayExpiry,Math.max(1,+end-Date.now()))}
function checkDailyFridayExpiry(){if(activeSheet==='friday-guide'&&!dailyFridayWindow())closeFeatureSheet()}
function dailyBrowserEnter(date=new Date()){if(!dailyFridayWindow(date))return;const day=dailyDateKey(date),stored=readJSON('dailyFridayVisits',{}),count=stored.day===day?(stored.count||0)+1:1;saveJSON('dailyFridayVisits',{day,count});browserFridayPending=(count-1)%3===0?day:''}
function maybeFridayGuide(){checkDailyFridayExpiry();if(document.hidden||!dailyReminderContent||view==='onboarding'||activeSheet||document.querySelector('.first-tour,.t2')||localStorage.mushafiFirstTourPending==='1'||(!window.AndroidReader?.consumeFridayReminder&&localStorage.dailyReminderConsent==='0'))return;if(!dailyFridayWindow())return;let show=false;if(window.AndroidReader?.consumeFridayReminder)show=AndroidReader.consumeFridayReminder();else if(browserFridayPending===dailyDateKey()){show=true;browserFridayPending=''}if(show)showFridayGuide()}
window.openDailyReminderFromNotification=async function(){if(view==='onboarding'||localStorage.mushafiFirstTourPending==='1')return;await dailyReminderReady;const data=JSON.parse(window.AndroidReader?.consumeDailyReminderOpen?.()||'{}');if(!data.kind)return;closeFeatureSheet();if(data.kind==='dua'||data.kind==='fridayDua')openDailyDua(data.id);else if(data.kind==='salawat'){const root=featureSheet('الصلاة على النبي ﷺ','salawat-reminder');root.innerHTML=`<p class="daily-prayer-text" translate="no" lang="ar" dir="rtl">${esc(dailyReminderContent.salawat.text)}</p><p class="small-note">الأحزاب ٥٦</p><p>اللهم صل وسلم على نبينا محمد.</p>`;uiLocalize(root)}else if(data.kind==='morning'||data.kind==='evening')duaHome(data.kind);else if(data.kind==='charity'){if(ehsanAvailable())ehsanDonate()}else if(data.kind==='white'){prayerHome();prayerTab='month';try{const d=new Date();d.setDate(d.getDate()+1);ppSelected=d;ppMonth={y:d.getFullYear(),m:d.getMonth()}}catch(e){}renderPrayerPage()}else{const root=featureSheet('ذكرك وقراءتك قبل النوم','night-reminder');root.innerHTML='<p>اختر ما تبدأ به، وتابع أذكارك وقراءتك بهدوء.</p><div class="daily-reminder-actions"><button class="action" data-night-dhikr>أذكار اليوم</button><button class="action" data-night-mulk>قراءة سورة الملك</button></div>';root.querySelector('[data-night-dhikr]').onclick=()=>{closeFeatureSheet();duaHome()};root.querySelector('[data-night-mulk]').onclick=()=>{closeFeatureSheet();showPage(versePages['67:1'],'67:1')};uiLocalize(root)}};
const dailyHome=home;home=function(...args){dailyHome(...args);refreshDailyDua();setTimeout(async()=>{await window.openDailyReminderFromNotification();maybeFridayGuide()},300)};
const dailyFinishTour=finishFirstTour;finishFirstTour=function(...args){dailyFinishTour(...args);Promise.resolve(window.openDailyReminderFromNotification()).then(()=>maybeFridayGuide())};
const dailyReminderReady=fetch('daily-reminders.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{dailyReminderContent=data;refreshDailyDua();try{const sky=document.querySelector('.hl-dua'),item=dailyPoolItem();if(view==='home'&&sky&&typeof hlSameDua==='function'&&hlSameDua(sky.textContent,item.text))home()}catch(e){}return data}).catch(()=>null);
if(!window.AndroidReader?.consumeFridayReminder)dailyBrowserEnter();
document.addEventListener('visibilitychange',async()=>{if(document.hidden){dailyForeground=false;return}if(!dailyForeground){dailyForeground=true;if(!window.AndroidReader?.consumeFridayReminder)dailyBrowserEnter()}refreshDailyDua();checkDailyFridayExpiry();await window.openDailyReminderFromNotification();maybeFridayGuide()});
setInterval(()=>{if(document.hidden)return;refreshDailyDua();checkDailyFridayExpiry();maybeFridayGuide()},30000);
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
