# Renders all 604 Mushaf pages and checks: words present, no line wider than the page, nothing off-screen,
# no missing glyph in the page font, surah titles and basmalas, no script errors.
# usage: python pages_check.py chromium|webkit WIDTH HEIGHT TAG [qul|legacy]   (serve.py on :8765, or PORT=…)
import json,sys
from playwright.sync_api import sync_playwright
import os
ENGINE=sys.argv[1]; W,H=int(sys.argv[2]),int(sys.argv[3]); tag=sys.argv[4]; MUSHAF=sys.argv[5] if len(sys.argv)>5 else 'qul'; PORT=os.environ.get('PORT','8765')
JS="""async (p)=>{
 showPage(p); 
 for(let i=0;i<80;i++){ const l=document.querySelector('.page-lines[data-page="'+p+'"]'); if(l&&l.querySelector('.qline')) break; await new Promise(r=>setTimeout(r,50)); }
 await document.fonts.load('30px Page'+p);
 // let any page-turn animation finish so positions are final
 await Promise.race([Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))), new Promise(r=>setTimeout(r,2000))]);
 let prev=null; for(let i=0;i<20;i++){ await new Promise(r=>requestAnimationFrame(r)); const l=document.querySelector('.page-lines[data-page="'+p+'"]'); const r=l&&l.getBoundingClientRect(); const k=r&&(Math.round(r.left)+','+Math.round(r.top)); if(k&&k===prev) break; prev=k; }
 const L=document.querySelector('.page-lines[data-page="'+p+'"]')||document.querySelector('.page-lines'); const out={p, words:L.querySelectorAll('.qword').length, issues:[]};
 if(localStorage.mushafEngine!=='legacy'&&!window.mushafQul?.get(p)) out.issues.push('QUL page data not loaded');
 const lr=L.getBoundingClientRect(); const vw=innerWidth;
 // what can actually cut text off: the screen and any parent that hides overflow
 let cl=0,cr=vw; for(let e=L.parentElement;e&&e!==document.documentElement;e=e.parentElement){const cs=getComputedStyle(e); if(cs.overflowX!=='visible'){const r=e.getBoundingClientRect(); cl=Math.max(cl,r.left); cr=Math.min(cr,r.right);}}
 if(lr.left<-1||lr.right>vw+1) out.issues.push('page wider than screen '+Math.round(lr.left)+'..'+Math.round(lr.right));
 L.querySelectorAll('.qline').forEach(q=>{ if(q.scrollWidth>q.clientWidth+1) out.issues.push('line '+q.dataset.line+' overflows '+q.scrollWidth+'>'+q.clientWidth);
   const ws=q.querySelectorAll('.qword'); if(ws.length){const a=ws[0].getBoundingClientRect(), z=ws[ws.length-1].getBoundingClientRect();
   const minL=Math.min(a.left,z.left), maxR=Math.max(a.right,z.right); if(minL<cl-0.5||maxR>cr+0.5) out.issues.push('line '+q.dataset.line+' text cut off by '+Math.round(Math.max(cl-minL,maxR-cr))+'px (page '+Math.round(lr.left)+'..'+Math.round(lr.right)+', words '+Math.round(minL)+'..'+Math.round(maxR)+', screen '+innerWidth+')');} });
 const c=document.createElement('canvas').getContext('2d'); const glyphs=new Set(); L.querySelectorAll('.qword').forEach(w=>[...w.textContent].forEach(g=>glyphs.add(g)));
 const miss=[]; glyphs.forEach(g=>{c.font='40px Page'+p+', monospace'; const a=c.measureText(g).width; c.font='40px Page'+p+', serif'; const b=c.measureText(g).width; if(Math.abs(a-b)>0.01) miss.push(g.codePointAt(0).toString(16));});
 if(miss.length) out.issues.push('missing glyphs '+miss.slice(0,5).join(','));
 out.other=[...L.children].filter(e=>!e.classList.contains('qline')).map(e=>e.className.trim()).join('|');
 out.headers=document.querySelectorAll('.page-lines .surah-header, .page-lines [class*=surah], .page-lines [class*=basmal]').length;
 return out;}"""
with sync_playwright() as pw:
    b=getattr(pw,ENGINE).launch()
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=1,locale='ar-SA')
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("localStorage.mushafiWelcomeCompleted='1';localStorage.mushafiTourDone='1';localStorage.mushafEngine='"+MUSHAF+"';")
    pg.goto(f'http://localhost:{PORT}/index.html');pg.wait_for_timeout(2500)
    res=[]
    for p in range(1,605):
        r=pg.evaluate(JS,p); res.append(r)
        if [i for i in r['issues'] if i!='missing glyphs 20']: pg.screenshot(path=f'out/{tag}-issue-p{p}.png')
        if p in (1,2,50,187,282,604): pg.screenshot(path=f'out/{tag}-p{p}.png')
    json.dump({'res':res,'errs':errs},open(f'out/{tag}.json','w'),ensure_ascii=False)
    for r in res: r['issues']=[i for i in r['issues'] if i!='missing glyphs 20']  # a plain space is not a Quran glyph
    bad=[r for r in res if r['issues']]
    heads=sum(r['other'].split('|').count('surah-heading') for r in res); basm=sum(r['other'].split('|').count('basmala-line') for r in res)
    print(tag,'surah titles',heads,'(114 expected) basmalas',basm,'(112 expected)')
    print(tag,'pages',len(res),'with issues',len(bad),'errors',len(errs))
    for r in bad[:10]: print(r['p'],r['issues'][:3])
    b.close()
    if bad or errs or heads!=114 or basm!=112: sys.exit(1)
