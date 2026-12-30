var cloudLoginProvider='';
'use strict';
const cloudExtraKeys=['verseReader','verseRepeat','surahReader','surahViewMode'];for(const k of cloudExtraKeys)if(!backupKeys.includes(k))backupKeys.push(k);
const cloudOriginalParse=parseBackup;parseBackup=function(input){const d=cloudOriginalParse(input);for(const k of ['verseReader','surahReader'])if(d[k]!==undefined&&!audioReaderOrder.includes(+d[k]))throw Error('cloud reader');if(d.verseRepeat!==undefined&&![1,3].includes(+d.verseRepeat))throw Error('cloud repeat');if(d.surahViewMode!==undefined&&!['listen','mushaf'].includes(d.surahViewMode))throw Error('cloud mode');return d};
const cloudKeys=[...backupKeys].sort();
let cloudState={status:'signedOut',uid:''},cloudApplying=false,cloudReady=false,cloudChoice=false,cloudLogout=false,cloudDeferred=null,cloudNoticedRevision=-1,cloudHandling=false,cloudLastSubmitted=null,cloudInterruptedShown=false;
let cloudOwner=localStorage.cloudOwner||'',cloudBaseline=localStorage.cloudBaseline||'',cloudRevision=+(localStorage.cloudRevision||0);
function cloudCanonical(value){if(Array.isArray(value))return value.map(cloudCanonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,cloudCanonical(value[k])]));return value}
function cloudCapture(){const data={};for(const key of cloudKeys){const value=localStorage.getItem(key);if(value!==null){try{let parsed=JSON.parse(value);if(key==='prayerSettings')parsed=prayerPortable(parsed);if(key==='prayerSettings'&&window.AndroidReader?.automaticLocationSnapshot){let automatic=true;try{const status=JSON.parse(AndroidReader.automaticLocationSnapshot());automatic=!!status.permission||!!status.hasFix||!!status.manual}catch(e){}if(automatic){const fallback=defaultPrayerSettings();for(const field of ['confirmed','city','latitude','longitude','timezone'])parsed[field]=fallback[field]}}data[key]=JSON.stringify(cloudCanonical(parsed))}catch(e){data[key]=value}}}for(const key of Object.keys(data)){try{parseBackup({format:'mushafi-backup',version:1,data:{[key]:data[key]}})}catch(e){delete data[key];try{console.warn('cloud: skipped invalid',key)}catch(_){}}}return JSON.stringify({format:'mushafi-backup',version:1,data})}
function cloudEquivalent(a,b){try{const normalize=p=>Object.fromEntries(Object.entries(parseBackup(p)).map(([k,v])=>{try{return[k,cloudCanonical(JSON.parse(v))]}catch(e){return[k,v]}}));return JSON.stringify(cloudCanonical(normalize(a)))===JSON.stringify(cloudCanonical(normalize(b)))}catch(e){return false}}
// One damaged value, or a key written by a newer version, must not stop the whole account from
// syncing. Such a value is left alone on the server; this device keeps its own copy of that key.
function cloudUsable(payload){
 try{parseBackup(payload);return payload}catch(e){}
 let source;try{source=JSON.parse(payload)}catch(e){return payload}
 if(!source||source.format!=='mushafi-backup'||source.version!==1||!source.data||typeof source.data!=='object'||Array.isArray(source.data))return payload;
 const own=JSON.parse(cloudCapture()).data,data={},pack=d=>JSON.stringify({format:'mushafi-backup',version:1,data:d});
 for(const [key,value] of Object.entries(source.data)){try{parseBackup(pack({[key]:value}));data[key]=value}catch(e){if(own[key]!==undefined)data[key]=own[key];try{console.warn('cloud: kept local copy of',key)}catch(_){}}}
 try{parseBackup(pack(data));return pack(data)}catch(e){return payload}
}
function cloudRemember(){localStorage.cloudOwner=cloudOwner;localStorage.cloudBaseline=cloudBaseline;localStorage.cloudRevision=String(cloudRevision)}
function cloudPersonalData(){return !!(Object.keys(learnProgress()).length||localStorage.lastPage||localStorage.last||localStorage.khatmaPlan||Object.keys(readJSON('smartQuickProgress',{}).days||{}).length||readJSON('bookmarks',[]).length||readJSON('duaFavorites',[]).length||Object.keys(readJSON('verseNotes',{})).length||Object.keys(readJSON('devotionProgress',{})).length||readJSON('wardData',{}).pages?.length||readJSON('sebha',{}).count)}
function cloudRefreshRuntime(){saved=readJSON('bookmarks',[]);devotionFont=+(localStorage.devotionFont||28);readingPrefs.haptics=localStorage.readingHaptics!=='0';readingPrefs.motion=localStorage.readingMotion!=='0';readingPrefs.follow=localStorage.audioFollow!=='0';chosenReader=+(localStorage.reciter||7);repeatCount=+(localStorage.audioRepeat||1);continuous=localStorage.audioContinuous!=='0';tafsirFont=+(localStorage.tafsirFont||19);surahReader=savedSurahReader();inlineVerse.reader=+(localStorage.verseReader||7);inlineVerse.count=+(localStorage.verseRepeat||1);prayerData=null;prayerReadAt=0;applyReadingPrefs();applyAppTheme()}
function cloudApply(payload){const parsed=parseBackup(payload),before={};for(const k of cloudKeys)before[k]=localStorage.getItem(k);const oldPrayer=copyPrayerSettings(),oldKhatma=khatmaLoad(),nextPrayer=parsed.prayerSettings?validatePrayerBackup(parsed.prayerSettings):defaultPrayerSettings();cloudApplying=true;try{for(const key of cloudKeys){if(parsed[key]===undefined)localStorage.removeItem(key);else localStorage.setItem(key,parsed[key])}if(window.AndroidReader?.syncDeviceState){const result=JSON.parse(AndroidReader.syncDeviceState(JSON.stringify(nextPrayer),parsed.khatmaPlan||''));if(!result.ok)throw Error('native restore')}else saveJSON('prayerSettings',nextPrayer);cloudRefreshRuntime();cloudBaseline=cloudCapture();cloudRemember();if(view==='home')home();else if(view==='khatma')khatmaHome();else if(view==='library')libraryHome();else if(view==='more')moreHome();else if(view==='learn')learnHome();else if(view==='learn-course')learnCourse(learnCourseId);else if(view==='account')cloudUpdateUI();return true}catch(error){for(const [key,value]of Object.entries(before)){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}if(window.AndroidReader?.syncDeviceState)AndroidReader.syncDeviceState(JSON.stringify(oldPrayer),oldKhatma?JSON.stringify(oldKhatma):'');cloudRefreshRuntime();throw error}finally{cloudApplying=false}}
function cloudSetOwner(uid,revision){cloudOwner=uid;cloudRevision=revision;cloudReady=true;cloudRemember()}
function cloudReadNative(){try{return JSON.parse(window.AndroidReader?.cloudSnapshot?.()||'{"status":"signedOut","uid":""}')}catch(e){return {status:'error',uid:cloudState.uid||'',error:'تعذرت قراءة حالة الحساب الآن.'}}}
function cloudSend(payload,revision){parseBackup(payload);if(new Blob([payload]).size>750000)throw Error('cloud size');window.AndroidReader?.cloudPush?.(payload,revision,cloudState.uid,cloudBaseline);cloudLastSubmitted={uid:cloudState.uid,payload,baseline:cloudBaseline}}
function cloudQueue(){if(cloudApplying||cloudHandling||!cloudReady||!cloudState.uid||cloudOwner!==cloudState.uid||cloudChoice)return;const payload=cloudCapture();if(payload===cloudBaseline||payload===cloudState.pendingPayload||(cloudLastSubmitted?.uid===cloudState.uid&&cloudLastSubmitted.payload===payload&&cloudLastSubmitted.baseline===cloudBaseline))return;if(new Blob([payload]).size>750000){cloudState.error='تجاوزت البيانات حجم المزامنة المتاح. تبقى بياناتك محفوظة على هذا الجهاز.';cloudUpdateUI();return}try{cloudSend(payload,cloudRevision)}catch(e){cloudState.error='تعذر تجهيز البيانات للمزامنة. بيانات هذا الجهاز لم تتغير؛ أعد المحاولة.';cloudUpdateUI()}}
function cloudInstallRemote(state){if(!state.remotePayload)return;parseBackup(state.remotePayload);cloudApply(state.remotePayload);cloudSetOwner(state.uid,state.revision||0);cloudBaseline=cloudCapture();cloudRemember();cloudReady=true}
// What a person saved on this device before signing in joins the account instead of being replaced
// by it. Collections are united; one-of-a-kind values (reading place, khatma, settings) stay as the
// account has them and are taken from the device only when the account has none.
const cloudGuestMerge={
 bookmarks:(a,g)=>[...new Set([...a,...g])],
 duaFavorites:(a,g)=>[...new Set([...a,...g])],
 verseNotes:(a,g)=>({...g,...a}),
 devotionProgress:(a,g)=>{const r={...a};for(const [k,v]of Object.entries(g))r[k]=Math.max(r[k]||0,v);return r},
 wardData:(a,g)=>{const days={...a.days};for(const [d,pages]of Object.entries(g.days))days[d]=[...new Set([...(days[d]||[]),...pages])];return {...a,pages:[...new Set([...a.pages,...g.pages])],days}},
 sebha:(a,g)=>g.count>a.count?g:a,
 learnProgress:(a,g)=>({...g,...a}),
 smartQuickProgress:(a,g)=>{const days={...a.days};for(const [d,flags]of Object.entries(g.days)){days[d]={...days[d]};for(const [k,v]of Object.entries(flags))days[d][k]=v||!!days[d][k]}return {...a,days:Object.fromEntries(Object.entries(days).sort().slice(-120))}},
 challengeProgress:(a,g)=>{const attempts={...a.attempts};for(const [k,v]of Object.entries(g.attempts))attempts[k]=Math.max(attempts[k]||0,v);const seen=new Set(),history=[...a.history,...g.history].filter(h=>!seen.has(h.id)&&seen.add(h.id)).sort((x,y)=>y.at-x.at).slice(0,100);return {...a,mastered:{...g.mastered,...a.mastered},attempts,daily:{...g.daily,...a.daily},history}}
};
// True when a value holds something a person made, not just a screen's empty starting value.
function cloudGuestHolds(key,value){if(['last','lastPage','khatmaPlan'].includes(key))return true;if(!cloudGuestMerge[key])return false;const v=JSON.parse(value);return !!({wardData:v.pages,smartQuickProgress:Object.keys(v.days||{}),challengeProgress:v.history}[key]||(key==='sebha'?v.count?[1]:[]:Object.keys(v))).length}
function cloudWithGuest(accountPayload){
 if(cloudOwner)return '';
 const pack=data=>JSON.stringify({format:'mushafi-backup',version:1,data});
 try{
  const account=parseBackup(accountPayload),guest=JSON.parse(cloudCapture()).data,data={...account};let adds=false;
  for(const [key,value]of Object.entries(guest)){
   if(account[key]===undefined){if(!(key==='last'&&account.lastPage!==undefined)&&!(key==='lastPage'&&account.last!==undefined)){data[key]=value;adds=adds||cloudGuestHolds(key,value)}continue}
   if(!cloudGuestMerge[key])continue;
   try{const joined=JSON.stringify(cloudCanonical(cloudGuestMerge[key](JSON.parse(account[key]),JSON.parse(value))));parseBackup(pack({[key]:joined}));adds=adds||joined!==JSON.stringify(cloudCanonical(JSON.parse(account[key])));data[key]=joined}catch(e){try{console.warn('cloud: account copy kept for',key)}catch(_){}}
  }
  if(!adds)return '';
  const merged=pack(data);parseBackup(merged);return merged;
 }catch(e){return ''}
}
// Runs once per sign-in: after it the account owns this device, so cloudWithGuest returns nothing.
function cloudJoinGuest(state,merged){
 cloudApply(merged);cloudSetOwner(state.uid,state.revision||0);cloudBaseline=state.remotePayload;cloudRemember();
 showSmallNotice('أُضيف ما حفظته على هذا الجهاز إلى حسابك');
 const payload=cloudCapture();
 if(new Blob([payload]).size>750000){cloudState.error='تجاوزت البيانات حجم المزامنة المتاح. تبقى بياناتك محفوظة على هذا الجهاز.';cloudUpdateUI();return}
 cloudSend(payload,cloudRevision);
}
// Existing account data is installed automatically; a new account keeps this device's data.
function cloudChooseFirst(state){cloudInstallRemote(state)}

window.onNativeCloud=function(state){
 if(!state||typeof state!=='object'||cloudHandling)return;
 if(!state.uid||state.uid!==cloudState.uid){cloudDeferred=null;cloudLastSubmitted=null;}
 cloudHandling=true;
 try{
  cloudState=state;cloudUpdateUI();
  if(!state.uid){cloudReady=false;if(cloudLogout){cloudLogout=false;cloudApply(JSON.stringify({format:'mushafi-backup',version:1,data:{}}));cloudOwner='';cloudBaseline='';cloudRevision=0;cloudRemember();accountHome()}else if(state.loginInterrupted&&!cloudInterruptedShown){cloudInterruptedShown=true;if(view==='onboarding')showSmallNotice(state.error);else accountHome()}return;}
  if(cloudOwner&&cloudOwner!==state.uid){cloudApply(JSON.stringify({format:'mushafi-backup',version:1,data:{}}));cloudOwner='';cloudBaseline='';cloudRevision=0;cloudRemember();}
  if(state.remotePayload)state.remotePayload=cloudUsable(state.remotePayload);
  if(state.pendingPayload)state.pendingPayload=cloudUsable(state.pendingPayload);
  if(cloudOwner!==state.uid&&state.pendingPayload){const joined=cloudWithGuest(state.pendingPayload);cloudSetOwner(state.uid,state.pendingBase||0);cloudApply(joined||state.pendingPayload);cloudBaseline=state.remotePayload||'';cloudRemember();}
  if(cloudOwner===state.uid)cloudReady=true;
  if(state.status==='conflict'){cloudReady=true;cloudSend(cloudCapture(),cloudRevision);window.AndroidReader?.cloudRetry?.();return;}
  if(state.pending||!state.initialized)return;
  if(cloudOwner!==state.uid){
   if(state.remotePayload){const joined=cloudWithGuest(state.remotePayload);if(joined)cloudJoinGuest(state,joined);else cloudInstallRemote(state)}
   else{cloudSetOwner(state.uid,0);cloudBaseline='';cloudRemember();cloudSend(cloudCapture(),0);}
   return;
  }
  const local=cloudCapture(),revision=state.revision||0;
  // A merged upload may contain changes from the other device. Install them only
  // if this device has not made a newer edit since the acknowledged input.
  if(state.remotePayload&&revision>=cloudRevision&&(local===cloudBaseline||local===state.ackInputPayload||local===state.remotePayload)){
   if(revision>cloudRevision||!cloudEquivalent(local,state.remotePayload))cloudInstallRemote(state);
   else{cloudRevision=revision;cloudBaseline=local;cloudRemember();}
   return;
  }
  if(local!==cloudBaseline)cloudSend(local,cloudRevision);
  else if(!state.remotePayload)cloudSend(local,0);
 }catch(e){cloudState.error='تعذرت المزامنة مؤقتًا. بياناتك محفوظة على هذا الجهاز وستُعاد المحاولة تلقائيًا.';cloudUpdateUI();}
 finally{cloudHandling=false;}
};
// Kept for older navigation callbacks; no restore/choose-version dialog remains.
function cloudShowConflict(){cloudQueue();window.AndroidReader?.cloudRetry?.()}
const cloudStatusLabels={signedOut:'غير مسجّل',connecting:'جارٍ الاتصال بالحساب',offline:'دون اتصال · بياناتك محفوظة محليًا',empty:'جاهز لحفظ بياناتك',ready:'متصل بالحساب',pending:'تغييرات محفوظة على الجهاز، تنتظر المزامنة',syncing:'جارٍ مزامنة بياناتك',synced:'بياناتك متزامنة',conflict:'جارٍ دمج التغييرات تلقائيًا',error:'تعذرت المزامنة مؤقتًا',unavailable:'المزامنة غير متاحة الآن'};
function cloudTime(){return cloudState.lastSync?new Intl.DateTimeFormat(uiLocale(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(cloudState.lastSync)):'لم تكتمل مزامنة بعد'}
function cloudStatusMarkup(){return `<span class="cloud-state-dot ${cloudState.status==='synced'?'online':''}"></span><span>${esc(cloudStatusLabels[cloudState.status]||'جارٍ التحقق من الحساب')}</span>`}
function cloudUpdateUI(){document.querySelectorAll('[data-cloud-status]').forEach(el=>el.innerHTML=cloudStatusMarkup());document.querySelectorAll('[data-cloud-time]').forEach(el=>el.textContent=cloudTime());document.querySelectorAll('[data-cloud-error]').forEach(el=>{el.textContent=cloudState.error||'';el.hidden=!cloudState.error});const root=document.getElementById('cloud-account-body');if(view==='account'&&root){const signed=!!cloudState.uid,previous=root.dataset.signed;if(previous!==String(signed)){cloudRenderAccountBody();return}const button=document.getElementById('cloud-sign-in');if(button){button.disabled=!!cloudState.loginBusy;button.querySelector('span').textContent=cloudState.loginBusy&&cloudLoginProvider!=='apple'?'جارٍ فتح قوقل…':'تسجيل الدخول باستخدام Google'}const appleButton=document.getElementById('cloud-sign-in-apple');if(appleButton){appleButton.disabled=!!cloudState.loginBusy;appleButton.querySelector('span:last-child').textContent=cloudState.loginBusy&&cloudLoginProvider==='apple'?'جارٍ تسجيل الدخول…':'المتابعة باستخدام Apple'}const conflict=document.getElementById('cloud-review-conflict');if(conflict)conflict.hidden=cloudState.status!=='conflict'}}
function cloudRenderAccountBody(){const root=document.getElementById('cloud-account-body');if(!root)return;const signed=!!cloudState.uid;root.dataset.signed=String(signed);root.innerHTML=signed?`<section class="cloud-profile"><span class="cloud-avatar">${uiIcon('check')}</span><h2>${esc(cloudState.name||'حسابك في مصحفي')}</h2><p dir="auto">${esc(cloudState.email||'')}</p><div class="cloud-state" data-cloud-status>${cloudStatusMarkup()}</div><small>آخر مزامنة: <span data-cloud-time>${esc(cloudTime())}</span></small><p class="cloud-error" data-cloud-error ${cloudState.error?'':'hidden'}>${esc(cloudState.error||'')}</p><button class="primary cloud-full-button" onclick="cloudSyncNow()">${uiIcon('repeat')} مزامنة الآن</button></section><section class="content-card cloud-info"><h3>معك، على أجهزتك</h3><p>موضع القراءة، ختمتك، علاماتك، ملاحظاتك، أذكارك وإعداداتك تُحفظ في حسابك. يبقى موضع الختمة مستقلًا عن القراءة العامة.</p><p>تُحفظ تغييراتك تلقائيًا وتظهر على أجهزتك المتصلة دون طلب استعادة. عند انقطاع الإنترنت، تبقى التغييرات محفوظة وتُعاد محاولة إرسالها في الخلفية عند توفر الاتصال.</p><p>صلاحيات التنبيهات وملفات التلاوة المنزلة تبقى خاصة بكل جهاز.</p></section><button class="cloud-sign-out" onclick="cloudConfirmSignOut()">تسجيل الخروج من هذا الجهاز</button>`:`<section class="cloud-profile"><span class="cloud-account-logo">${mushafiBrandIcon()}</span><h2>مصحفك، معك أينما قرأت</h2><p>${window.AndroidReader?.cloudSignInApple?'سجّل الدخول بحساب Apple أو Google لحفظ تقدمك ومكتبتك، واستعادتهما عند دخولك من جوال أو تابلت آخر.':'سجّل بحساب قوقل لحفظ تقدمك ومكتبتك، واستعادتهما عند دخولك من جوال أو تابلت آخر.'}</p><p>تُزامن تفضيلات الصلاة والإقامة؛ أما الموقع التلقائي فخاص بكل جهاز ولا يُرفع إلى الحساب.</p>${window.AndroidReader?.cloudSignInApple?'<button class="cloud-apple-button" id="cloud-sign-in-apple" onclick="cloudLoginApple()">'+cloudAppleMark()+'<span>المتابعة باستخدام Apple</span></button>':''}<button class="cloud-google-button" id="cloud-sign-in" onclick="cloudLogin()"><img src="google-g.svg" alt=""><span>تسجيل الدخول باستخدام Google</span></button><p class="cloud-error" data-cloud-error ${cloudState.error?'':'hidden'}>${esc(cloudState.error||'')}</p><small>بتسجيل الدخول، توافق على حفظ تقدمك ومحتواك وإعداداتك في حسابك للمزامنة. القراءة دون حساب متاحة دائمًا.</small></section>`}
function accountHome(){enterSection('account','n-more');app.innerHTML=sectionHeading('حسابي والمزامنة','تقدّمك ومكتبتك، على أجهزتك','moreHome()')+'<div id="cloud-account-body"></div>';cloudRenderAccountBody();if(cloudState.status==='conflict')cloudShowConflict();revealSection()}
function cloudLogin(){if(cloudState.status==='unavailable'){showSmallNotice('تعذرت تهيئة المزامنة. أعد تشغيل التطبيق ثم حاول مجددًا.');return}if(!window.AndroidReader?.cloudSignIn){showSmallNotice('تسجيل الدخول غير متاح على هذا الجهاز.');return}cloudState.error='';cloudState.loginBusy=true;cloudLoginProvider='google';cloudUpdateUI();AndroidReader.cloudSignIn()}
function cloudAppleMark(){return '<img class="cloud-apple-logo apple-logo-on-dark" src="apple-logo-white.png" alt="" aria-hidden="true"><img class="cloud-apple-logo apple-logo-on-light" src="apple-logo-black.png" alt="" aria-hidden="true">'}
function cloudLoginApple(){if(cloudState.status==='unavailable'){showSmallNotice('تعذرت تهيئة المزامنة. أعد تشغيل التطبيق ثم حاول مجددًا.');return}if(!window.AndroidReader?.cloudSignInApple)return;cloudState.error='';cloudState.loginBusy=true;cloudLoginProvider='apple';cloudUpdateUI();AndroidReader.cloudSignInApple()} function cloudSyncNow(){cloudQueue();window.AndroidReader?.cloudRetry?.();cloudState=cloudReadNative();cloudUpdateUI();if(cloudState.status==='conflict')cloudShowConflict()}
function cloudConfirmSignOut(){cloudQueue();const box=featureSheet('تسجيل الخروج','cloud-sign-out');box.innerHTML=`<p>${cloudState.pending?'توجد تغييرات لم تكتمل مزامنتها. ستبقى محفوظة محليًا لهذا الحساب حتى تعود إليه.':'نسخة حسابك تبقى محفوظة في السحابة.'}</p><p>تُزال بيانات الحساب الظاهرة من هذا الجهاز عند الخروج، وتستطيع استعادتها بتسجيل الدخول مجددًا.</p><button class="primary cloud-full-button" id="cloud-confirm-sign-out">تسجيل الخروج</button>`;box.querySelector('button').onclick=()=>{const session=cloudReadNative();if(!session.uid||session.uid!==cloudState.uid){closeFeatureSheet();window.onNativeCloud(session);showSmallNotice('تغيّرت جلسة الحساب؛ راجع حالتها وأعد المحاولة');return}const owned=!!cloudState.uid&&cloudOwner===cloudState.uid;if(owned){try{const payload=cloudCapture();if(payload!==cloudBaseline||cloudState.pending)cloudSend(payload,cloudRevision)}catch(e){showSmallNotice('تعذر حفظ آخر تغييراتك؛ لم يتم تسجيل الخروج. أعد المحاولة');return}}cloudLogout=owned;cloudChoice=false;closeFeatureSheet();window.AndroidReader?.cloudSignOut?.()}}

const cloudPreviousBack=handleBack;handleBack=function(){if(view==='account'&&!activeSheet){moreHome();return}cloudPreviousBack()};
const cloudPreviousClose=closeFeatureSheet;closeFeatureSheet=function(){if(['cloud-first-choice','cloud-conflict'].includes(activeSheet))cloudChoice=false;cloudPreviousClose()};
setTimeout(()=>{window.onNativeCloud(cloudReadNative())},600);
setInterval(()=>{if(document.hidden)return;if(cloudDeferred&&view!=='reader'&&!activeSheet&&!selectedVerseKey){cloudDeferred=null;window.onNativeCloud(cloudReadNative())}cloudQueue()},1500);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cloudQueue();else window.onNativeCloud(cloudReadNative())});

const cloudAbout=about;about=function(){cloudAbout();const root=document.querySelector('.about')||app;root.querySelectorAll('p').forEach(p=>{if(p.textContent.includes('محفوظة على جهازك فقط')||p.textContent.includes('لا حساب أو إعلانات'))p.textContent='تُحفظ بيانات القراءة والمحفوظات محليًا. عند اختيار تسجيل الدخول بقوقل، تُزامن مواضع القراءة والختمة والعلامات والملاحظات والأذكار والإعدادات عبر Firebase في حسابك. القراءة دون حساب متاحة، ولا توجد إعلانات. صلاحيات التنبيه وملفات الصوت المنزلة خاصة بكل جهاز.'});const section=document.createElement('section');section.innerHTML='<h2>حسابك والمزامنة</h2><p>تسجيل الدخول اختياري. يستخدم قوقل وFirebase هويتك لربط بياناتك بحسابك؛ يظهر اسمك وبريدك في صفحة الحساب. تحفظ خدمة Firebase بيانات المزامنة تحت معرّف حسابك، وتمنع القواعد الحسابات الأخرى من الوصول إليها. يدمج التطبيق التغييرات تلقائيًا بين أجهزتك، ولا يعرض اكتمال المزامنة قبل تأكيد الخادم.</p><p>تسجيل الخروج يزيل بيانات الحساب الظاهرة من هذا الجهاز، وتبقى نسخة الحساب السحابية. التغييرات غير المرسلة تبقى محليًا مرتبطة بحسابها لإعادة المحاولة عند الرجوع إليه.</p>';section.className='info-card';root.append(section);root.querySelectorAll('h2').forEach(h=>{if(h.textContent==='بياناتك على جهازك')h.textContent='بياناتك ومزامنتها'});root.querySelectorAll('p').forEach(p=>{if(p.textContent.includes('دون رفعها لخدمة خارجية'))p.textContent=p.textContent.replace('تُحفظ الإحداثيات محليًا لحساب المواقيت دون رفعها لخدمة خارجية.','تُحفظ الإحداثيات محليًا لحساب المواقيت. عند تسجيل الدخول والمزامنة تُحفظ إعدادات الصلاة، ومنها الموقع أو المدينة المختارة، في حسابك لاستعادتها على أجهزتك.')})};

// Account erasure requires explicit confirmation and fresh Google reauthentication.
let accountDeletionHandled=false;
const deletionPreviousQueue=cloudQueue;cloudQueue=function(){if(cloudState.deleteBusy||cloudState.deletionPending)return;deletionPreviousQueue()};
const deletionPreviousUpdate=cloudUpdateUI;cloudUpdateUI=function(){deletionPreviousUpdate();document.querySelectorAll('[data-delete-status]').forEach(el=>{el.textContent=cloudState.deleteError||'';el.hidden=!cloudState.deleteError});document.querySelectorAll('[data-account-delete]').forEach(el=>{el.disabled=!!cloudState.deleteBusy;el.textContent=cloudState.deleteBusy?'جارٍ التحقق والحذف…':cloudState.deletionPending?'إكمال حذف الحساب':'حذف حسابي وبياناتي'});document.querySelectorAll('.cloud-full-button:not([data-account-delete]),.cloud-sign-out').forEach(el=>el.disabled=!!(cloudState.deleteBusy||cloudState.deletionPending))};
const deletionPreviousRender=cloudRenderAccountBody;cloudRenderAccountBody=function(){deletionPreviousRender();if(!cloudState.uid)return;const root=document.getElementById('cloud-account-body');const box=document.createElement('section');box.className='content-card cloud-info account-delete-card';box.innerHTML='<h3>إدارة حسابك</h3><p data-provider>يمكنك حذف حساب مصحفي وبياناته المتزامنة نهائيًا. لا يُحذف حسابك في قوقل.</p><p data-delete-status class="cloud-error" hidden></p><button class="action cloud-full-button" data-account-delete onclick="cloudConfirmDeleteAccount()">حذف حسابي وبياناتي</button>';root.append(box);deletionPreviousUpdate();document.querySelector('[data-account-delete]').disabled=!!cloudState.deleteBusy;if(cloudState.deleteError){const error=box.querySelector('[data-delete-status]');error.textContent=cloudState.deleteError;error.hidden=false}if(cloudState.deletionPending){box.querySelector('button').textContent='إكمال حذف الحساب';box.insertAdjacentHTML('afterbegin','<p class="cloud-error">الحذف غير مكتمل. المزامنة موقوفة إلى أن تنتهي العملية.</p>')}cloudUpdateUI()};
function cloudConfirmDeleteAccount(){if(cloudState.deleteBusy||!cloudState.uid)return;const box=featureSheet('حذف الحساب وبياناته','account-delete');box.innerHTML='<p>سيُحذف حساب مصحفي ونسخة السحابة: موضع القراءة والختمة والمحفوظات والملاحظات والأذكار والإعدادات. تُزال بيانات الحساب الظاهرة من هذا الجهاز بعد نجاح الحذف.</p><p data-provider>العملية نهائية. حساب قوقل نفسه يبقى كما هو. ستختار حساب قوقل الحالي مرة أخرى للتحقق من الملكية.</p><label class="account-delete-confirm"><input type="checkbox" id="account-delete-agree">أفهم أن حذف الحساب وبياناته نهائي</label><p class="cloud-error" data-delete-status hidden></p><button class="primary cloud-full-button" id="account-delete-submit" disabled>التحقق بقوقل وحذف حسابي</button>';const button=box.querySelector('button');box.querySelector('input').onchange=e=>button.disabled=!e.target.checked;button.onclick=()=>{if(!box.querySelector('input').checked||cloudState.deleteBusy)return;if(!window.AndroidReader?.cloudDeleteAccount){showSmallNotice('حذف الحساب يتطلب تحديث التطبيق');return}button.disabled=true;closeFeatureSheet();cloudState.deleteBusy=true;cloudState.deleteError='';cloudUpdateUI();AndroidReader.cloudDeleteAccount()}}
cloudStatusLabels.deleting='جارٍ حذف الحساب';cloudStatusLabels.deletionPending='حذف الحساب غير مكتمل';cloudStatusLabels.deleted='حُذف الحساب وبياناته';
const deletionPreviousState=window.onNativeCloud;window.onNativeCloud=function(state){if(state&&(state.deleteBusy||state.deletionPending)){cloudState=state;cloudReady=false;cloudUpdateUI();return;}if(state?.uid&&!state.deletionSucceeded&&!state.accountRemoved)accountDeletionHandled=false;const erased=!!(state?.deletionSucceeded||state?.accountRemoved),firstErased=erased&&!accountDeletionHandled;if(firstErased){accountDeletionHandled=true;cloudLogout=true}if(state&&!state.uid&&cloudOwner&&(['signedOut','deleted'].includes(state.status)||erased))cloudLogout=true;deletionPreviousState(state);if(firstErased){window.AndroidReader?.cloudDeletionAcknowledged?.();if(view!=='account')accountHome();showSmallNotice(state.deletionSucceeded?'حُذف حساب مصحفي وبياناته بنجاح':'انتهت جلسة هذا الحساب؛ أُزيلت بياناته الظاهرة من الجهاز')}};

// Observe both localStorage.foo assignments and setItem/removeItem. Journal at the
// end of each action, instead of waiting for a polling interval or screen exit.
(function observeCloudStorage(){
 const storage=window.localStorage;let queued=false;
 function changed(key,before){if(!cloudKeys.includes(String(key))||before===storage.getItem(key)||cloudApplying)return;if(queued)return;queued=true;Promise.resolve().then(()=>{queued=false;cloudQueue()});}
 const proxy=new Proxy(storage,{
  get(target,key){if(key==='setItem')return(k,v)=>{const before=target.getItem(k);target.setItem(k,v);changed(k,before)};if(key==='removeItem')return k=>{const before=target.getItem(k);target.removeItem(k);changed(k,before)};if(key==='clear')return()=>{target.clear();if(!cloudApplying)Promise.resolve().then(cloudQueue)};const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;},
  set(target,key,value){const before=target.getItem(key);target.setItem(key,value);changed(key,before);return true;},
  deleteProperty(target,key){const before=target.getItem(key);target.removeItem(key);changed(key,before);return true;}
 });
 Object.defineProperty(window,'localStorage',{configurable:true,value:proxy});
})();

/* Accounts signed in with Apple see Apple, not Google, in the deletion wording. */
(function(){const viaApple=()=>!!cloudState&&cloudState.signedWith==='apple';
// Run on every update too: the provider can arrive a moment after the page is drawn.
const card=()=>{const p=viaApple()&&document.querySelector('.account-delete-card p[data-provider]');if(p){p.removeAttribute('data-provider');p.textContent='يمكنك حذف حساب مصحفي وبياناته المتزامنة نهائيًا. لا يُحذف حساب Apple الخاص بك.'}};
const baseUpdate=cloudUpdateUI;cloudUpdateUI=function(){baseUpdate();card()};
const baseConfirm=cloudConfirmDeleteAccount;cloudConfirmDeleteAccount=function(){baseConfirm();if(!viaApple())return;const box=document.getElementById('sheet-content');if(!box)return;const p=box.querySelector('p[data-provider]');if(p)p.textContent='العملية نهائية. حساب Apple نفسه يبقى كما هو، وستؤكد هويتك بتسجيل الدخول بـ Apple مرة أخرى.';const b=box.querySelector('#account-delete-submit');if(b)b.textContent='التحقق بـ Apple وحذف حسابي'};})();
