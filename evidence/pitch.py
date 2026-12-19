"""Depuis la racine du dépôt. Python standard, lecture seule. Montants en euros."""
import csv
from collections import Counter
from datetime import date,datetime
from decimal import Decimal as D
def read(path):
    with open('data/'+path+'.csv',encoding='utf-8-sig') as f:
        yield from csv.DictReader(f,delimiter=';' if 'lyon' in path else ',')
def day(s):
    if not s:return None
    if '/' in s:return datetime.strptime(s,'%d/%m/%y' if len(s)==8 else '%d/%m/%Y').date()
    return date.fromisoformat(s[:10])
end=day('2026-11-30')
open_items=[]
for source in ['idf_sage','lyon_ebp']:
    for row in read('finance/factures_'+source):
        def get(a,b):return row[a if source=='idf_sage' else b]
        paid=day(get('date_reglement','Réglée le'))
        if day(get('date_facture','Date'))>end or (paid and paid<=end):continue
        open_items.append((get('client_ref','Code client'),D(''.join(get('montant_ttc','Total TTC').split()).replace(',','.')),(end-day(get('date_echeance','Echéance'))).days,get('nb_relances','Relances')))
print('Encours export TTC',sum(x[1] for x in open_items))
for age in (0,30,90):
    items=[x for x in open_items if x[2]>age]
    zero=[x for x in items if x[3]=='0']
    clients=Counter()
    for c,v,_,_ in items:clients[c]+=v
    print('Retard supérieur à',age,'jours',len(items),sum(clients.values()),'zéro relance',len(zero),sum(x[1] for x in zero),'20 premiers comptes',sum(v for k,v in clients.most_common(20)))
calls=[r for r in read('telephonie/appels_aircall') if r['file'].startswith('SAV') and '2025-12-01'<=r['date_heure'][:10]<='2026-11-30']
print('SAV',len(calls),Counter(r['decroche'] for r in calls))
quotes=[r for r in read('commerce/devis') if '2025-11-01'<=r['date_demande']<=r['date_envoi']<='2026-10-31' and r['objet'].startswith('Remplacement')]
for fast in (True,False):
    cohort=[r for r in quotes if ((day(r['date_envoi'])-day(r['date_demande'])).days<=3)==fast]
    accepted=[r for r in cohort if r['statut']=='accepte' and day(r['date_envoi'])<=day(r['date_reponse'])<=end]
    basket=sum(D(r['montant_ht']) for r in accepted)/len(accepted)
    print('Sous 3 jours',fast,'envoyés',len(cohort),'acceptés',len(accepted),'panier HT',round(basket,2))
for points in (0,1,3,5):
    extra=400*points/100
    print('Scénario',points,'points',extra,'ventes',extra*9720,'CA HT potentiel',extra*9720*.25-990*12,'contribution après abonnement hors déploiement')
