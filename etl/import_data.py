"""Validate exports locally. --sql streams a transaction for psql."""
import argparse
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from examples.load_data import DATA_DIR, iter_jsonl, load_csv, parse_lyon_duration_minutes

KINDS = dict(zip(
    'clients_idf_sellsy clients_lyon_ebp salaries parc_equipements planning_techniciens interventions_planifiees interventions_idf interventions_lyon pieces_utilisees catalogue_pieces stock_magasins stock_vehicules garanties_constructeur contrats_maintenance devis factures_idf_sage factures_lyon_ebp courriels teams appels_aircall'.split(),
    'customer customer employee equipment shift job visit visit part_usage part depot kit warranty contract quote invoice invoice email message call'.split()))
PARIS = ZoneInfo('Europe/Paris')
NUMBERS = set('stock_gennevilliers stock_venissieux quantite quantite_cible_kit nb_equipements duree_sur_site_min trajet_min charge_kg seuil_reappro nb_relances Relances'.split())
MONEY = {'montant_ht':'amountCents', 'Total HT':'amountCents', 'prix_achat_ht':'purchaseCents',
         'prix_vente_ht':'saleCents', 'prix_annuel_ht':'annualCents', 'avoir_ht':'creditCents',
         'montant_reclame_ht':'claimedCents', 'montant_ttc':'grossCents', 'Total TTC':'grossCents'}
DATES = {'Date','Date création','Réglée le','Echéance','Date interv','Date demande','Saisi le',
         'dernier_renouvellement','debut_intervention','dernier_controle_etancheite'}


def date(value):
    if '/' in value:
        d, m, rest = value.split('/')
        y, _, time = rest.partition(' ')
        value = f'{int(y) + (2000 if len(y)==2 else 0):04}-{int(m):02}-{int(d):02} {time}'.strip()
    dt = datetime.fromisoformat(value.replace('Z','+00:00'))
    if len(value) == 10:
        return dt.date().isoformat()
    return (dt.astimezone(PARIS) if dt.tzinfo else dt.replace(tzinfo=PARIS)).isoformat()


def normalize(row, issues):
    out = {}
    for key, v in row.items():
        if isinstance(v,str):
            v = v.strip() or None
        if v is not None:
            if key in NUMBERS or key in MONEY or key == 'Encours autorisé':
                num = Decimal(''.join(str(v).split()).replace(',','.'))
                if key in MONEY:
                    out[MONEY[key]] = int(num * 100)
                v = int(num) if num == int(num) else float(num)
            elif key.startswith('date') or key in DATES:
                try:
                    v = date(v)
                except ValueError:
                    issues['invalid date '+key] += 1
                    out[key+'_raw'] = v
                    v = None
        out[key] = v
    if out.get('date_fin') and out.get('date_debut') and out['date_fin'] < out['date_debut']:
        issues['inverted contract dates'] += 1
    return out


def records(files, revision, issues, counts, aliases):
    customers, by_siret, sites = {}, {}, {}
    initials = defaultdict(list)
    for name, kind in KINDS.items():
        meta = files[name]
        path = meta['path']
        rows = load_csv(path) if path.endswith('.csv') else iter_jsonl(path)
        seen = set()
        counts[path] = 0
        for n, raw in enumerate(rows,1):
            counts[path] += 1
            r = normalize(raw,issues)
            def pick(*keys):
                return next((r[k] for k in keys if r.get(k) is not None), None)
            id_ = str(next(iter(raw.values())))
            if kind in ('call','part_usage'):
                id_ = f'{kind}-{n}'
            if kind == 'shift':
                id_ = r['matricule']+'-'+r['date']
            if kind == 'kit':
                id_ = r['technicien']+'-'+r['ref']
            if id_ in seen:
                issues['duplicate '+kind] += 1
                id_ += '#'+str(n)
            seen.add(id_)
            external = pick('client_ref','Code client','id_client','Code')
            tech = pick('technicien','matricule')
            site = {'Gennevilliers':'idf','Vénissieux':'lyon'}.get(pick('site','agence'))
            site = site or ('lyon' if '_lyon' in name else 'idf' if '_idf' in name else sites.get(external or tech))
            if kind == 'employee':
                sites[id_] = site
                initials[site,r['initiales']].append(id_)
            if r.get('Tech'):
                options = initials[site,r['Tech']]
                if len(options)==1:
                    tech = options[0]
                else:
                    issues['ambiguous initials' if options else 'unknown initials'] += 1
            if kind == 'customer':
                sites[id_] = site
                siret = ''.join((pick('siret','Siret') or '').split())
                verified = bool(re.fullmatch('[0-9]{14}',siret))
                canonical = by_siret.setdefault(siret,id_) if verified else id_
                aliases.append((revision,path,id_,canonical,1,'SIRET' if verified else 'external ID'))
                if canonical in customers:
                    customers[id_] = customers[canonical]
                    customers[id_]['aliases'].append(id_)
                    customers[id_]['aliasNames'].append(pick('Nom','raison_sociale'))
                    continue
                r.update(name=pick('Nom','raison_sociale'),city=pick('ville','Ville'),
                         address=pick('adresse','Adresse 1'),siret=siret or None,aliases=[id_],aliasNames=[])
                customers[id_] = r
            if external and external not in customers:
                issues['missing customer '+kind] += 1
            customer = customers.get(external,{}).get('id')
            if kind == 'customer':
                customer = id_
            if kind == 'job':
                start,end = r['creneau_prevu'].split('-')
                r.update(start=date(r['date_prevue']+'T'+start),end=date(r['date_prevue']+'T'+end),
                         priority=r['priorite'],symptoms=r.get('notes_dispatch'))
            if kind == 'visit':
                r.update(durationMinutes=parse_lyon_duration_minutes(r['Durée']) if 'Durée' in r else r['duree_sur_site_min'])
            if kind == 'kit':
                r.update(qty=r['quantite'])
            occurred = pick('debut_intervention','Date interv','date_facture','Date','date','date_heure','start','date_demande','date_debut')
            r.update(id=id_,site=site,source='export',customerId=customer,technicianId=tech,
                     equipmentId=pick('equipement_id'),contractId=pick('contrat_id'),status=pick('statut','Etat'),
                     evidence=dict(path=path,id=id_,revision=revision))
            r[kind+'Id'] = id_
            if kind != 'customer':
                yield (revision,kind,id_,site,customer,r['equipmentId'],occurred,r,path,n)
            else:
                r['sourceRow'] = n
        if counts[path] != meta['rows']:
            raise ValueError(f'Unexpected count: {path}')
    for key,r in customers.items():
        if key == r['id']:
            yield (revision,'customer',key,r['site'],key,None,None,r,r['evidence']['path'],r['sourceRow'])


def literal(v):
    if v is None:
        return 'NULL'
    if isinstance(v,dict):
        v = json.dumps(v,ensure_ascii=False,allow_nan=False)
    return "'" + str(v).replace("'","''") + "'"


def insert(table, columns, rows, conflict):
    print(f'INSERT INTO ref.{table} ({columns}) VALUES')
    print(',\n'.join('('+','.join(map(literal,row))+')' for row in rows))
    print('ON CONFLICT ('+conflict+') DO NOTHING;')


def run(sql=False):
    schema = DATA_DIR/'SCHEMA.json'
    files = {Path(m['path']).stem:m for m in json.loads(schema.read_text())['files']}
    if files.keys() != KINDS.keys():
        raise ValueError('Unexpected source list')
    digest = hashlib.sha256(schema.read_bytes())
    for meta in files.values():
        digest.update((DATA_DIR/meta['path']).read_bytes())
    revision = 'v1-'+digest.hexdigest()
    issues, counts, aliases, batch = Counter(), {}, [], []
    if sql:
        print("BEGIN; SET LOCAL standard_conforming_strings=on; SET LOCAL TIME ZONE 'Europe/Paris';")
        insert('imports','revision,counts,issues',[(revision,{}, {})],'revision')
    def flush():
        if sql and batch:
            insert('records','revision,kind,source_id,site,customer_id,equipment_id,occurred_at,payload,source_path,row_no',
                   batch,'revision,kind,source_id')
        batch.clear()
    totals = Counter()
    for row in records(files,revision,issues,counts,aliases):
        totals[row[1]] += 1
        batch.append(row)
        if len(batch)==500:
            flush()
    flush()
    if sql:
        for i in range(0,len(aliases),500):
            insert('aliases','revision,source,external_id,canonical_id,confidence,reason',
                   aliases[i:i+500],'revision,source,external_id')
        print(f'UPDATE ref.imports SET counts={literal(counts)},issues={literal(issues)} WHERE revision={literal(revision)}; COMMIT;')
    return dict(revision=revision,counts=counts,issues=issues,totals=totals,aliases=len(aliases))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sql',action='store_true')
    print(json.dumps(run(parser.parse_args().sql)),file=sys.stderr)
