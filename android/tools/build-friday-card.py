#!/usr/bin/env python3
"""Writes the «friday» lists of assets/daily-reminders.json (the Friday card in app-cards.js).
Hadiths come from the Sahih Muslim text in assets/muslim-library.json, so none is typed here.
Run from android/. --check only compares."""
import json,re,sys
muslim={}
def walk(o):
    if isinstance(o,dict):
        if o.get('matn') and o.get('id'):muslim.setdefault(o['id'],o['matn'])
        for x in o.values():walk(x)
    elif isinstance(o,list):
        for x in o:walk(x)
walk(json.load(open('assets/muslim-library.json',encoding='utf8')))
arabic=str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩')
def item(i,title,**more):
    text=' '.join(re.sub('[\u200e\u200f"«»]','',muslim[i]).split()).rstrip('. ')
    return dict(title=title,text=text,reference='صحيح مسلم '+re.sub(r'\D','',i).translate(arabic),url='https://sunnah.com/muslim:'+i,**more)
friday=dict(
 sunan=[item('846b','الاغتسال',id='ghusl'),item('846b','السواك والطيب',id='siwak',sub='الطيب للرجال'),item('850a','التبكير إلى المسجد',id='early'),
        item('857b','الإنصات للخطبة',id='listen'),item('852e','الإكثار من الدعاء',id='dua',guide=4)],
 salawat=item('408','الصلاة على النبي ﷺ'),
 virtues=[item('854a','خير يوم طلعت عليه الشمس'),item('857a','مغفرة ما بين الجمعتين'),item('852e','ساعة إجابة')])
p='assets/daily-reminders.json';data=json.load(open(p,encoding='utf8'))
if '--check' in sys.argv:
    ok=data.get('friday')==friday;print('friday card matches the sources' if ok else 'friday card DIFFERS');sys.exit(0 if ok else 1)
data['friday']=friday;open(p,'w',encoding='utf8').write(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
for x in friday['sunan']+[friday['salawat']]+friday['virtues']:print(x['title'],'|',x['text'],'|',x['reference'])
