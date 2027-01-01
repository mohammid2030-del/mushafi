// the full photographs and films come from the library: without it the small picture is shown, and nothing breaks
const {open}=require('./lib.cjs'),fs=require('fs');(async()=>{let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,v?'':JSON.stringify(x))};
const A=__dirname+'/../../assets/studio/',I=JSON.parse(fs.readFileSync(A+'library.json','utf8'));const w={};new Function('window',fs.readFileSync(A+'scenes.js','utf8')+';window.L=window.STUDIO_SCENES')(w);
const need=w.L.flatMap(s=>[s.id+'.jpg',...(s.film?['v/'+s.id+'.mp4','v/'+s.id+'-w.mp4']:[])]),miss=need.filter(f=>!I.files[f]);ok('the library lists every picture and film',!miss.length,miss);
ok('and none of them is in the app',!fs.existsSync(A+'v')&&!fs.readdirSync(A).some(f=>f.endsWith('.jpg')));
const {b,p}=await open({ls:{'mushafi.studio.last.v1':'{"r":3}','mushafi.studio.hint.v1':'1'}});const asked=new Set();
await p.route(/\/studio\/(v\/[a-z0-9-]+\.mp4|[a-z-]+\.jpg)$/,r=>{asked.add(r.request().url().split('/studio/').pop());return r.abort()});
await p.evaluate('home()');await p.click('#hl-studio');await p.waitForTimeout(800);ok('the studio opens without asking for any of them',!asked.size,[...asked]);
await p.evaluate('studio.design={r:3,scenes:["stars","sea"],each:true,c:88,a:17,b:18};studioEdit()');await p.waitForFunction('studio.state()?.spec&&!document.querySelector(".st-stage").classList.contains("wait")',null,{timeout:25000}).catch(()=>{});await p.waitForTimeout(1500);
ok('it asked for the scenes of this design',asked.size>=2,[...asked]);
const lit=await p.evaluate(`(()=>{const P=studio.state();P.painter.draw(2,P.live,false);const k=document.createElement('canvas');k.width=k.height=24;const x=k.getContext('2d');x.drawImage(P.canvas,0,0,24,24);const d=x.getImageData(0,0,24,24).data;let m=0,lo=255,hi=0;for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;m+=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}return{m:m/576,range:hi-lo}})()`);ok('the picture is still shown',lit.m>20&&lit.range>25,lit);
await p.screenshot({path:(process.env.SHOT||require('os').tmpdir())+'/studio-offline.png'});ok('no page errors',!p.errs.length,p.errs);console.log(bad?'FAILED '+bad:'ALL PASS library');await b.close();process.exit(bad?1:0)})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)})
