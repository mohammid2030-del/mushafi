'use strict';
// In-memory reading position per screen. Never replay settings or cache live DOM.
const sectionScrollMemory=new Map();let sectionScrollFrame=0,sectionScrollTimer=0,sectionScrollObserver=null,sectionScrollRun=0,sectionScrollPending=null,sectionLibraryTab='verses';
const sectionRootViews=new Set(['home','mushaf','quran','duas','library','more','recitation']);
function sectionScrollKey(){if(view==='quran')return 'quran:'+quranTab;if(view==='library')return 'library:'+(app.querySelector('#library-duas.selected')?'duas':'verses');if(sectionRootViews.has(view))return view;if(view==='dua-category')return view+':'+systemBackDuaGroup;if(['reader','dua-reader','onboarding','surah-listen'].includes(view))return null;const title=app.querySelector('.screen-heading h1,.screen-heading h2,h1,h2')?.textContent.trim()||'';return view+':'+title}
function sectionElementPath(element){if(element.id)return '#'+CSS.escape(element.id);if(element.matches('[data-charity-collection]'))return '[data-charity-collection="'+element.dataset.charityCollection+'"]';const parts=[];let node=element;while(node&&node!==app){const parent=node.parentElement;if(!parent)return null;parts.unshift(node.tagName.toLowerCase()+':nth-child('+([...parent.children].indexOf(node)+1)+')');node=parent}return node===app?':scope>'+parts.join('>'):null}
function sectionFind(path){try{return path?app.querySelector(path):null}catch(e){return null}}

function stopSectionScroll(){sectionScrollPending=null;sectionScrollRun++;cancelAnimationFrame(sectionScrollFrame);sectionScrollFrame=0;clearTimeout(sectionScrollTimer);sectionScrollObserver?.disconnect();sectionScrollObserver=null}
function sectionInstantScroll(y){const html=document.documentElement,old=html.style.scrollBehavior;html.style.scrollBehavior='auto';window.scrollTo(0,Math.max(0,y));html.style.scrollBehavior=old}

/* Back to the top of a tab, driven frame by frame: WebKit's native smooth scroll stops part way
   when the page redraws under it (the season card, the sky), so it took two taps on iPhone. */
function sectionAnimateTop(){const run=sectionScrollRun,y0=scrollY;if(y0<2||!allowsMotion()){sectionInstantScroll(0);return}const D=Math.min(650,300+y0*.1),t0=performance.now();const f=t=>{if(run!==sectionScrollRun)return;const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);sectionInstantScroll(Math.round(y0*(1-e)));if(k<1)sectionScrollFrame=requestAnimationFrame(f);else{sectionScrollFrame=0;if(scrollY>0)sectionInstantScroll(0)}};sectionScrollFrame=requestAnimationFrame(f)}
function scrollActiveSectionToTop(){stopSectionScroll();if(!sectionRootViews.has(view))return;sectionAnimateTop();const key=sectionScrollKey(),saved=sectionScrollMemory.get(key);if(saved)sectionScrollMemory.set(key,{...saved,y:0,anchor:null,offset:0,nested:[]})}
function navigateMainTab(id){scrollTabSwitch=true;scrollReturn.length=0;try{navigateMainTabRoute(id)}finally{scrollTabSwitch=false}}
function navigateMainTabRoute(id){const routes={'n-home':()=>home(),'n-quran':()=>(typeof mushafHub==='function'?mushafHub():openQuran(quranTab)),'n-dua':()=>duaHome(),'n-player':()=>recitationHub(),'n-more':()=>moreHome()};routes[id]?.()}
/* Scroll rule:
   - Opening a page (a row, a card, a link) shows it from its top.
   - Going back to the page you came from (back arrow or system back) returns to where you were on it.
   - Switching tabs (Home, Mushaf, Adhkar, Player, More) shows the tab from its top.
   - Redrawing the page you are on (theme, sync, refresh) keeps your place. */
let scrollTabSwitch=false;const scrollReturn=[];
function scrollSettle(y,name){const run=sectionScrollRun,go=()=>{if(view===name&&run===sectionScrollRun)sectionInstantScroll(y)};go();requestAnimationFrame(go);setTimeout(go,120);setTimeout(go,350)}
const scrollMemoryEnter=enterSection;enterSection=function(...args){stopSectionScroll();const name=args[0],fromView=view,fromY=scrollY;const result=scrollMemoryEnter(...args);
 if(scrollTabSwitch){scrollReturn.length=0;scrollSettle(0,name);return result}
 if(fromView===name){scrollSettle(fromY,name);return result}
 const at=scrollReturn.map(e=>e.view).lastIndexOf(name);
 if(at>=0){const y=scrollReturn[at].y;scrollReturn.length=at;scrollSettle(y,name)}
 else{if(fromView&&fromView!=='reader'&&fromView!=='onboarding'){scrollReturn.push({view:fromView,y:fromY});if(scrollReturn.length>40)scrollReturn.shift()}scrollSettle(0,name)}
 return result};
const scrollMemoryShowPage=showPage;showPage=function(...args){if(view!=='reader'&&view){const last=scrollReturn[scrollReturn.length-1];if(!last||last.view!==view)scrollReturn.push({view,y:scrollY})}stopSectionScroll();return scrollMemoryShowPage.apply(this,args)};
const scrollMemoryLibrary=libraryHome;libraryHome=function(tab=sectionLibraryTab){const result=scrollMemoryLibrary(tab);sectionLibraryTab=tab;return result};
const scrollMemoryQuran=openQuran;openQuran=function(tab=quranTab){return scrollMemoryQuran(tab)};
function sectionUserScrollIntent(event){const nav=event.target instanceof Element&&event.target.closest('body>nav');if(nav&&(event.type==='pointerdown'||event.type==='touchstart'||event.type==='keydown'&&['ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(event.key)))return;stopSectionScroll()}
for(const event of ['pointerdown','touchstart','wheel'])window.addEventListener(event,sectionUserScrollIntent,{passive:true,capture:true});window.addEventListener('keydown',sectionUserScrollIntent,{capture:true});
