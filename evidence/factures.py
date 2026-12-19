import csv,re,statistics
from datetime import datetime
from collections import Counter,defaultdict

def rows(path):
    with open('data/'+path+'.csv',encoding='utf-8-sig') as f:
        reader=csv.reader(f,delimiter=';' if 'lyon' in path else ',')
        next(reader)
        return list(reader)

def date(s):
    s=s.split()[0]
    return datetime.strptime(s,('%d/%m/%y' if len(s)==8 else '%d/%m/%Y') if '/' in s else '%Y-%m-%d').date().isoformat()

contracts=defaultdict(list)
for r in rows('contrats/contrats_maintenance'):
    contracts[r[1]].append((date(r[3]),date(r[7]) if r[7] else '9999'))
for ly,site,travel,rate in [(False,'idf',79,92),(True,'lyon',69,86)]:
    jobs=rows('interventions/interventions_'+site)
    ids=Counter(r[0].strip() for r in jobs)
    bills=defaultdict(list)
    unknown=set()
    blank=0
    for r in rows('finance/factures_'+('lyon_ebp' if ly else 'idf_sage')):
        k=r[4 if ly else 5].strip()
        if date(r[1])>'2026-11-30':continue
        if k:bills[k].append((date(r[1]),r[2]))
        elif r[3 if ly else 4].lower()=='intervention':blank+=1;unknown.add(r[2])
    print(site,len(jobs),len(ids),len(bills),len(bills.keys()-ids.keys()),blank,
          sum(len(v)>1 for v in bills.values()),sum(any(c!=r[3] for _,c in bills.get(r[0],[])) for r in jobs))
    def key(r):
        return r[3],date(r[10 if ly else 9])
    counts=Counter(key(r) for r in jobs if r[10 if ly else 9])
    unknown.update(c for k in bills.keys()-ids.keys() for _,c in bills[k])
    delays=[]
    costs=[]
    for r in jobs:
        k=r[0].strip()
        if r[12].lower()!='terminee' or r[6 if ly else 5] not in ('DEP','depannage'):continue
        c,d=key(r)
        if not '2025-10-20'<=d<='2026-10-19':continue
        if not ly and (r[17] or r[18]):continue
        if any(a<=d<=b for a,b in contracts[c]):continue
        if not c or not k or ids[k]!=1 or counts[c,d]>1:continue
        if re.search('gratuit|offert|doublon|garantie|geste commercial|non factur|sans factur',r[14 if ly else 15],re.I):continue
        s=r[11]
        m=sum(int(x)*w for x,w in zip(s.split('h'),[60,1])) if 'h' in s else int(s or 0)
        if m<=0:continue
        if k in bills:
            f,client=min(bills[k])
            if client==c and f>=d:delays.append((datetime.fromisoformat(f)-datetime.fromisoformat(d)).days)
        elif c not in unknown:costs.append(rate*max(2,(m+29)//30)//2)
    print(len(costs),travel*len(costs),sum(costs),len(delays),statistics.median(delays),sorted(delays)[(9*len(delays)-1)//10],sum(x>=42 for x in delays))
