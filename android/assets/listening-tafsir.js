'use strict';
let listeningTafsirSession=null;
function listeningTafsirInfo(key){
 const text=tafsirOf(key);if(!text&&!MushafiData.ready('tafsir')){MushafiData.load('tafsir').then(renderListeningTafsir,()=>{});return null}if(!text||!versePages[key]||+key.split(':')[0]!==surahState.chapter)return null;
 const [chapter,verse]=key.split(':').map(Number),range=tafsirSharedRange(key);
 return {text,reference:range.start===range.end?'الآية '+ar(verse):'الآيات '+ar(range.start)+'–'+ar(range.end),chapter};
}
// Other languages read the published translation of the verse's meanings (the one the Mushaf shows, credited to its
// translator); the tafsir itself is Arabic only and is never machine translated. Null in Arabic or until it is loaded.
let listeningMeaningFailed='';
function listeningMeaning(key){
 if(uiLocale()==='ar'||!key)return null;const data=quranMeaningData(),language=quranMeaningLocale();
 if(!data){if(listeningMeaningFailed!==language)ensureQuranMeanings().then(renderListeningTafsir,()=>{listeningMeaningFailed=language;renderListeningTafsir()});return null}
 return {text:data.verses[key],translator:data.translator,language,dir:language==='ur'?'rtl':'ltr'};
}
function renderListeningTafsir(){
 const target=document.querySelector('[data-listening-verse]');if(!target)return;
 target.querySelector('.listening-tafsir')?.remove();const info=listeningTafsirInfo(surahDisplayKey());if(!info)return;
 const section=document.createElement('section');section.className='listening-tafsir';section.setAttribute('aria-label','التفسير الميسر');
 const hidden=localStorage.listenTafsirVisible==='0',meaning=listeningMeaning(surahDisplayKey());if(!meaning&&uiLocale()!=='ar'&&listeningMeaningFailed!==quranMeaningLocale())return;
 section.innerHTML='<div class="listening-tafsir-heading"><span></span><button type="button" data-tafsir-visibility></button></div><p class="listening-tafsir-preview"></p><button type="button" class="listening-tafsir-more">عرض التفسير كاملًا</button>';
 section.querySelector('.listening-tafsir-heading span').textContent='التفسير الميسّر'+(info.reference.startsWith('الآيات')?' · '+info.reference:'');
 section.querySelector('.listening-tafsir-preview').textContent=info.text;
 if(meaning){
  section.setAttribute('aria-label','ترجمة معاني الآية');section.querySelector('.listening-tafsir-heading span').textContent='ترجمة معاني الآية';section.querySelector('.listening-tafsir-more').textContent='عرض الترجمة والتفسير العربي';
  const preview=section.querySelector('.listening-tafsir-preview');preview.textContent=meaning.text;preview.lang=meaning.language;preview.dir=meaning.dir;preview.classList.add('is-meaning');
  const by=document.createElement('small');by.className='listening-meaning-by';by.lang=meaning.language;by.dir='auto';by.translate=false;by.dataset.noTranslate='';by.textContent=meaning.translator;preview.after(by);
 }
 section.classList.toggle('tafsir-collapsed',hidden);const toggle=section.querySelector('[data-tafsir-visibility]');toggle.textContent=hidden?(meaning?'إظهار الترجمة':'إظهار التفسير'):'إخفاء';toggle.setAttribute('aria-expanded',String(!hidden));
 toggle.onclick=()=>{localStorage.listenTafsirVisible=localStorage.listenTafsirVisible==='0'?'1':'0';renderListeningTafsir()};
 section.querySelector('.listening-tafsir-more').onclick=()=>openListeningTafsir();target.append(section);
}
const listeningTafsirVerseUpdate=updateListeningVerse;
updateListeningVerse=function(){const before=document.querySelector('[data-listening-verse]')?.dataset.displayedKey;listeningTafsirVerseUpdate();const target=document.querySelector('[data-listening-verse]');if(target&&(before!==target.dataset.displayedKey||!target.querySelector('.listening-tafsir')))renderListeningTafsir()};
document.addEventListener('mushafi-language-changed',()=>{listeningMeaningFailed='';renderListeningTafsir()});
var fillListeningTafsir;
function finishListeningTafsir(){
 const session=listeningTafsirSession;if(!session)return;
 if(view!=='surah-listen'||surahState.reader!==session.reader||surahState.chapter!==session.chapter){listeningTafsirSession=null;if(activeSheet==='listening-tafsir')closeFeatureSheet();return;}
 if(['stopped','ended','error'].includes(surahState.status)){if(!session.closed)fillListeningTafsir(session,surahState.key||session.key);listeningTafsirSession=null;return;}
 if(surahState.status==='paused'&&!surahState.seeking){session.confirmed=true;if(!session.closed)fillListeningTafsir(session,surahState.key)}
 if(!session.closed)return;
 if(!session.resume){listeningTafsirSession=null;return;}
 if(document.hidden)return;
 if(surahState.status==='paused'&&session.confirmed){listeningTafsirSession=null;resumeFullSurah();}
 else if(session.confirmed){listeningTafsirSession=null;}
}
function openListeningTafsir(){
 if(view!=='surah-listen'||activeSheet==='listening-tafsir')return;
 syncNativeSurah();if(surahSeekPending()){showSmallNotice('انتظر اكتمال الانتقال إلى الآية ثم افتح التفسير');return}const key=surahState.key,info=listeningTafsirInfo(key);if(!info)return;
 const session={reader:surahState.reader,chapter:surahState.chapter,key,resume:['playing','loading'].includes(surahState.status),confirmed:surahState.status==='paused',closed:false};
 const content=featureSheet('التفسير الميسّر · سورة '+chapters[info.chapter-1].name_arabic,'listening-tafsir');
 listeningTafsirSession=session;content.closest('.feature-sheet').classList.add('listening-tafsir-sheet');
 content.innerHTML='<p class="listening-tafsir-reference"></p><div class="listening-tafsir-full"></div><p class="listening-tafsir-return-note"></p><button type="button" class="action primary listening-tafsir-return">العودة إلى الاستماع</button>';
 content.querySelector('.listening-tafsir-full').setAttribute('aria-busy',String(session.resume));
 content.querySelector('.listening-tafsir-full').textContent=session.resume?'جارٍ تثبيت موضع التلاوة…':'';
 if(session.confirmed)fillListeningTafsir(session,key);
 content.querySelector('.listening-tafsir-return-note').textContent=session.resume?'توقفت التلاوة مؤقتًا؛ تُستأنف من موضعها عند العودة.':'التلاوة متوقفة مؤقتًا؛ يمكنك تشغيلها متى أردت.';
 content.querySelector('.listening-tafsir-return').onclick=()=>closeFeatureSheet();
 if(session.resume||surahState.status==='paused')pauseForListeningTafsir();
}
// The pause acknowledgment can arrive after a quick close; resume once it arrives.
const listeningTafsirState=onFullSurahState;
onFullSurahState=function(state){listeningTafsirState(state);finishListeningTafsir()};window.onNativeSurah=onFullSurahState;
const listeningTafsirClose=closeFeatureSheet;
closeFeatureSheet=function(){const closing=activeSheet==='listening-tafsir';listeningTafsirClose();if(closing&&listeningTafsirSession){listeningTafsirSession.closed=true;finishListeningTafsir();document.querySelector('.full-surah-player')?.listenReveal?.()}};
const listeningTafsirEnter=enterSection;
enterSection=function(name,...args){if(name!=='surah-listen')listeningTafsirSession=null;return listeningTafsirEnter(name,...args)};
const pauseForListeningTafsir=pauseFullSurah;
pauseFullSurah=function(){if(listeningTafsirSession?.closed)listeningTafsirSession=null;return pauseForListeningTafsir()};
const listeningTafsirStop=stopFullSurah;
stopFullSurah=function(){listeningTafsirSession=null;return listeningTafsirStop()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){const session=listeningTafsirSession;if(session&&!session.closed&&!session.confirmed&&['playing','loading'].includes(surahState.status))pauseForListeningTafsir();finishListeningTafsir()}});
