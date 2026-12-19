"""Validate exports locally. --sql streams a transaction for psql."""
import argparse
import csv
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from examples.load_data import DATA_DIR, parse_lyon_duration_minutes

KINDS = dict(zip(
    'clients_idf_sellsy clients_lyon_ebp salaries parc_equipements planning_techniciens interventions_planifiees interventions_idf interventions_lyon pieces_utilisees catalogue_pieces stock_magasins stock_vehicules garanties_constructeur contrats_maintenance devis factures_idf_sage factures_lyon_ebp courriels teams appels_aircall'.split(),
    'customer customer employee equipment shift job visit visit part_usage part depot kit warranty contract quote invoice invoice email message call'.split()))
PARIS = ZoneInfo('Europe/Paris')
NUMBERS = set('attente_s duree_s temps_travail_pct stock_gennevilliers stock_venissieux quantite quantite_cible_kit nb_equipements duree_sur_site_min trajet_min charge_kg seuil_reappro nb_relances Relances'.split())
MONEY = {'Encours autorisé':'creditLimitCents','montant_ht':'amountCents', 'Total HT':'amountCents', 'prix_achat_ht':'purchaseCents',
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
            if key in NUMBERS or key in MONEY:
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


DAYS = {f'2026-12-0{i}' for i in range(1,6)}
RULES = ('conditions_contrats_2026','grille_tarifaire_2026','procedure_depannage_2019')


def contract_term(r):
    # Keep the exported value independently of the inclusive sales boundary.
    r['sourceEndDate'] = r.get('date_fin')
    if r['sourceEndDate'] or r.get('date_fin_raw') or r['statut'] != 'actif':
        return
    anchor = r.get('dernier_renouvellement') or r.get('date_debut')
    if not anchor or r.get('dernier_renouvellement_raw'):
        return
    start = datetime.fromisoformat(anchor).date()
    try:
        anniversary = start.replace(year=start.year+1)
    except ValueError:  # February 29
        anniversary = start.replace(year=start.year+1, month=3, day=1)
    r['date_fin'] = (anniversary - timedelta(days=1)).isoformat()
    r['endDateBasis'] = 'dernier_renouvellement' if r.get('dernier_renouvellement') else 'date_debut'


def source_rows(meta):
    path = meta['path']
    columns = list(meta['columns_fr_to_en'])
    with (DATA_DIR/path).open(encoding='utf-8-sig', newline='') as stream:
        if meta['format'] == 'csv':
            reader = csv.reader(stream, delimiter=meta['delimiter'], strict=True)
            if next(reader, None) != columns:
                raise ValueError(f'Unexpected header {path}')
            for n, values in enumerate(reader, 1):
                if len(values) != len(columns):
                    raise ValueError(f'Invalid columns {path}:{n}')
                yield dict(zip(columns, values))
        elif meta['format'] == 'jsonl':
            for n, line in enumerate(stream, 1):
                row = json.loads(line)
                if row.keys() != meta['columns_fr_to_en'].keys():
                    raise ValueError(f'Invalid fields {path}:{n}')
                yield row
        else:
            raise ValueError(f'Unknown format {path}')


def records(files, revision, issues, counts, aliases):
    customers, by_siret, sites = {}, {}, {}
    shifts, equipment, contracts = {}, {}, {}
    scheduled, occupied = Counter(), defaultdict(list)
    visits = {}
    initials = defaultdict(list)
    for name, kind in KINDS.items():
        meta = files[name]
        path = meta['path']
        rows = source_rows(meta)
        seen = set()
        counts[path] = 0
        for n, raw in enumerate(rows,1):
            counts[path] += 1
            r = normalize(raw,issues)
            def pick(*keys):
                return next((r[k] for k in keys if r.get(k) is not None), None)
            id_ = str(r[next(iter(meta['columns_fr_to_en']))] or '')
            if kind in ('call','part_usage'):
                id_ = f'{kind}-{n}'
            if kind == 'shift':
                id_ = r['matricule']+'-'+r['date']
            if kind == 'kit':
                id_ = r['technicien']+'-'+r['ref']
            if not id_.strip() or (id_ in seen and kind in ('customer','employee','equipment','contract','job','shift')):
                raise ValueError(f'Invalid key {path}:{n}')
            if id_ in seen:
                issues['duplicate '+kind] += 1
                id_ += '#'+str(n)
            seen.add(id_)
            external = pick('client_ref','Code client','id_client','Code')
            tech = pick('technicien','matricule')
            site = {'Gennevilliers':'idf','Vénissieux':'lyon'}.get(pick('site','agence'))
            site = site or ('lyon' if '_lyon' in name else 'idf' if '_idf' in name else sites.get(external or tech))
            if kind == 'employee':
                r.update(sourceSite=r["site"],name=f"{r['prenom']} {r['nom']}",role=r['poste'],level=r['niveau_technique'])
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
                canonical = by_siret.setdefault((site,siret),id_) if verified else id_
                aliases.append((revision,path,id_,canonical,1,'SIRET' if verified else 'external ID'))
                if canonical in customers:
                    customers[id_] = customers[canonical]
                    customers[id_]['aliases'].append(id_)
                    customers[id_].setdefault('aliasRows', []).append(dict(fields=r, evidence=dict(file=path,id=id_,row=n,revision=revision)))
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
            if kind == 'visit':
                # A repeated original key cannot safely identify a single intervention.
                original = pick('intervention_id','N° bon')
                visits[original] = None if original in visits else (site, customer, r.get('equipement_id'))
            if kind in ('part_usage', 'warranty'):
                link = visits.get(r['intervention_id'])
                if link:
                    visit_site, owner, unit = link
                    if kind == 'warranty' and r.get('equipement_id') != unit:
                        issues['warranty equipment mismatch'] += 1
                    else:
                        site, customer = visit_site, owner
                    if kind == 'part_usage':
                        r['equipement_id'] = unit
                else:
                    issues['unresolved visit '+kind] += 1
            if kind == 'contract':
                contract_term(r)
                contracts[id_] = customer
            if kind == 'equipment':
                equipment[id_] = (customer,r.get('contrat_id'))
            if kind == 'shift':
                r.update(onCall=r['astreinte']=='oui',working=r['statut']=='travail')
            if kind == 'shift' and r['date'] in DAYS:
                if not site or not r['statut']:
                    raise ValueError(f'Invalid shift {id_}')
                shifts[tech,r['date']] = r['statut']
            if kind == 'job':
                start,end = r['creneau_prevu'].split('-')
                day = r['date_prevue']
                if day not in DAYS or site != sites.get(tech) or not customer or start >= end:
                    raise ValueError(f'Invalid planned job {id_}')
                scheduled[site] += 1
                if shifts.get((tech,day)) != 'travail':
                    issues['planned outside working shift'] += 1
                if any(start < b and a < end for a,b in occupied[tech,day]):
                    issues['overlapping planned jobs'] += 1
                occupied[tech,day].append((start,end))
                if r.get('equipement_id') and equipment.get(r['equipement_id'],(None,))[0] != customer:
                    issues['planned equipment mismatch'] += 1
                duration = datetime.fromisoformat(day+'T'+end)-datetime.fromisoformat(day+'T'+start)
                r.update(durationMinutes=int(duration.total_seconds()/60),start=date(r['date_prevue']+'T'+start),end=date(r['date_prevue']+'T'+end),
                         priority=r['priorite'],symptoms=r.get('notes_dispatch'))
            if kind == 'visit':
                r.update(durationMinutes=parse_lyon_duration_minutes(r['Durée']) if 'Durée' in r else r['duree_sur_site_min'])
            if kind == 'kit':
                r.update(qty=r['quantite'])
            occurred = pick('debut_intervention','Date interv','date_facture','Date','date','date_heure','start','date_demande','date_debut')
            r.update(id=id_,site=site,source='export',customerId=customer,technicianId=tech,
                     equipmentId=pick('equipement_id'),contractId=pick('contrat_id'),status=pick('statut','Etat'),
                     evidence=dict(file=path,path=path,id=id_,row=n,revision=revision))
            r[kind+'Id'] = id_
            if kind != 'customer':
                yield (revision,kind,id_,site,customer,r['equipmentId'],occurred,r,path,n)
            else:
                r['sourceRow'] = n
        if counts[path] != meta['rows']:
            raise ValueError(f'Unexpected count: {path}')
    if scheduled != {'idf':143,'lyon':47} or Counter(day for _,day in shifts) != {
            day:14 if day.endswith('05') else 62 for day in DAYS}:
        raise ValueError('Incomplete simulated calendar')
    for owner, link in equipment.values():
        if link and (not owner or contracts.get(link) != owner):
            issues['equipment contract mismatch'] += 1
    if any(issues[k] for k in ('equipment contract mismatch','planned equipment mismatch',
                               'missing customer equipment','missing customer contract')):
        raise ValueError('Invalid customer or equipment coverage links')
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
    manifest = json.loads(schema.read_bytes())['files']
    files = {Path(m['path']).stem:m for m in manifest}
    if files.keys() != KINDS.keys() or len(files) != len(manifest):
        raise ValueError('Unexpected source list')
    digest = hashlib.sha256(schema.read_bytes())
    for meta in files.values():
        content = (DATA_DIR/meta['path']).read_bytes()
        if content.startswith(bytes.fromhex('efbbbf')) != meta['utf8_bom']:
            raise ValueError(f"Unexpected BOM {meta['path']}")
        digest.update(content)
        del content
    rules = {}
    for key in RULES:
        path = 'context-en/documents/'+key+'.md'
        body = (DATA_DIR/path).read_text(encoding='utf-8')
        if not body.strip():
            raise ValueError(path)
        rules[key] = (path,body)
        digest.update(body.encode())
    revision = 'v3-'+digest.hexdigest()
    issues, counts, aliases, batch = Counter(), {}, [], []
    if sql:
        if hasattr(sys.stdout, 'reconfigure'):
            sys.stdout.reconfigure(encoding='utf-8')
        print("BEGIN; SET LOCAL client_encoding='UTF8'; SET LOCAL standard_conforming_strings=on; SET LOCAL TIME ZONE 'Europe/Paris';")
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
    for key,(path,body) in rules.items():
        payload = dict(id=key,body=body,source='export',evidence=dict(file=path,path=path,id=key,revision=revision))
        batch.append((revision,'rule',key,None,None,None,None,payload,path,1))
        totals['rule'] += 1
    flush()
    if sql:
        for i in range(0,len(aliases),500):
            insert('aliases','revision,source,external_id,canonical_id,confidence,reason',
                   aliases[i:i+500],'revision,source,external_id')
        rev = literal(revision)
        print(f"""DO $$ BEGIN
          IF (SELECT jsonb_object_agg(kind,n) FROM (
                SELECT kind,count(*) n FROM ref.records WHERE revision={rev} GROUP BY kind
              ) grouped) IS DISTINCT FROM {literal(totals)}::jsonb
          THEN RAISE EXCEPTION 'Record totals mismatch'; END IF;
          IF (SELECT count(*) FROM ref.aliases WHERE revision={rev}) <> {len(aliases)}
             OR EXISTS (
               SELECT 1 FROM ref.aliases a LEFT JOIN ref.records c
                 ON c.revision=a.revision AND c.kind='customer' AND c.source_id=a.canonical_id
               WHERE a.revision={rev} AND
                 (c.payload->'aliases' ? a.external_id) IS NOT TRUE
             ) THEN RAISE EXCEPTION 'Customer alias mismatch'; END IF;
          IF EXISTS (SELECT 1 FROM ref.records WHERE revision={rev} AND
              (payload #>> '{{evidence,file}}' IS DISTINCT FROM source_path OR
               payload #>> '{{evidence,id}}' IS DISTINCT FROM source_id))
          THEN RAISE EXCEPTION 'Evidence mismatch'; END IF;
        END $$;""")
        print(f'UPDATE ref.imports SET counts={literal(counts)},issues={literal(issues)} WHERE revision={literal(revision)}; COMMIT;')
    return dict(revision=revision,counts=counts,issues=issues,totals=totals,aliases=len(aliases))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sql',action='store_true')
    print(json.dumps(run(parser.parse_args().sql)),file=sys.stderr)
