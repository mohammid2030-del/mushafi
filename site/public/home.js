/* مصحفي website home (2026 design). Arabic is written here; other languages come from i18n.js. */

{
const $=id=>document.getElementById(id);
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const I=window.mushafiI18n;const L=()=>I?I.lang():'ar';const T=s=>I?I.t(s):s;const RTL=()=>document.documentElement.dir==='rtl';
const num=n=>L()==='ar'?ar(n):new Intl.NumberFormat(L()).format(n);
const tm=(h,m)=>L()==='ar'?ar((h%12||12)+':'+String(m).padStart(2,'0'))+(h<12?' ص':' م'):new Intl.DateTimeFormat(L(),{hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(Date.UTC(2026,0,1,h,m));
const pad=n=>String(n).padStart(2,'0');
const hms=s=>{s=Math.max(0,Math.floor(s));return pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60)};
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

/* Riyadh sample prayer times (December) */
const P=[['الفجر',5,12],['الشروق',6,36],['الظهر',11,54],['العصر',14,53],['المغرب',17,13],['العشاء',18,43]];
function riyadhNow(){const d=new Date();return new Date(d.getTime()+d.getTimezoneOffset()*60000+3*3600000)}
function nextPrayer(){const n=riyadhNow(),s=n.getHours()*3600+n.getMinutes()*60+n.getSeconds();
  for(const [name,h,m] of P){if(name==='الشروق')continue;const t=h*3600+m*60;if(t>s)return{name,left:t-s}}
  return{name:'الفجر',left:86400-s+5*3600+12*60}}

/* header + progress + nav highlight */
const hdr=$('hdr'),prog=$('progress'),links=[...document.querySelectorAll('nav.main a')];
function onScroll(){const y=scrollY,h=document.documentElement.scrollHeight-innerHeight;hdr.classList.toggle('solid',y>40);{const el=document.elementFromPoint(innerWidth/2,74);const sec=el&&el.closest('section,footer,.stats');hdr.classList.toggle('lt',y>40&&!!sec&&!sec.matches('#hero,#sky,#new,#download,footer'))}prog.style.transform='scaleX('+(h>0?y/h:0)+')';
  let cur='';for(const a of links){const s=document.querySelector(a.getAttribute('href'));if(s&&s.getBoundingClientRect().top<innerHeight*.4)cur=a}links.forEach(a=>a.classList.toggle('on',a===cur));
  sky();parallax(y)}
addEventListener('scroll',onScroll,{passive:true});

/* stars canvas */
const cv=$('stars'),cx=cv.getContext('2d');let stars=[];
function size(){const r=cv.getBoundingClientRect(),dp=Math.min(2,devicePixelRatio||1);cv.width=r.width*dp;cv.height=r.height*dp;cx.setTransform(dp,0,0,dp,0,0);
  stars=Array.from({length:Math.round(r.width*r.height/9000)},()=>({x:Math.random()*r.width,y:Math.random()*r.height*.75,r:Math.random()*1.3+.3,p:Math.random()*6,g:Math.random()<.15}))}
function draw(t){const r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height);for(const s of stars){const a=RM?.7:.35+.65*Math.abs(Math.sin(t/1400+s.p));cx.globalAlpha=a;cx.fillStyle=s.g?'#E6C67E':'#fff';cx.beginPath();cx.arc(s.x,s.y,s.r,0,7);cx.fill()}
  if(!RM)requestAnimationFrame(draw)}
const ros=new ResizeObserver(()=>{size();if(RM)draw(0)});ros.observe(cv);requestAnimationFrame(draw);

/* hero parallax: mouse + scroll */
const devs=[...document.querySelectorAll('#stage .dev')];let mx=0,my=0;
function parallax(y){devs.forEach(d=>{const k=+d.dataset.d;d.style.transform=`translate(${mx*k*.6}px,${my*k*.4-y*k/90}px)`})}
if(!RM)$('hero').addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5;parallax(scrollY)});

/* live countdowns */
function tick(){const np=nextPrayer();$('hero-next').textContent=T('الصلاة القادمة في الرياض: {p} بعد').replace('{p}',T(np.name));$('hero-cd').textContent=hms(np.left);
  $('is-name').textContent=T(np.name);$('is-cd').textContent=hms(np.left);
  const n=riyadhNow(),s=n.getHours()*3600+n.getMinutes()*60+n.getSeconds(),f=5*3600+12*60,m=17*3600+13*60;
  $('if-f').textContent=T('الفجر')+' '+tm(5,12);$('if-m').textContent=T('المغرب')+' '+tm(17,13);
  if(s>=f&&s<m){$('if-l').textContent=T('باقٍ على الإفطار');$('if-n').textContent=hms(m-s);$('if-b').style.width=((s-f)/(m-f)*100)+'%'}
  else{$('if-l').innerHTML='<span lang="ar" class="ar-txt">اللهم لك صمت وعلى رزقك أفطرت</span>';$('if-n').textContent=s<f?hms(f-s):T('تقبّل الله');$('if-b').style.width='100%'}}
tick();setInterval(tick,1000);

/* island */
const isl=$('island');isl.addEventListener('click',()=>{const o=isl.getAttribute('aria-expanded')!=='true';isl.setAttribute('aria-expanded',o);isl.style.borderRadius=o?'34px':'46px';isl.style.padding=o?'26px 22px':'14px 18px'});
for(const id of ['mute','prayed'])$(id).addEventListener('click',e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);labIs()});
function labIs(){const p=$('prayed').getAttribute('aria-pressed')==='true',m=$('mute').getAttribute('aria-pressed')==='true';$('prayed').textContent=T(p?'تقبّل الله':'صلّيت');$('mute').textContent=T(m?'الأذان مكتوم':'كتم الأذان')}

/* tasbeeh shared by watch + bead */
const D=['سبحان الله','الحمد لله','الله أكبر'];let st=store.get('mushafiSiteTasbeeh',{i:0,c:0,t:0});
let actx;function click(){if(RM)return;try{actx=actx||new AudioContext();const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=620;g.gain.setValueAtTime(.08,actx.currentTime);g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.12);o.connect(g).connect(actx.destination);o.start();o.stop(actx.currentTime+.13)}catch{}}
function renderT(){$('cnt').textContent=st.c;$('dname').textContent=D[st.i];$('fg').style.strokeDashoffset=628.3*(1-st.c/33);
  $('wnum').textContent=st.c;$('wring').style.strokeDashoffset=264*(1-st.c/33);document.querySelector('.watch .wn').textContent=D[st.i];
  $('total').textContent=T('مجموع تسبيحك هنا:')+' '+num(st.t);
  [...$('dhikrs').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===st.i))}
$('dhikrs').innerHTML=D.map((d,i)=>`<button data-i="${i}" lang="ar">${d}</button>`).join('');
$('dhikrs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.i=+b.dataset.i;st.c=0;store.set('mushafiSiteTasbeeh',st);renderT()});
function count(){st.c++;st.t++;if(st.c>=33){st.c=0;st.i=(st.i+1)%3;navigator.vibrate?.([30,60,30])}else navigator.vibrate?.(12);click();store.set('mushafiSiteTasbeeh',st);renderT();
  if(!RM){const r=document.createElement('span');r.className='ripple';$('ring').appendChild(r);setTimeout(()=>r.remove(),700)}}
$('bead').addEventListener('click',count);$('watch').addEventListener('click',count);
let wacc=0;$('watch').addEventListener('wheel',e=>{e.preventDefault();wacc+=Math.abs(e.deltaY);if(wacc>60){wacc=0;count()}},{passive:false});
renderT();

/* zoom like the app: real captures of mushafZoom at 100..220% (text reflows) */
{const zs=$('zs'),ims=[...zs.children];let z=1,cur=0;const pts=new Map();let pinch=null,lastTap=0;
 function show(){const i=Math.round((z-1)*10);if(i!==cur){ims[cur].classList.remove('on');ims[i].classList.add('on');cur=i}$('zoom').value=Math.round(z*100);$('zlv').textContent=num(Math.round(z*100))+(L()==='ar'?'٪':'%')}
 function setZ(v){z=Math.min(2.2,Math.max(1,v));if(z<1.06)z=1;show()}
 let tw=0;function to(v){cancelAnimationFrame(tw);v=Math.min(2.2,Math.max(1,v));if(RM){setZ(v);return}const f=z,t0=performance.now();const st=n=>{const t=Math.min(1,(n-t0)/320);setZ(f+(v-f)*(1-Math.pow(1-t,3)));if(t<1)tw=requestAnimationFrame(st)};tw=requestAnimationFrame(st)}
 zs.addEventListener('pointerdown',e=>{zs.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
   if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z}}else{const t=Date.now();if(t-lastTap<300)to(z>1.05?1:2);lastTap=t}});
 zs.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pinch&&pts.size===2){const [a,b]=[...pts.values()];setZ(pinch.z*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d)}});
 const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null};zs.addEventListener('pointerup',up);zs.addEventListener('pointercancel',up);
 zs.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();setZ(z*(e.deltaY<0?1.06:.94))},{passive:false});
 $('zoom').addEventListener('input',e=>setZ(e.target.value/100));
 $('zplus').onclick=()=>to(z+.3);$('zminus').onclick=()=>to(z-.3);
 const zio=new IntersectionObserver(es=>{if(!es[0].isIntersecting||RM)return;zio.disconnect();setTimeout(()=>{to(1.8);setTimeout(()=>to(1),2200)},600)},{threshold:.6});zio.observe(zs);
 show()}

/* mushaf toggle + lens */
let night=false;const mp=$('mphone'),lens=$('lens');
function setM(n){night=n;$('mnight').style.opacity=n?1:0;$('tday').setAttribute('aria-pressed',!n);$('tnight').setAttribute('aria-pressed',n)}
$('tday').onclick=()=>setM(false);$('tnight').onclick=()=>setM(true);
mp.addEventListener('pointermove',e=>{const r=mp.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,z=2.4;
  lens.style.left=(x-95)+'px';lens.style.top=(y-95)+'px';lens.style.backgroundImage=`url(/img/${night?'p-pageN':'p-page'}.webp)`;
  lens.style.backgroundSize=(r.width*z)+'px '+(r.height*z)+'px';lens.style.backgroundPosition=(95-x*z)+'px '+(95-y*z)+'px';lens.classList.add('on')});
mp.addEventListener('pointerleave',()=>lens.classList.remove('on'));

/* sky scrollytelling */
const SKY=[
 {k:'fajr',n:'الفجر',h:5,m:12,d:'آية الفجر على الشاشة، ونجوم آخر الليل قبل أن يطلع النور.',bg:'linear-gradient(180deg,#0E1024,#2A2340 60%,#5B4A5A)',ink:'#F3E6C8',sun:['#F7C98B',50,88]},
 {k:'home',n:'الشروق',h:6,m:36,d:'سماء صافية تتلوّن مع طلوع الشمس، ودعاء يناسب أول النهار.',bg:'linear-gradient(180deg,#BCD6E2,#F2DCB6 70%,#F6C98A)',ink:'#2E2413',sun:['#FFE2A6',74,70]},
 {k:'dhuhr',n:'الظهر',h:11,m:54,d:'شمس في كبد السماء، والعدّاد يعدّ حتى الأذان ثم الإقامة.',bg:'linear-gradient(180deg,#9EC7E0,#DCE9EE 70%,#F5EBD5)',ink:'#1E2A33',sun:['#FFF3C9',50,14]},
 {k:'asr',n:'العصر',h:14,m:53,d:'ضوء ذهبي هادئ في آخر النهار.',bg:'linear-gradient(180deg,#C9D6CF,#F1DDB0 65%,#EDB874)',ink:'#33240F',sun:['#FFD58C',22,40]},
 {k:'maghrib',n:'المغرب',h:17,m:13,d:'غروب بلون الورد، وأذكار المساء في متناولك.',bg:'linear-gradient(180deg,#2A2140,#7A4A5A 55%,#E39A6A)',ink:'#FFEBD6',sun:['#FF9E6B',14,86]},
 {k:'night',n:'العشاء',h:18,m:43,d:'ليل ساكن بالقمر والفوانيس، والعدّ التنازلي لرمضان.',bg:'linear-gradient(180deg,#07060E,#151229 60%,#221B33)',ink:'#F3E6C8',sun:['#F4E3B5',80,18]}];
$('skyphone').innerHTML=SKY.map((s,i)=>{const k=s.k==='home'||s.k==='night'?'p-'+s.k:'s-'+s.k;return `<img data-shot="${k}" src="/img/${k}.webp?v=1121e" alt="${s.n}"${i?' loading="lazy"':''}>`}).join('');
$('chips').innerHTML=SKY.map((s,i)=>`<button data-i="${i}" aria-pressed="false">${s.n}</button>`).join('');
const skyEl=$('sky'),imgs=[...$('skyphone').children],chips=[...$('chips').children];let si=-1;
function setSky(i,force){if(i===si&&!force)return;si=i;const s=SKY[i];$('skybg').style.background=s.bg;$('skyname').textContent=T(s.n);$('skytime').textContent=tm(s.h,s.m)+' · '+T('مثال بمواقيت الرياض');$('skytext').textContent=T(s.d);
  for(const id of ['skycopy'])$(id).style.color=s.ink;$('skytext').style.color=s.ink;$('skytext').style.opacity=.85;
  const [c,x,y]=s.sun,sun=$('sun');sun.style.background=`radial-gradient(circle,${c},transparent 65%)`;sun.style.left=`calc(${x}% - 130px)`;sun.style.top=`calc(${y}% - 130px)`;
  imgs.forEach((im,j)=>im.classList.toggle('on',j===i));chips.forEach((b,j)=>{b.setAttribute('aria-pressed',j===i);b.style.color=j===i?'#120D06':s.ink})}
function sky(){const r=skyEl.getBoundingClientRect(),span=r.height-innerHeight;if(r.top>innerHeight||r.bottom<0)return;const p=Math.min(.999,Math.max(0,-r.top/span));setSky(Math.floor(p*SKY.length))}
$('chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i,span=skyEl.offsetHeight-innerHeight;scrollTo({top:skyEl.offsetTop+span*(i+.5)/SKY.length,behavior:RM?'auto':'smooth'})});
setSky(0);

/* features carousel */
const F=[['مواقيت الصلاة','الصلاة القادمة وعدّادها، وأذان بالصوت الذي تختاره، وتنبيه الإقامة.','p-prayerN'],['المشغل','اقتراح اليوم، والسور، والتنزيلات للاستماع دون إنترنت، والحفظ والتكرار، وكبار القرّاء.','p-hub'],['البث المباشر والإذاعات','داخل المشغل: بث مباشر من المسجد الحرام والمسجد النبوي، وإذاعات القرآن على مدار الساعة.','p-hub2'],['التحدي','أسئلة قرآنية بأسلوب واضح، وحدك أو مع أصحابك.','p-challenge'],['بطاقات رمضان','بطاقات تهنئة جميلة تكتب عليها اسمك وتشاركها.','p-cards'],['الختمة والورد','خطة ختمة على قدر وقتك، وورد يومي يذكّرك بلطف.','p-khatma'],['المسبحة','سبّح بلمسة، مع اهتزاز خفيف عند كل تسبيحة.','p-sebha'],['فهرس المصحف','السور والأجزاء والأحزاب، والعودة إلى آخر موضع.','p-mushaf']];
const car=$('car');car.innerHTML=F.map(([t,d,k])=>`<article class="fc"><h3>${t}</h3><p>${d}</p><div class="shot"><img data-shot="${k}" src="/img/${k}.webp?v=1121e" alt="${t}"></div></article>`).join('');
const step=dir=>{const c=car.children[0];car.scrollBy({left:dir*(c.offsetWidth+20),behavior:RM?'auto':'smooth'})};
$('cnext').onclick=()=>step(RTL()?-1:1);$('cprev').onclick=()=>step(RTL()?1:-1);
$('dots').innerHTML=F.map(()=>'<i></i>').join('');const dots=[...$('dots').children];function upd(){const c=car.children[0],k=Math.round(Math.abs(car.scrollLeft)/(c.offsetWidth+20));dots.forEach((d,j)=>d.classList.toggle('on',j===Math.min(k,F.length-1)))}car.addEventListener('scroll',upd,{passive:true});upd();
car.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}if(e.key==='ArrowRight'){e.preventDefault();step(1)}});
function arrows(){document.querySelector('#cprev span').textContent=RTL()?'→':'←';document.querySelector('#cnext span').textContent=RTL()?'←':'→'}

/* devices */
const IC={ipad:'<rect x="3" y="7" width="40" height="27" rx="4"/><circle cx="40" cy="20.5" r=".8"/>',duol:'<rect x="2" y="9" width="42" height="24" rx="4"/><path d="M23 9v24"/>',duo:'<rect x="9" y="3" width="28" height="32" rx="4"/><path d="M23 3v32"/>',iph:'<rect x="15" y="2" width="16" height="34" rx="4"/><path d="M20 5.5h6"/>'};
const DV=[['آيباد','ipad','t-page','المصحف بصفحتين متقابلتين على آيباد برو.'],['دو بالعرض','duol','dl-page','افتح آيفون دو بالعرض، فيصير المصحف صفحتين.'],['آيفون دو','duo','d-home','الشاشة الرئيسية ليلًا على آيفون دو مفتوحًا.'],['آيفون','iph','p-hubN','المشغل بالمظهر الليلي على آيفون.']];
const seg=$('seg');seg.innerHTML=DV.map((d,i)=>`<button role="tab" data-i="${i}" aria-selected="${!i}"><svg viewBox="0 0 46 38" aria-hidden="true">${IC[d[1]]}</svg>${d[0]}<span class="pb"><i></i></span></button>`).join('');
const SH={'d-home':1,'p-hubN':1};$('devstage').innerHTML=DV.map((d,i)=>`<img ${SH[d[2]]?`data-shot="${d[2]}" `:''}src="/img/${d[2]}.webp${SH[d[2]]?'?v=1121e':''}" alt="${d[3]}" class="${i?'':'on'}">`).join('');[...$('devstage').children].forEach(m=>m.addEventListener('load',fitDev));
let di=0,dtimer=null;
function fitDev(){const im=$('devstage').children[di];if(!im||!im.naturalWidth)return;const w=$('devstage').clientWidth,r=im.naturalWidth/im.naturalHeight;$('devstage').style.height=Math.min(Math.min(640,innerHeight*.68),w/r)+'px'}
addEventListener('resize',fitDev);
function setDev(i,user){di=(i+DV.length)%DV.length;[...seg.children].forEach((b,j)=>{b.setAttribute('aria-selected',j===di);const x=b.querySelector('i');x.style.animation='none';x.offsetWidth;x.style.animation=''});[...$('devstage').children].forEach((m,j)=>m.classList.toggle('on',j===di));$('devcap').textContent=T(DV[di][3]);fitDev();
  clearTimeout(dtimer);if(user){seg.classList.add('paused');return}if(!RM&&!seg.classList.contains('paused'))dtimer=setTimeout(()=>setDev(di+1),5000)}
seg.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setDev(+b.dataset.i,true)});
seg.addEventListener('keydown',e=>{const f=RTL()?1:-1;if(e.key==='ArrowLeft'){setDev(di+f,true);seg.children[di].focus()}if(e.key==='ArrowRight'){setDev(di-f,true);seg.children[di].focus()}});
{let sx=null;$('devstage').addEventListener('pointerdown',e=>sx=e.clientX);$('devstage').addEventListener('pointerup',e=>{if(sx==null)return;const dx=e.clientX-sx;sx=null;if(Math.abs(dx)>40)setDev(di+((dx>0)===RTL()?1:-1),true)})}
const dio=new IntersectionObserver(es=>{if(es[0].isIntersecting){setDev(di);dio.disconnect()}},{threshold:.4});dio.observe($('devstage'));
/* verse word reveal */
const ay=$('ayah');ay.innerHTML=ay.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');

/* reveal on scroll + counters */
const io=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;e.target.classList.add('in');
  if(e.target.id==='ayah')[...e.target.children].forEach((s,i)=>setTimeout(()=>s.classList.add('on'),RM?0:i*260));
  e.target.querySelectorAll?.('[data-n]').forEach(b=>{const n=+b.dataset.n,t0=performance.now();const f=t=>{const k=Math.min(1,(t-t0)/1200);b.textContent=num(Math.round(n*(1-(1-k)**3)));if(k<1&&!RM)requestAnimationFrame(f);else b.textContent=num(n)};requestAnimationFrame(f)});
  io.unobserve(e.target)}},{threshold:.2});
document.querySelectorAll('.rv,#ayah').forEach(el=>io.observe(el));
onScroll();arrows();
/* languages: store badge, verse meaning (from the app's translations of the meanings), and everything drawn by script */
const MEAN={"en": ["Those who have believed and whose hearts are assured by the remembrance of Allah. Unquestionably, by the remembrance of Allah hearts are assured.\"", "Saheeh International"], "ur": ["(یعنی) جو لوگ ایمان لاتے اور جن کے دل یادِ خدا سے آرام پاتے ہیں (ان کو) اور سن رکھو کہ خدا کی یاد سے دل آرام پاتے ہیں", "فتح محمد جالندھری"], "bn": ["যারা বিশ্বাস স্থাপন করে এবং তাদের অন্তর আল্লাহর যিকির দ্বারা শান্তি লাভ করে; জেনে রাখ, আল্লাহর যিকির দ্বারাই অন্তর সমূহ শান্তি পায়।", "মুহিউদ্দীন খান"], "tr": ["Onlar inanmışlar, kalbleri Allah'ı anmakla huzura kavuşmuştur. Dikkat edin, kalbler ancak Allah'ı anmakla huzura kavuşur.", "Diyanet İşleri"], "fr": ["ceux qui ont cru, et dont les cœurs se tranquillisent à l'évocation d'Allah.\" N'est ce point par l'évocation d'Allah que se tranquillisent les cœurs ?", "Muhammad Hamidullah"], "ru": ["Они уверовали, и их сердца утешаются поминанием Аллаха. Разве не поминанием Аллаха утешаются сердца?", "Elmir Kuliev"], "am": ["(እነሱም) እነዚያ ያመኑ ልቦቻቸውም አላህን በማውሳት የሚረኩ ናቸው፡፡ ንቁ! አላህን በማውሳት ልቦች ይረካሉ፡፡", "Muhammed Sadiq and Muhammed Sani Habib"]};
function relang(){const l=L();document.querySelectorAll('img.gp').forEach(g=>g.src='/badges/google-play-'+l+'.png');
  const m=$('ayahMean'),v=MEAN[l];if(v){m.hidden=false;m.lang=l;m.dir=l==='ur'?'rtl':'ltr';m.innerHTML='';m.append(v[0]);const sm=document.createElement('small');sm.textContent=v[1];m.append(sm)}else{m.hidden=true;m.textContent=''}
  tick();labIs();renderT();setSky(Math.max(0,si),true);$('devcap').textContent=T(DV[di][3]);arrows();upd();
  document.querySelectorAll('.stats [data-n]').forEach(b=>b.textContent=num(+b.dataset.n));
  $('zoom').dispatchEvent(new Event('input'))}
document.addEventListener('mushafi:lang',relang);
}
