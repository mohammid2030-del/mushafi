import json,re,collections,sys

import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../android/assets/')
def load(fn,var):
    s=open(A+fn,encoding='utf-8').read(); i=s.index(var)+len(var); i=s.index('=',i)+1
    while s[i] in ' \n': i+=1
    return json.JSONDecoder().raw_decode(s[i:])[0]
P=load('pages.js','mushafPages')
src=open(A+'quran.js',encoding='utf-8').read(); C=json.JSONDecoder().raw_decode(src[src.index('['):])[0]
issues=collections.defaultdict(list)
# quran.js
keys=[]
for n,ch in enumerate(C,1):
    if ch['id']!=n: issues['chapter id'].append(n)
    vs=ch['verses']
    if ch.get('verses_count') and ch['verses_count']!=len(vs): issues['verses_count'].append((n,ch['verses_count'],len(vs)))
    for j,v in enumerate(vs,1):
        if v['verse_key']!=f'{n}:{j}': issues['verse key order'].append(v['verse_key'])
        t=v['text_uthmani']
        if not t.strip(): issues['empty text'].append(v['verse_key'])
        bad=[c for c in t if not ('؀'<=c<='ۿ' or 'ݐ'<=c<='ݿ' or 'ࢠ'<=c<='ࣿ' or c in ' ‌‍' or 'ﭐ'<=c<='﷿' or 'ﹰ'<=c<='﻿')]
        if bad: issues['odd chars'].append((v['verse_key'],''.join(sorted(set(bad)))))
        keys.append(v['verse_key'])
print('chapters',len(C),'verses',len(keys))
# pages
seen=[];endcount=collections.Counter();wordcount=collections.Counter()
missing_glyph=collections.defaultdict(list);prev_juz=prev_hizb=0
for p in range(1,605):
    pg=P[str(p)]
    cmap=None
    lk=[]
    for ln in sorted(pg['lines'],key=int):
        if not 1<=int(ln)<=15: issues['line number'].append((p,ln))
        for g,k,end in pg['lines'][ln]:
            if not lk or lk[-1]!=k: lk.append(k)
            if end: endcount[k]+=1
            else: wordcount[k]+=1
    if lk!=pg['keys']: issues['page keys mismatch'].append(p)
    seen+= [k for k in lk if not seen or seen[-1]!=k]
    if pg['juz']<prev_juz or pg['hizb']<prev_hizb: issues['juz/hizb order'].append(p)
    prev_juz,prev_hizb=pg['juz'],pg['hizb']
print('pages 604, verse keys seen in pages:',len(seen),'unique',len(set(seen)))
if seen!=keys: 
    issues['page order vs text']=[(i,a,b) for i,(a,b) in enumerate(zip(seen,keys)) if a!=b][:5] or ['length differs']
for k in keys:
    if endcount[k]!=1: issues['verse end marker'].append((k,endcount[k]))
# word count vs uthmani text
mm=[]
for ch in C:
    for v in ch['verses']:
        tw=len([w for w in v['text_uthmani'].split() if re.search('[ء-يٱ]',w)])
        if tw!=wordcount[v['verse_key']]: mm.append((v['verse_key'],tw,wordcount[v['verse_key']]))
print('missing glyph pages',len(missing_glyph), dict(list(missing_glyph.items())[:3]))
print('word count mismatches text vs page glyphs:',len(mm), mm[:8])
jz=load('juzs.js','juzIndex') if 'juzIndex' in open(A+'juzs.js',encoding='utf-8').read() else None
if jz:
    idmap={v['id']:v['verse_key'] for ch in C for v in ch['verses']}
    for j in jz:
        fk=idmap[j['first_verse_id']]; pgfirst=[p for p in range(1,605) if fk in P[str(p)]['keys']][0]
        if P[str(pgfirst)]['juz']!=j['juz_number'] and P[str(pgfirst)]['keys'][0]==fk: issues['juz start page'].append((j['juz_number'],fk,pgfirst))
    print('juz entries',len(jz))
    # the page's juz is the juz that is on the page when it ends (a juz that starts mid-page names the page, as printed)
    def juz_of(k): return next(j['juz_number'] for j in jz if j['first_verse_id']<=vid[k]<=j['last_verse_id'])
    vid={v['verse_key']:v['id'] for ch in C for v in ch['verses']}
    for p in range(1,605):
        if P[str(p)]['juz']!=juz_of(P[str(p)]['keys'][-1]): issues['page juz label'].append(p)
for k,v in issues.items(): print('ISSUE',k,len(v),v[:6])
if not issues: print('NO STRUCTURAL ISSUES')
