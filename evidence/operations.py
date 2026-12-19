import csv
from datetime import datetime
from collections import Counter

def rows(path,sep=','):
    with open('data/'+path+'.csv',encoding='utf-8-sig') as f:
        r=csv.reader(f,delimiter=sep)
        next(r)
        return list(r)

def lyon_date(s):
    for fmt in ('%d/%m/%Y','%d/%m/%y','%Y-%m-%d'):
        try:return datetime.strptime(s,fmt).date().isoformat()
        except ValueError:pass
    raise ValueError(s)

def minutes(s):
    if 'h' not in s:return int(s)
    h,m=s.split('h')
    return int(h)*60+int(m or 0)

def period(d):return '2025-12-01'<=d<='2026-11-30'
p=rows('interventions/interventions_idf')
orig={x[0]:x[13] for x in p if x[5]=='depannage' and x[12]=='terminee' and x[9][:10]<='2026-11-30'}
for lyon in (False,True):
    if lyon:
        a=[x for x in rows('interventions/interventions_lyon',';') if x[12]=='TERMINEE' and period(lyon_date(x[10]))]
        dep=[x for x in a if x[6]=='DEP']
        ret=[x for x in a if x[6]=='RETOUR']
    else:
        a=[x for x in p if x[12]=='terminee' and period(x[9][:10])]
        dep=[x for x in a if x[5]=='depannage']
        ret=[x for x in a if x[5]=='revisite']
    print(lyon,len(dep),len(ret),100*len(ret)/(len(dep)+len(ret)),Counter(x[13] for x in dep))
    for group in [ret] if lyon else [ret]+[[x for x in ret if orig.get(x[18])==k] for k in ('piece_a_commander','non_resolu',None)]:
        print(len(group),sum(minutes(x[11]) for x in group)/60,0 if lyon else sum(int(x[10]) for x in group)/60)
c=rows('contrats/contrats_maintenance')
active={x[1] for x in c if x[8]=='actif'}
for g in ([x for x in c if x[8]=='actif'],[x for x in c if x[8]=='échu non renouvelé' and period(x[7]) and x[1] not in active]):
    print(len(g),len(set(x[1] for x in g)),sum(int(x[5]) for x in g),Counter(x[0][:6] for x in g))
