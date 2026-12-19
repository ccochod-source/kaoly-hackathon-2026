import csv
from datetime import date
from collections import Counter

def read(path):
    with open('data/'+path+'.csv',encoding='utf-8-sig') as f:
        yield from csv.DictReader(f)

groups={}
for r in read('commerce/devis'):
    d,e=r['date_demande'],r['date_envoi']
    if not ('2024-12-01'<=d<=e<='2026-10-31'): continue
    days=(date.fromisoformat(e)-date.fromisoformat(d)).days
    amount=round(float(r['montant_ht'])*100)
    won=r['statut']=='accepte' and '2024-12-01'<=r['date_reponse']<='2026-11-30'
    for key in ['total',r['origine'],r['agence'],'<3000' if amount<300000 else '3000+']:
        groups.setdefault((key,days>3),[]).append((amount,won))
for key,rows in sorted(groups.items()):
    n=len(rows)
    k=sum(w for a,w in rows)
    print(key,n,k,round(100*k/n,1),round(sum(a for a,w in rows)/100),round(sum(a for a,w in rows if w)/100))
calls=Counter()
for r in read('telephonie/appels_aircall'):
    if '2024-12-01'<=r['date_heure'][:10]<='2026-11-30' and r['file'].startswith('SAV'):
        calls[r['file'],r['decroche']]+=1
print(calls)
print('Scénarios', 200*.03, sum(n for (_,s),n in calls.items() if s=='non')*.3*.05)
