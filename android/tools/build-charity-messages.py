#!/usr/bin/env python3
"""Writes the «charity» list of assets/daily-reminders.json (Ehsan card + the reminder on the 27th).
Verses are cut by word numbers from assets/quran.js and hadiths from the Sahih Muslim text in
assets/muslim-library.json, so no religious text is typed here. Run from android/. --check only compares."""
import json,re,sys
quran=dict(re.findall(r'"verse_key": "(\d+:\d+)", "text_uthmani": "([^"]+)"',open('assets/quran.js',encoding='utf8').read()))
muslim={}
def walk(o):
    if isinstance(o,dict):
        if o.get('matn') and o.get('id'):muslim.setdefault(o['id'],o['matn'])
        for x in o.values():walk(x)
    elif isinstance(o,list):
        for x in o:walk(x)
walk(json.load(open('assets/muslim-library.json',encoding='utf8')))
def ayah(key,a,b,ref,title,notice=''):
    return dict(type='ayah',title=title,notice=notice,text=' '.join(quran[key].split(' ')[a:b]),reference=ref,url='https://quran.com/'+key.replace(':','/'))
def hadith(i,a,b,ref,title,notice=''):
    w=[x for x in re.sub('[\u200e\u200f"]','',muslim[i]).split()]
    t=' '.join(w[a:b]).replace(' .','.')
    return dict(type='hadith',title=title,notice=notice,text=t.rstrip('. '),reference=ref,url='https://sunnah.com/muslim:'+i)
def tip(title,text,notice=''):return dict(type='tip',title=title,notice=notice,text=text,reference='',url='')
charity=[
 ayah('2:110',5,13,'البقرة ١١٠','بين وردك وأذكارك… بابٌ للخير','يوم الراتب… ابدأه بصدقة'),
 hadith('2588',0,5,'صحيح مسلم ٢٥٨٨','صدقتك لا تُنقص مالك'),
 tip('اجعل لك صدقة شهرية ثابتة','مبلغ بسيط كل شهر أيسر من مبلغ كبير متقطع.','مع كل راتب… صدقة ثابتة'),
 ayah('34:39',12,24,'سبأ ٣٩','ما تنفقه يخلفه الله عليك'),
 hadith('1016a',0,None,'صحيح مسلم ١٠١٦','تصدّق ولو بالقليل'),
 ayah('2:261',0,17,'البقرة ٢٦١','حبةٌ تُنبت سبع سنابل'),
 ayah('3:92',0,7,'آل عمران ٩٢','أنفق مما تحب'),
 hadith('1631',0,None,'صحيح مسلم ١٦٣١','صدقةٌ جارية يبقى أجرها'),
 ayah('2:272',23,32,'البقرة ٢٧٢','خيرك يعود إليك'),
 tip('ابدأ بالصدقة قبل المصاريف','خصّص جزءًا من دخلك للصدقة أول الشهر حتى لا يفوتك.','يوم الراتب… الصدقة أولًا'),
 hadith('1010',0,None,'صحيح مسلم ١٠١٠','ملكان يدعوان كل صباح'),
 ayah('73:20',70,82,'المزمل ٢٠','تجده عند الله أعظم أجرًا'),
]
p='assets/daily-reminders.json';data=json.load(open(p,encoding='utf8'))
if '--check' in sys.argv:
    ok=data.get('charity')==charity;print('charity messages match the sources' if ok else 'charity messages DIFFER');sys.exit(0 if ok else 1)
data['charity']=charity;open(p,'w',encoding='utf8').write(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
for c in charity:print(c['type'],'|',c['text'],'|',c['reference'])
