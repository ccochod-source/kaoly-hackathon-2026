import csv,json
from pathlib import Path
def rows(file):
    with open('data/'+file+'.csv',encoding='utf-8-sig') as f:
        return list(csv.DictReader(f,delimiter=';' if 'lyon' in file else ','))
clients={r['id_client']:r['adresse']+' '+r['code_postal']+' '+r['ville'] for r in rows('crm/clients_idf_sellsy')}
clients.update({r['Code']:r['Adresse 1']+' '+r['CP']+' '+r['Ville'] for r in rows('crm/clients_lyon_ebp')})
names={r['matricule']:r['prenom']+' '+r['nom'][:1]+'.' for r in rows('rh/salaries')}
parts={r['ref']:r['libelle'] for r in rows('stock/catalogue_pieces')}
equipment={r['equipement_id']:r for r in rows('parc/parc_equipements')}
work={(r['date'],r['matricule']) for r in rows('rh/planning_techniciens') if r['statut']=='travail'}
out=[]
for r in rows('interventions/interventions_planifiees'):
    e=equipment.get(r['equipement_id'],{})
    t=r['technicien']
    out.append(dict(id=r['planif_id'],day=r['date_prevue'],slot=r['creneau_prevu'],city='Paris' if r['agence']=='Gennevilliers' else 'Lyon',name=r['client_nom'],address=clients.get(r['client_ref'],''),tech=t,person=names.get(t,t),days=[i for i in range(1,6) if ('2026-12-0'+str(i),t) in work],kind=dict(revisite='Retour sur site',depannage='Dépannage',preventive='Maintenance')[r['type']],priority=r['priorite'],stage=dict(planifiee='Prévue',en_cours='En cours',en_attente_piece='Pièce attendue')[r['statut']],part=parts.get(r['piece_attendue'],r['piece_attendue']),unit=e.get('type','Équipement à vérifier'),model=e.get('modele',''),place=e.get('localisation',''),note=''))
Path('.terrain.json').write_text(json.dumps(out,ensure_ascii=False))
print(len(out),out[0])
