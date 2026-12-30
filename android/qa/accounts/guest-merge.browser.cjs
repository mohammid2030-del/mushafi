// Signing in to an account that already has data must keep what was saved on this device before signing in.
// Needs android/assets on http://127.0.0.1:8765 (run-browser-suite.sh starts it).
const {chromium}=require('playwright');
const pay=d=>JSON.stringify({format:'mushafi-backup',version:1,data:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]))});
let fail=0;const ok=(name,good,got)=>{if(!good)fail++;console.log(good?'PASS':'FAIL',name,good?'':JSON.stringify(got))};
const round=(id,at)=>({id,at,correct:1,total:5,kind:'solo'});
(async()=>{
 const browser=await chromium.launch(),errors=[];
 const open=async(local={},lang='ar')=>{
  const page=await (await browser.newContext({viewport:{width:390,height:844}})).newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(([local,lang])=>{
   if(!sessionStorage.seeded){sessionStorage.seeded='1';localStorage.clear();Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:lang},Object.fromEntries(Object.entries(local).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)])))}
   window.__state=JSON.parse(sessionStorage.phone||'{"status":"signedOut","uid":""}');window.__pushed=[];window.__base=[];window.__device=[];window.__failDevice=false;
   window.AndroidReader={cloudSnapshot:()=>JSON.stringify(__state),cloudPush:(p,r,u,b)=>{__pushed.push(p);__base.push(b);__state={...__state,pending:true,status:'pending',pendingPayload:p,pendingBase:r}},cloudRetry(){},cloudSignIn(){},cloudSignOut(){__state={status:'signedOut',uid:''};onNativeCloud(__state)},syncDeviceState:(p,k)=>{if(__failDevice)return '{"ok":false}';__device.push(k);return '{"ok":true}'}};
  },[local,lang]);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);return page;
 };
 const state=o=>({status:'ready',uid:'u1',initialized:true,pending:false,revision:3,error:'',loginBusy:false,...o});
 const send=(page,s,n=1)=>page.evaluate(async([s,n])=>{__state=s;for(let i=0;i<n;i++)onNativeCloud(JSON.parse(JSON.stringify(__state)));await new Promise(r=>setTimeout(r,250));
  return {local:JSON.parse(cloudCapture()).data,pushed:__pushed.map(p=>JSON.parse(p).data),base:__base,device:__device,error:cloudState.error,notice:document.querySelector('.undo-toast')?.textContent||'',owner:localStorage.cloudOwner}},[s,n]);
 const j=v=>v===undefined?undefined:JSON.parse(v);
 const {today,lessons,kinds,duas}=await (async()=>{const p=await open();const r=await p.evaluate(()=>({today:khatmaDay?.()||localDay(),lessons:[...learnLessonIds].slice(0,2),duas:devotions.slice(0,3).map(d=>[d.id]).flat()}));await p.context().close();return r})();
 const khatma=(id,position)=>({version:1,id,startDay:today,days:30,dailyPages:null,reminder:'off',position,read:{}});
 const guest={bookmarks:['2:255','18:10'],duaFavorites:[duas[0],duas[1]],verseNotes:{'2:255':'ملاحظة الجهاز','18:10':'كهف'},wardData:{goal:10,pages:[1,2],days:{[today]:[1,2]}},sebha:{phrase:'سبحان الله',target:33,count:20},last:{c:2,v:255},lastPage:'42',themeMode:'dark',learnProgress:{[lessons[0]]:true},smartQuickProgress:{version:1,days:{[today]:{mulk:true}}},challengeProgress:{version:1,mastered:{'q-1':true},attempts:{'q-1':2,'q-2':1},daily:{[today]:true},history:[round('g1',2000)]},khatmaPlan:khatma('guest',40)};
 const account={bookmarks:['1:1','2:255'],duaFavorites:[duas[1],duas[2]],verseNotes:{'2:255':'ملاحظة الحساب'},wardData:{goal:5,pages:[2,3],days:{[today]:[3]}},sebha:{phrase:'الحمد لله',target:33,count:5},last:{c:36,v:1},lastPage:'440',themeMode:'light',learnProgress:{[lessons[1]]:true},smartQuickProgress:{version:1,days:{[today]:{mulk:false,kahf:true}}},challengeProgress:{version:1,mastered:{'q-3':true},attempts:{'q-1':1},daily:{},history:[round('a1',3000),round('a2',1000)]},khatmaPlan:khatma('account',300)};

 let page=await open(guest),r=await send(page,state({remotePayload:pay(account)}),5);
 const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
 ok('bookmarks of both',same(j(r.local.bookmarks),['1:1','2:255','18:10']),r.local.bookmarks);
 ok('favourite duas of both',same(j(r.local.duaFavorites),duas),r.local.duaFavorites);
 ok('notes of both, the account wins on the same verse',j(r.local.verseNotes)['2:255']==='ملاحظة الحساب'&&j(r.local.verseNotes)['18:10']==='كهف',r.local.verseNotes);
 ok('daily portion pages of both, account goal',same(j(r.local.wardData).pages,[1,2,3])&&same(j(r.local.wardData).days[today],[1,2,3])&&j(r.local.wardData).goal===5,r.local.wardData);
 ok('course lessons of both',Object.keys(j(r.local.learnProgress)).length===2,r.local.learnProgress);
 ok('daily tasks of both',j(r.local.smartQuickProgress).days[today].mulk&&j(r.local.smartQuickProgress).days[today].kahf,r.local.smartQuickProgress);
 const c=j(r.local.challengeProgress);ok('challenge of both, newest first',c.history.map(h=>h.id).join()==='a1,g1,a2'&&c.mastered['q-1']&&c.mastered['q-3']&&c.attempts['q-1']===2&&c.daily[today],c);
 ok('longer tasbeeh count kept',j(r.local.sebha).count===20,r.local.sebha);
 ok('reading place, khatma and theme stay as the account has them',r.local.lastPage==='440'&&j(r.local.last).c===36&&j(r.local.khatmaPlan).id==='account'&&r.local.themeMode==='light',r.local);
 ok('sent to the account once for five events, against the account copy',r.pushed.length===1&&r.base[0]===pay(account)&&r.pushed[0].bookmarks===r.local.bookmarks,[r.pushed.length,r.base[0]===pay(account)]);
 ok('says so',r.notice.includes('أُضيف ما حفظته على هذا الجهاز إلى حسابك'),r.notice);
 // the server acknowledges: nothing more is sent and nothing is lost, also after a restart
 const up=await page.evaluate(()=>__pushed[0]);let s=state({revision:4,remotePayload:up,ackInputPayload:up});r=await send(page,s,3);
 ok('after the upload: quiet, still merged',r.pushed.length===1&&j(r.local.bookmarks).length===3&&!r.error,[r.pushed.length,r.error]);
 await page.evaluate(()=>{localStorage.bookmarks='["1:1"]'});r=await send(page,s);ok('a bookmark removed later stays removed',j(r.pushed.at(-1).bookmarks).length===1&&j(r.local.bookmarks).length===1,r.local.bookmarks);
 await page.evaluate(s=>{sessionStorage.phone=JSON.stringify(s)},s);await page.reload();await page.waitForTimeout(900);r=await send(page,s);ok('not merged again after a restart',j(r.local.bookmarks).length===1&&!r.notice,r.local.bookmarks);
 await page.context().close();

 page=await open(guest);r=await send(page,state({remotePayload:pay({themeMode:'light'})}));
 ok('account without progress takes everything from the device',r.local.lastPage==='42'&&j(r.local.khatmaPlan).id==='guest'&&j(r.local.bookmarks).length===2&&r.local.themeMode==='light',r.local);
 ok('phone khatma reminder follows the merged khatma',j(r.device.at(-1)).id==='guest',r.device);await page.context().close();

 page=await open({bookmarks:['2:255'],lastPage:'42'});r=await send(page,state({remotePayload:pay({last:{c:36,v:1}})}));ok('page and verse of the reading place are never mixed',r.local.lastPage===undefined&&j(r.local.last).c===36,r.local);await page.context().close();

 page=await open({themeMode:'dark',devotionProgress:'{}',bookmarks:['1:1'],challengeProgress:{version:1,mastered:{},attempts:{},daily:{},history:[]}});r=await send(page,state({remotePayload:pay(account)}),3);ok('a device with nothing saved: the account as it is, nothing sent',r.pushed.length===0&&j(r.local.bookmarks).length===2&&r.local.themeMode==='light'&&!r.notice,[r.pushed.length,r.notice]);
 // switching to another account must never carry the first one's data over
 r=await send(page,state({uid:'u2',remotePayload:pay({bookmarks:['3:8']})}));ok('another account: nothing carried over',r.pushed.length===0&&r.local.bookmarks==='["3:8"]'&&!r.local.verseNotes&&r.owner==='u2',r.local);
 await page.evaluate(()=>{cloudLogout=true;AndroidReader.cloudSignOut()});await page.waitForTimeout(200);r=await send(page,state({uid:'u3',remotePayload:pay({bookmarks:['5:3']})}));ok('after signing out: nothing carried over',r.pushed.length===0&&r.local.bookmarks==='["5:3"]',r.local);await page.context().close();

 page=await open(guest);r=await send(page,state({revision:0,remotePayload:''}));ok('new account keeps the device data',r.pushed.length===1&&j(r.pushed[0].bookmarks).length===2,r.pushed);await page.context().close();

 page=await open(guest);r=await send(page,state({pending:true,pendingBase:2,pendingPayload:pay({bookmarks:['1:1']}),remotePayload:pay({bookmarks:['1:1']})}));ok('changes waiting from an earlier session are joined too',same(j(r.local.bookmarks),['1:1','2:255','18:10'])&&r.local.lastPage==='42',r.local);await page.context().close();

 page=await open({bookmarks:'["2:255"]',challengeProgress:'{broken',lastPage:'7'});r=await send(page,state({remotePayload:pay(account)}));ok('a damaged value on the device does not stop the rest',j(r.local.bookmarks).length===2&&j(r.local.challengeProgress).history.length===2&&!r.error,[r.local.bookmarks,r.error]);await page.context().close();

 page=await open(guest);await page.evaluate(()=>{__failDevice=true});r=await send(page,state({remotePayload:pay(account)}));ok('if the phone refuses, the device data stays as it was',r.local.lastPage==='42'&&j(r.local.bookmarks).length===2&&!!r.error&&!r.owner,[r.local.lastPage,r.error,r.owner]);
 await page.evaluate(()=>{__failDevice=false});r=await send(page,state({remotePayload:pay(account)}));ok('and the next attempt joins it',j(r.local.bookmarks).length===3,r.local.bookmarks);await page.context().close();

 const long='ن'.repeat(480),keys=await (async()=>{const p=await open();const k=await p.evaluate(()=>Object.keys(versePages).slice(0,900));await p.context().close();return k})();
 page=await open({verseNotes:Object.fromEntries(keys.slice(0,450).map(k=>[k,long]))});r=await send(page,state({remotePayload:pay({verseNotes:Object.fromEntries(keys.slice(450).map(k=>[k,long]))})}));ok('too much for the account: all of it stays on the device, with the reason',Object.keys(j(r.local.verseNotes)).length===900&&r.pushed.length===0&&/حجم المزامنة/.test(r.error),[r.pushed.length,r.error]);await page.context().close();

 for(const lang of ['en','ur','bn','tr','fr','am','ru']){page=await open(guest,lang);r=await send(page,state({remotePayload:pay(account)}));ok('notice in '+lang,r.notice&&!r.notice.includes('أُضيف'),r.notice);await page.context().close()}
 ok('no page errors',!errors.length,errors);await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
})();
