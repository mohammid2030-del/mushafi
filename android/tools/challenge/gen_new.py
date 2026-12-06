# Generates content/challenge/expansion-1.json from new_questions.py with checks.
import json,re,random,sys,os
here=os.path.dirname(os.path.abspath(__file__)); root=os.path.abspath(here+'/../..')
exec(open(here+'/new_questions.py',encoding='utf8').read())
strip=lambda t: re.sub(r'[ً-ْٰ‏‎ـ]','',t)
norm=lambda t: re.sub(r'[^ء-ي0-9 ]','',strip(t)).replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ة','ه').replace('ى','ي')
muslim={e['id']:strip(e['text']) for e in json.load(open(root+'/assets/muslim-library.json',encoding='utf8'))['entries']}
old=[q for f in sorted(os.listdir(root+'/content/challenge')) if f.endswith('.json') and f!='expansion-1.json' for q in json.load(open(root+'/content/challenge/'+f,encoding='utf8'))]
def words(t): return {w for w in norm(t).split() if len(w)>2}
out=[];err=[];seen={}
rnd=random.Random('mushafi-expansion-1')
for n,(cat,d,qt,ok,wrong,ex,src) in enumerate(Q,1):
  if len(wrong)!=3 or len({ok,*wrong})!=4: err.append('options '+qt)
  if src[0]=='muslim':
    if src[1] not in muslim: err.append('missing hadith '+src[1])
    elif strip(src[2]) not in muslim[src[1]]: err.append(f'keyword {src[2]} not in {src[1]}')
    source={'kind':'muslim','id':src[1]}
  elif src[0]=='bukhari': source={'kind':'bukhari','id':src[1]}
  else: source={'kind':'book','ref':src[1]}
  key=norm(qt)
  if key in seen: err.append('dup question '+qt)
  seen[key]=1
  for o in old+out:
    a,b=words(qt),words(o['question'])
    if o['options'][o['correct']]==ok and a and len(a&b)/len(a|b)>0.45: err.append(f'near-dup: {qt} ~ {o["question"]}')
  opts=[ok]+wrong; rnd.shuffle(opts)
  out.append({'id':f'x1-{cat}-{n:03d}','category':cat,'difficulty':d,'question':qt,'options':opts,'correct':opts.index(ok),'explanation':ex,'source':source})
if err: print('\n'.join(err)); sys.exit(1)
json.dump(out,open(root+'/content/challenge/expansion-1.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print('ok',len(out))
