// Written for old Android WebViews too (ES2015, no optional chaining): checked in CI (website-final.yml, acorn --ecma2015).
// Website version only (com.mushafi.app): the official move to Google Play and the end of this version.
// Native (WebsiteSunset) decides from a date set remotely in the update manifest; until that date is published nothing
// shows. Never shown in the Google Play build or on iOS (no AndroidReader.websiteSunset there). Nothing is deleted.
(function(){
'use strict';
const PLAY_WEB='https://play.google.com/store/apps/details?id=com.mohammedasif.mushafi',SEEN='websiteSunsetSeen';
const T={
ar:{badge:'إعلان رسمي',title:'انتقل مصحفي إلى Google Play',lead:'أصبحت النسخة الرسمية من مصحفي متاحة عبر متجر Google Play، لضمان حصولك على التحديثات والتحسينات القادمة.',stopsOn:'ستتوقف هذه النسخة بتاريخ',days:'الأيام المتبقية',next:'حمّل النسخة الرسمية الآن، وبعد التأكد من تثبيتها يمكنك حذف النسخة القديمة بنفسك.',separate:'تنبيه: النسختان تطبيقان منفصلان، ولا تنتقل بياناتك المحلية تلقائيًا.',play:'تحميل من Google Play',open:'فتح مصحفي من Google Play',later:'تذكيري لاحقًا',endTitle:'توقفت نسخة الموقع',endBody:'توقفت هذه النسخة من مصحفي بتاريخ {date}. حمّل النسخة الرسمية من Google Play لمتابعة قراءتك وأذكارك وتنبيهاتك.',endNote:'لم نحذف هذا التطبيق ولا بياناته، ويمكنك حذفه بنفسك بعد تثبيت النسخة الرسمية. توقفت جميع تنبيهات هذه النسخة حتى لا تتكرر مع نسخة Google Play.',retry:'تحقق من الحالة مجددًا',noPlay:'جهازك لا يدعم نسخة Google Play (تتطلب Android 7 ومتجر Google Play)، لذلك تبقى هذه النسخة تعمل على جهازك دون تحديثات جديدة.',noPlayTitle:'انتهى دعم هذه النسخة',ok:'حسنًا',fail:'تعذّر فتح Google Play. افتح المتجر وابحث عن «مصحفي»، أو انسخ الرابط:',copy:'نسخ الرابط',copied:'نُسخ الرابط',backup:'حفظ نسخة احتياطية من بياناتي'},
en:{badge:'Official notice',title:'Mushafi has moved to Google Play',lead:'The official version of Mushafi is now available on Google Play, so you keep getting future updates and improvements.',stopsOn:'This version stops working on',days:'Days left',next:'Install the official version now. Once you are sure it is installed, you can delete this old version yourself.',separate:'Note: the two versions are separate apps, and your local data does not move over automatically.',play:'Download from Google Play',open:'Open Mushafi from Google Play',later:'Remind me later',endTitle:'The website version has stopped',endBody:'This version of Mushafi stopped on {date}. Install the official version from Google Play to continue your reading, adhkar and alerts.',endNote:'We have not deleted this app or its data; you can delete it yourself once the official version is installed. All alerts of this version have stopped so they do not repeat with the Google Play version.',retry:'Check again',noPlay:'Your phone cannot run the Google Play version (it needs Android 7 and the Play Store), so this version keeps working here without new updates.',noPlayTitle:'This version is no longer supported',ok:'OK',fail:'Google Play could not be opened. Open the Play Store and search for “Mushafi”, or copy the link:',copy:'Copy link',copied:'Link copied',backup:'Save a backup of my data'},
fr:{badge:'Annonce officielle',title:'Mushafi est désormais sur Google Play',lead:'La version officielle de Mushafi est disponible sur Google Play, pour que vous receviez les prochaines mises à jour et améliorations.',stopsOn:'Cette version cessera de fonctionner le',days:'Jours restants',next:'Installez la version officielle dès maintenant. Une fois qu’elle est bien installée, vous pourrez supprimer vous-même l’ancienne version.',separate:'Attention : les deux versions sont des applications distinctes, et vos données locales ne sont pas transférées automatiquement.',play:'Télécharger sur Google Play',open:'Ouvrir Mushafi de Google Play',later:'Me le rappeler plus tard',endTitle:'La version du site est arrêtée',endBody:'Cette version de Mushafi s’est arrêtée le {date}. Installez la version officielle depuis Google Play pour poursuivre votre lecture, vos adhkar et vos alertes.',endNote:'Nous n’avons supprimé ni cette application ni ses données ; vous pourrez la supprimer vous-même après avoir installé la version officielle. Toutes les alertes de cette version sont arrêtées pour ne pas faire doublon avec la version Google Play.',retry:'Vérifier à nouveau',noPlay:'Votre téléphone ne peut pas utiliser la version Google Play (Android 7 et Play Store requis) : cette version continue donc de fonctionner ici, sans nouvelles mises à jour.',noPlayTitle:'Cette version n’est plus prise en charge',ok:'D’accord',fail:'Impossible d’ouvrir Google Play. Ouvrez le Play Store et cherchez « Mushafi », ou copiez le lien :',copy:'Copier le lien',copied:'Lien copié',backup:'Enregistrer une sauvegarde de mes données'},
tr:{badge:'Resmî duyuru',title:'Mushafi Google Play’e taşındı',lead:'Mushafi’nin resmî sürümü artık Google Play’de; böylece gelecek güncellemeleri ve iyileştirmeleri almaya devam edersiniz.',stopsOn:'Bu sürümün çalışmayı durduracağı tarih',days:'Kalan gün',next:'Resmî sürümü şimdi yükleyin. Yüklendiğinden emin olduktan sonra eski sürümü kendiniz silebilirsiniz.',separate:'Dikkat: iki sürüm ayrı uygulamalardır ve cihazınızdaki verileriniz otomatik olarak aktarılmaz.',play:'Google Play’den indir',open:'Google Play’deki Mushafi’yi aç',later:'Daha sonra hatırlat',endTitle:'Web sitesi sürümü durduruldu',endBody:'Mushafi’nin bu sürümü {date} tarihinde durdu. Okumanıza, zikirlerinize ve bildirimlerinize devam etmek için resmî sürümü Google Play’den yükleyin.',endNote:'Bu uygulamayı ve verilerini silmedik; resmî sürümü yükledikten sonra kendiniz silebilirsiniz. Google Play sürümüyle tekrarlanmaması için bu sürümün tüm bildirimleri durduruldu.',retry:'Yeniden kontrol et',noPlay:'Telefonunuz Google Play sürümünü çalıştıramıyor (Android 7 ve Play Store gerekir); bu nedenle bu sürüm burada yeni güncelleme almadan çalışmaya devam eder.',noPlayTitle:'Bu sürüm artık desteklenmiyor',ok:'Tamam',fail:'Google Play açılamadı. Play Store’u açıp «Mushafi» diye arayın ya da bağlantıyı kopyalayın:',copy:'Bağlantıyı kopyala',copied:'Bağlantı kopyalandı',backup:'Verilerimin yedeğini kaydet'},
ur:{badge:'سرکاری اعلان',title:'مصحفی Google Play پر منتقل ہو گیا ہے',lead:'مصحفی کا سرکاری ورژن اب Google Play پر دستیاب ہے، تاکہ آپ کو آئندہ اپ ڈیٹس اور بہتریاں ملتی رہیں۔',stopsOn:'یہ ورژن اس تاریخ کو بند ہو جائے گا',days:'باقی دن',next:'ابھی سرکاری ورژن انسٹال کریں۔ انسٹال ہونے کی تسلی کے بعد آپ پرانا ورژن خود حذف کر سکتے ہیں۔',separate:'توجہ: دونوں ورژن الگ الگ ایپس ہیں، اور آپ کا مقامی ڈیٹا خود بخود منتقل نہیں ہوتا۔',play:'Google Play سے ڈاؤن لوڈ کریں',open:'Google Play والا مصحفی کھولیں',later:'بعد میں یاد دلائیں',endTitle:'ویب سائٹ ورژن بند ہو گیا',endBody:'مصحفی کا یہ ورژن {date} کو بند ہو گیا۔ اپنی تلاوت، اذکار اور اطلاعات جاری رکھنے کے لیے Google Play سے سرکاری ورژن انسٹال کریں۔',endNote:'ہم نے یہ ایپ یا اس کا ڈیٹا حذف نہیں کیا؛ سرکاری ورژن انسٹال کرنے کے بعد آپ اسے خود حذف کر سکتے ہیں۔ اس ورژن کی تمام اطلاعات بند کر دی گئی ہیں تاکہ Google Play ورژن کے ساتھ دہرائی نہ جائیں۔',retry:'دوبارہ جانچیں',noPlay:'آپ کا فون Google Play ورژن نہیں چلا سکتا (Android 7 اور Play Store ضروری ہیں)، اس لیے یہ ورژن یہاں نئی اپ ڈیٹس کے بغیر چلتا رہے گا۔',noPlayTitle:'یہ ورژن اب معاون نہیں',ok:'ٹھیک ہے',fail:'Google Play نہیں کھل سکا۔ Play Store کھول کر «مصحفی» تلاش کریں، یا لنک کاپی کریں:',copy:'لنک کاپی کریں',copied:'لنک کاپی ہو گیا',backup:'اپنے ڈیٹا کا بیک اپ محفوظ کریں'},
bn:{badge:'আনুষ্ঠানিক ঘোষণা',title:'মুসহাফি Google Play-তে চলে গেছে',lead:'মুসহাফির অফিসিয়াল সংস্করণ এখন Google Play-তে পাওয়া যাচ্ছে, যাতে আপনি আগামী আপডেট ও উন্নতিগুলো পেতে থাকেন।',stopsOn:'এই সংস্করণ বন্ধ হবে',days:'বাকি দিন',next:'এখনই অফিসিয়াল সংস্করণটি ইনস্টল করুন। ইনস্টল হয়েছে নিশ্চিত হওয়ার পর পুরনো সংস্করণটি আপনি নিজেই মুছে ফেলতে পারবেন।',separate:'সতর্কতা: দুটি সংস্করণ আলাদা অ্যাপ, এবং আপনার ডিভাইসের ডেটা স্বয়ংক্রিয়ভাবে স্থানান্তরিত হয় না।',play:'Google Play থেকে ডাউনলোড করুন',open:'Google Play-এর মুসহাফি খুলুন',later:'পরে মনে করিয়ে দিন',endTitle:'ওয়েবসাইট সংস্করণ বন্ধ হয়েছে',endBody:'মুসহাফির এই সংস্করণ {date} তারিখে বন্ধ হয়েছে। তিলাওয়াত, যিকির ও সতর্কবার্তা চালিয়ে যেতে Google Play থেকে অফিসিয়াল সংস্করণটি ইনস্টল করুন।',endNote:'আমরা এই অ্যাপ বা এর ডেটা মুছিনি; অফিসিয়াল সংস্করণ ইনস্টলের পর আপনি নিজেই এটি মুছতে পারবেন। Google Play সংস্করণের সাথে যেন দুবার না আসে, তাই এই সংস্করণের সব সতর্কবার্তা বন্ধ করা হয়েছে।',retry:'আবার যাচাই করুন',noPlay:'আপনার ফোনে Google Play সংস্করণ চলবে না (Android 7 ও Play Store প্রয়োজন), তাই এই সংস্করণ নতুন আপডেট ছাড়াই এখানে চলতে থাকবে।',noPlayTitle:'এই সংস্করণ আর সমর্থিত নয়',ok:'ঠিক আছে',fail:'Google Play খোলা যায়নি। Play Store খুলে «মুসহাফি» খুঁজুন, অথবা লিংক কপি করুন:',copy:'লিংক কপি করুন',copied:'লিংক কপি হয়েছে',backup:'আমার ডেটার ব্যাকআপ সংরক্ষণ করুন'},
ru:{badge:'Официальное объявление',title:'Мушафи переехал в Google Play',lead:'Официальная версия Мушафи теперь доступна в Google Play — так вы будете получать будущие обновления и улучшения.',stopsOn:'Эта версия перестанет работать',days:'Осталось дней',next:'Установите официальную версию сейчас. Убедившись, что она установлена, вы сможете сами удалить старую версию.',separate:'Внимание: это два разных приложения, и ваши данные на устройстве не переносятся автоматически.',play:'Скачать в Google Play',open:'Открыть Мушафи из Google Play',later:'Напомнить позже',endTitle:'Версия с сайта остановлена',endBody:'Эта версия Мушафи прекратила работу {date}. Установите официальную версию из Google Play, чтобы продолжить чтение, азкары и напоминания.',endNote:'Мы не удаляли ни это приложение, ни его данные; вы сможете удалить его сами после установки официальной версии. Все уведомления этой версии отключены, чтобы они не повторялись с версией из Google Play.',retry:'Проверить снова',noPlay:'Ваш телефон не поддерживает версию из Google Play (нужны Android 7 и Play Маркет), поэтому эта версия продолжит работать здесь без новых обновлений.',noPlayTitle:'Эта версия больше не поддерживается',ok:'Хорошо',fail:'Не удалось открыть Google Play. Откройте Play Маркет и найдите «Мушафи» или скопируйте ссылку:',copy:'Копировать ссылку',copied:'Ссылка скопирована',backup:'Сохранить резервную копию данных'},
am:{badge:'ይፋዊ ማስታወቂያ',title:'Mushafi ወደ Google Play ተዛውሯል',lead:'የMushafi ይፋዊ ስሪት አሁን በGoogle Play ላይ ይገኛል፤ ወደፊት የሚመጡ ዝማኔዎችንና ማሻሻያዎችን እንዲያገኙ።',stopsOn:'ይህ ስሪት የሚቆምበት ቀን',days:'የቀሩ ቀናት',next:'ይፋዊውን ስሪት አሁን ይጫኑ። መጫኑን ካረጋገጡ በኋላ የቀድሞውን ስሪት ራስዎ መሰረዝ ይችላሉ።',separate:'ማሳሰቢያ፦ ሁለቱ ስሪቶች የተለያዩ መተግበሪያዎች ናቸው፤ በስልክዎ ላይ ያለው ውሂብ በራሱ አይዛወርም።',play:'ከGoogle Play ያውርዱ',open:'የGoogle Playን Mushafi ክፈት',later:'በኋላ አስታውሰኝ',endTitle:'የድረ-ገጹ ስሪት ቆሟል',endBody:'ይህ የMushafi ስሪት በ{date} ቆሟል። ንባብዎን፣ ዚክሮችዎንና ማሳወቂያዎችዎን ለመቀጠል ይፋዊውን ስሪት ከGoogle Play ይጫኑ።',endNote:'ይህን መተግበሪያም ሆነ ውሂቡን አልሰረዝንም፤ ይፋዊውን ስሪት ከጫኑ በኋላ ራስዎ መሰረዝ ይችላሉ። ከGoogle Play ስሪት ጋር እንዳይደጋገሙ የዚህ ስሪት ማሳወቂያዎች በሙሉ ቆመዋል።',retry:'እንደገና አረጋግጥ',noPlay:'ስልክዎ የGoogle Play ስሪትን ማስኬድ አይችልም (Android 7 እና Play መደብር ያስፈልጋሉ)፤ ስለዚህ ይህ ስሪት አዲስ ዝመና ሳይኖረው እዚህ መሥራቱን ይቀጥላል።',noPlayTitle:'ይህ ስሪት ከእንግዲህ አይደገፍም',ok:'እሺ',fail:'Google Play መክፈት አልተቻለም። Play መደብርን ከፍተው «Mushafi» ብለው ይፈልጉ፣ ወይም አገናኙን ይቅዱ፦',copy:'አገናኙን ቅዳ',copied:'አገናኙ ተቀድቷል',backup:'የውሂቤን የመጠባበቂያ ቅጂ አስቀምጥ'}};
const LOCALE=l=>l+'-u-ca-gregory'; // same locale as the rest of the app (uiLocale()), always the Gregorian calendar
function lang(){try{const l=typeof uiLocale==='function'?uiLocale():'ar';return T[l]?l:'en'}catch(e){return 'ar'}}
function t(k){const v=T[lang()][k];return v==null?T.en[k]:v}
function dir(){return ['ar','ur'].includes(lang())?'rtl':'ltr'}
function fmtDate(ms){try{return new Intl.DateTimeFormat(LOCALE(lang()),{day:'numeric',month:'long',year:'numeric',calendar:'gregory'}).format(new Date(ms))}catch(e){return new Date(ms).toISOString().slice(0,10)}}
function fmtNum(n){try{return new Intl.NumberFormat(LOCALE(lang())).format(n)}catch(e){return String(n)}}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function pad2(n){return n<10?'0'+n:String(n)}
function localDay(d){d=d||new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())}
function daysBetween(a,b){return Math.round((Date.parse(b+'T12:00:00')-Date.parse(a+'T12:00:00'))/864e5)}
/** The native decision, or null when nothing applies (Play build, iOS, browser, not announced, malformed). */
function read(){
 try{const r=window.AndroidReader;if(!r||typeof r.websiteSunset!=='function'||(typeof r.isPlayStoreBuild==='function'&&r.isPlayStoreBuild()===true))return null;
  const s=JSON.parse(r.websiteSunset()||'{}');if(!s||!['countdown','ended'].includes(s.phase)||!Number.isFinite(s.endsAt))return null;
  s.daysLeft=Math.max(0,Math.floor(+s.daysLeft||0));return s}catch(e){return null}
}
/** First time for a date; then every third day; every day in the last week. Never more than once a day. */
function remindDue(s,rec,today){
 if(!rec||rec.endsAt!==s.endsAt)return true;
 if(rec.day===today)return false;
 if(s.daysLeft<=7)return true;
 return Math.abs(daysBetween(rec.day,today))>=3;
}
function readSeen(){try{return JSON.parse(localStorage.getItem(SEEN)||'null')}catch(e){return null}}
let guard=null; // while the notice is open, sheets the app opens later (e.g. the Friday guide) must not cover it
function shield(el,o){if(el===o||el.nodeType!==1||el.inert)return;el.inert=true;const own=!el.hasAttribute('aria-hidden');if(own)el.setAttribute('aria-hidden','true');el.setAttribute('data-sunset-inert',own?'aria':'')}
function guardOpen(o){if(guard)guard.disconnect();if(typeof MutationObserver!=='function')return;
 guard=new MutationObserver(()=>{if(!o.isConnected)return;Array.prototype.forEach.call(document.body.children,el=>shield(el,o));
  if(o.inert||o.hasAttribute('aria-hidden')){o.inert=false;o.removeAttribute('aria-hidden')}
  if(o!==document.body.lastElementChild)document.body.appendChild(o)});
 guard.observe(document.body,{childList:true});guard.observe(o,{attributes:true,attributeFilter:['inert','aria-hidden']})}
function close(){if(guard){guard.disconnect();guard=null}const o=document.getElementById('website-sunset');if(!o)return;o.remove();Array.prototype.forEach.call(document.querySelectorAll('[data-sunset-inert]'),el=>{el.inert=false;if(el.getAttribute('data-sunset-inert')==='aria')el.removeAttribute('aria-hidden');el.removeAttribute('data-sunset-inert')});document.documentElement.classList.remove('website-sunset-open')}
function openPlay(installed){
 let ok=false;try{ok=installed?!!AndroidReader.openGooglePlayVersion():!!AndroidReader.openGooglePlayListing()}catch(e){ok=false}
 const box=document.querySelector('#website-sunset .ws-fallback');if(box)box.hidden=ok;
}
function copyLink(btn){
 const done=()=>{btn.textContent=t('copied')};
 try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(PLAY_WEB).then(done,fallback);return}}catch(e){}
 fallback();
 function fallback(){try{const a=document.createElement('textarea');a.value=PLAY_WEB;a.setAttribute('readonly','');a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();done()}catch(e){}}
}
function render(s,mode){
 close();
 const o=document.createElement('div');o.id='website-sunset';o.className='ws-overlay ws-'+mode;o.dir=dir();o.lang=lang();o.setAttribute('translate','no');
 const date=esc(fmtDate(s.endsAt)),playBtn=s.canMove?`<button class="ws-primary" type="button" data-act="play">${esc(s.playInstalled?t('open'):t('play'))}</button>`:'';
 const backupBtn=typeof window.exportAppBackup==='function'?`<button class="ws-secondary" type="button" data-act="backup">${esc(t('backup'))}</button>`:'';
 const icon='<span class="ws-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.8v16.4L19.6 12z"/></svg></span>';
 const fallback=`<div class="ws-fallback" hidden><p>${esc(t('fail'))}</p><div class="ws-link" dir="ltr">${esc(PLAY_WEB)}</div><button class="ws-secondary" type="button" data-act="copy">${esc(t('copy'))}</button></div>`;
 let inner;
 if(mode==='notice'){
  inner=`<div class="ws-badge">${esc(t('badge'))}</div>${icon}<h2 id="ws-title" tabindex="-1">${esc(t('title'))}</h2><p class="ws-lead">${esc(t('lead'))}</p>`+
   `<div class="ws-when"><span class="ws-when-label">${esc(t('stopsOn'))}</span><b class="ws-date">${date}</b>`+
   `<div class="ws-count" role="timer" aria-live="off"><strong>${esc(fmtNum(s.daysLeft))}</strong><span>${esc(t('days'))}</span></div></div>`+
   (s.canMove?`<p>${esc(t('next'))}</p><p class="ws-warn">${esc(t('separate'))}</p>`:`<p class="ws-warn">${esc(t('noPlay'))}</p>`)+
   `${playBtn}${fallback}<button class="ws-secondary" type="button" data-act="later">${esc(t('later'))}</button>`;
 }else if(mode==='end'){
  inner=`${icon}<h2 id="ws-title" tabindex="-1">${esc(t('endTitle'))}</h2><p>${esc(t('endBody')).replace('{date}','<b>'+date+'</b>')}</p><p class="ws-warn">${esc(t('separate'))}</p>${playBtn}${fallback}${backupBtn}<p class="ws-small">${esc(t('endNote'))}</p><button class="ws-link-btn" type="button" data-act="retry">${esc(t('retry'))}</button>`;
 }else{ // ended, but this phone cannot run the Play version: told, never blocked
  inner=`${icon}<h2 id="ws-title" tabindex="-1">${esc(t('noPlayTitle'))}</h2><p class="ws-warn">${esc(t('noPlay'))}</p><button class="ws-secondary" type="button" data-act="later">${esc(t('ok'))}</button>`;
 }
 o.innerHTML=`<section class="ws-card" role="${mode==='end'?'alertdialog':'dialog'}" aria-modal="true" aria-labelledby="ws-title">${inner}</section>`;
 o.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='play')openPlay(!!s.playInstalled);else if(a==='copy')copyLink(b);else if(a==='later')close();
  else if(a==='backup'){try{window.exportAppBackup()}catch(err){}}
  else if(a==='retry'){b.disabled=true;try{AndroidReader.refreshWebsiteSunset()}catch(err){}setTimeout(()=>{b.disabled=false},4000)}});
 Array.prototype.forEach.call(document.body.children,el=>shield(el,o)) // aria-hidden too: older WebViews have no inert
 document.body.appendChild(o);guardOpen(o);document.documentElement.classList.add('website-sunset-open');
 requestAnimationFrame(()=>{const h=o.querySelector('#ws-title');if(h)h.focus({preventScroll:true})});
}
let bootGaveUp=false; // the app never finished starting (seen with very old WebViews): show the notice anyway
function ready(){const h=document.documentElement,b=document.body;return (bootGaveUp||!h.classList.contains('app-booting'))&&!h.classList.contains('welcome-pending')&&!(b&&b.classList.contains('welcome-pending'))}
function evaluate(){
 const s=read(),open=document.getElementById('website-sunset');
 if(!s){if(open)close();return}
 if(s.phase==='ended'&&s.block){if(!open||!open.classList.contains('ws-end'))render(s,'end');return}
 if(open&&open.classList.contains('ws-end'))close(); // the date was extended or the end cancelled
 if(!ready()||open)return;
 const today=localDay(),rec=readSeen();
 if(s.phase==='ended'){if(!rec||rec.endsAt!==s.endsAt||rec.day!==today||rec.mode!=='ended'){localStorage.setItem(SEEN,JSON.stringify({endsAt:s.endsAt,day:today,mode:'ended'}));render(s,'notice-ended')}return}
 if(remindDue(s,rec,today)){localStorage.setItem(SEEN,JSON.stringify({endsAt:s.endsAt,day:today,mode:'countdown'}));render(s,'notice')}
}
window.websiteSunsetCheck=evaluate;
window.onWebsiteSunset=()=>evaluate();
window.__websiteSunsetTest={remindDue,read,T};
const start=()=>{evaluate();let tries=0;const iv=setInterval(()=>{tries++;if(ready()||tries>40){clearInterval(iv);if(!ready())bootGaveUp=true;evaluate()}},500)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(evaluate,400)});
})();
