// The daily challenge counts (day, points, streak) whatever question list the server used, and ten out of ten in it opens
// the «Perfect score» badge for good. The server is a stub. Needs android/assets on http://127.0.0.1:8765.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x)?.slice(0,400))};
const bank=JSON.parse(fs.readFileSync(path.join(__dirname,'../../assets/challenge-bank.json'),'utf8')),errors=[];
const q=(b,id,wrong)=>({id:id||b.id,text:b.question,options:b.options,correct:b.correct,mine:wrong==='late'?-1:wrong?(b.correct+1)%4:b.correct,ms:2000,explanation:b.explanation,source:''});
const final=(review)=>({score:1500,correct:review.filter(x=>x.mine===x.correct).length,stars:20,avgMs:2000,streak:3,rank:1,total:3,top:[{rank:1,name:'أنا',avatar:'guest',cc:'',score:1500,me:true}],above:null,below:null,review});
(async()=>{const browser=await chromium.launch();
 const open=async(f,lang='ar')=>{const page=await (await browser.newContext({viewport:{width:392,height:850}})).newPage();page.on('pageerror',e=>errors.push(e.message));let calls=0;
  await page.route('**/v2/**',r=>{const u=r.request().url();if(u.includes('/daily/start')){calls++;return r.fulfill({json:{players:3,done:true,final:f}})}return r.fulfill({json:{name:'أنا',avatar:'guest',id:'me'}})});
  await page.addInitScript(l=>{if(!localStorage.appLanguage)Object.assign(localStorage,{appLanguage:l,mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',tkSettings:'{"auto":false}',liveProfile:JSON.stringify({id:'me',name:'أنا',avatar:'guest'})})},lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);return {page,calls:()=>calls}};
 const play=async page=>{await page.evaluate(()=>{const real=liveProfile;window.liveProfile=liveProfile=()=>real()||{id:'me',name:'أنا',avatar:'guest'};return challengeDaily()});await page.waitForTimeout(900)};
 const state=page=>page.evaluate(()=>{const p=challengeProgress(),s=ChallengeCore.stats(p,challengeBank),b=lvBadges(p,s,lvHistory()).find(b=>b.e==='💯');return{day:!!p.daily[ChallengeCore.day()],xp:s.xp,streak:s.streak,mastered:s.mastered,all:Object.keys(p.mastered).length,history:p.history.length,perfect:b.on,saved:lvDailyToday()}});
 const ten=bank.slice(0,10);
 {const {page,calls}=await open(final(ten.map(b=>q(b))));await play(page);let s=await state(page);ok('known questions, ten of ten: day, 230 points, streak',calls()>0&&s.day&&s.xp===230&&s.streak===1&&s.mastered===10&&s.saved.correct===10,s);ok('ten of ten opens the badge',s.perfect,s);
  await play(page);const again=await state(page);ok('opening the result again adds nothing',again.xp===230&&again.history===1&&again.saved.xp===230,again);
  await page.evaluate(()=>{const p=challengeProgress(),now=Date.now();p.history=Array.from({length:100},(_,i)=>({id:'x'+i,at:now-i,correct:5,total:10,kind:'daily'}));challengeSave(p)});ok('the badge stays after a hundred more rounds',(await state(page)).perfect);
  await page.evaluate(()=>challengeProfile());await page.waitForTimeout(500);ok('and is open on the progress page',await page.evaluate(()=>[...document.querySelectorAll('.lv-badges .on')].some(x=>x.textContent.includes('💯'))));await page.context().close()}
 {const {page}=await open(final(ten.map((b,i)=>q(b,i<4?'other-bank-'+i:null,i===9?'late':i===3?true:null))));await play(page);const s=await state(page);ok('four questions this app does not know: the day counts, right answers only',s.day&&s.streak===1&&s.all===8&&s.xp===190&&s.mastered===5&&s.saved.xp===190,s);ok('eight of ten does not open the badge',!s.perfect,s);
  await page.evaluate(()=>challengeProfile());await page.waitForTimeout(400);ok('mastery counts only questions of this list',await page.evaluate(()=>/5\s*من\s*358/.test(document.querySelector('.lv-prof').textContent)));
  await page.reload();await page.waitForTimeout(900);await page.evaluate(()=>challengeLoad());ok('kept after a restart',(await state(page)).xp===190);await page.context().close()}
 {const {page}=await open(final(ten.map((b,i)=>q(b,'other-bank-'+i))),'en');await play(page);const s=await state(page);ok('ten unknown questions: the day still counts',s.day&&s.xp===230&&s.streak===1&&s.perfect,s);
  // an account that signs in elsewhere receives it: the saved progress is valid for every version
  ok('saved progress passes the validator used by sync',await page.evaluate(()=>{ChallengeCore.validate(localStorage.challengeProgress);return true}));await page.context().close()}
 ok('no page errors',!errors.length,errors);await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
