"""Préparation terrain depuis les exports Brévane du 1er décembre 2026."""
import csv
import json
from calendar import monthrange
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GWP = {'R404A': 3922, 'R134a': 1430, 'R452A': 2140, 'R449A': 1397}
SLA = {'Essentiel': '48 h ouvrées', 'Confort': '24 h ouvrées', 'Premium': '4 h en P1'}


def rows(name):
    with (ROOT / 'data' / (name + '.csv')).open(encoding='utf-8-sig', newline='') as f:
        yield from csv.DictReader(f, delimiter=';' if name.endswith('_lyon') else ',')


def parse(s):
    if not s:
        return None
    s = s.split()[0]
    if '/' in s:
        return datetime.strptime(s, '%d/%m/%y' if len(s.split('/')[-1]) == 2 else '%d/%m/%Y').date()
    return date.fromisoformat(s)


def fr(d):
    return d.strftime('%d/%m/%Y')


def fluid(e, day):
    gas = e.get('fluide')
    if not gas or gas in ('R290', 'R744'):
        return None
    charge = e['charge_kg'].replace(',', '.').strip()
    if not charge or gas not in GWP:
        return f'{gas} · vérifier la charge et le registre, seuil indéterminé'
    tonnes = float(charge) * GWP[gas] / 1000
    proof = f'{gas} · {charge} kg · {tonnes:.2f}'.replace('.', ',') + ' t éq. CO₂'
    if tonnes <= 5:
        return proof + ' · seuil interne de 5 t non dépassé'
    months = 6 if tonnes > 50 else 12
    last = parse(e['dernier_controle_etancheite'])
    if not last:
        return proof + f' · vérifier le registre, date absente (cycle de {months} mois)'
    year, m = divmod(last.month - 1 + months, 12)
    y = last.year + year
    due = date(y, m + 1, min(last.day, monthrange(y, m + 1)[1]))
    action = 'échéance à vérifier' if due <= day else 'échéance indicative'
    return f'{proof} · contrôle du {fr(last)} · {action} le {fr(due)}'


def coverage(e, client, day):
    key = e.get('contrat_id')
    if not key:
        return 'Aucun contrat relié dans le parc. Confirmer la couverture.'
    c = contracts.get(key)
    if not c or c['client_ref'] != client:
        return f'{key} · rattachement client à vérifier'
    label = key + ' · ' + c['formule']
    if (c['statut'] != 'actif' or not parse(c['date_debut']) <= day <= (parse(c['date_fin']) or date.max)):
        return label + ' · couverture à vérifier (' + c['statut'] + ')'
    return label + ' · délai de dépannage ' + SLA[c['formule']]


jobs = list(rows('interventions/interventions_planifiees'))
units = {e['equipement_id']: e for e in rows('parc/parc_equipements')}
contracts = {c['contrat_id']: c for c in rows('contrats/contrats_maintenance')}
catalog = {p['ref']: p['libelle'] for p in rows('stock/catalogue_pieces')}
stores = {p['ref']: [int(p['stock_gennevilliers']), int(p['stock_venissieux'])]
          for p in rows('stock/stock_magasins')}
kits = defaultdict(list)
vans = defaultdict(dict)
for r in rows('stock/stock_vehicules'):
    tech, ref = r['technicien'], r['ref']
    qty = int(r['quantite'])
    vans[ref][tech] = qty
    gap = int(r['quantite_cible_kit']) - qty
    kits[tech]  # Distinguer un kit complet d'un inventaire absent.
    if gap > 0:
        kits[tech].append(dict(ref=ref, name=catalog.get(ref, ref), qty=qty,
                               gap=gap, stores=stores.get(ref)))

clients = {j['client_ref'] for j in jobs}
used = defaultdict(set)
for row in rows('interventions/pieces_utilisees'):
    used[row['intervention_id']].add(row['ref_piece'])
history = defaultdict(list)
for lyon in (False, True):
    for r in rows('interventions/interventions_' + ('lyon' if lyon else 'idf')):
        client = r['Code client' if lyon else 'client_ref']
        if client not in clients or r['Etat' if lyon else 'statut'].lower() != 'terminee':
            continue
        when = r['Date interv' if lyon else 'debut_intervention']
        if not when:
            continue
        history[client].append(dict(
            id=r['N° bon' if lyon else 'intervention_id'], date=parse(when),
            time=when if not lyon else '', unit=r.get('equipement_id', ''),
            parent=r.get('intervention_origine'), kind=r['Type' if lyon else 'type'], code=r.get('code_panne', ''),
            result=r['Résultat' if lyon else 'resultat'].replace('_', ' '),
            report=r['Observations' if lyon else 'compte_rendu']))


def evidence(v):
    result = {'resolu': 'résolu', 'non resolu': 'non résolu', 'piece a commander': 'pièce à commander',
              'devis a faire': 'devis à faire'}.get(v['result'], v['result'])
    return f"{fr(v['date'])} · {v['id']} · {result}"


def prepare(j):
    client, unit, tech = j['client_ref'], j['equipement_id'], j['technicien']
    day, ref = parse(j['date_prevue']), j['piece_attendue']
    e = units.get(unit, {})
    if e.get('client_ref') != client:
        e = {}
    visits = sorted((v for v in history[client] if v['date'] < day),
                    key=lambda v: (v['date'], v['time']), reverse=True)
    origin = next((v for v in visits if v['id'] == j['intervention_origine']), None)
    exact = [v for v in visits if unit and v['unit'] == unit]
    scope = exact if j['agence'] == 'Gennevilliers' else visits
    later = None
    if origin:
        later = next((v for v in visits
                      if (v['date'], v['time']) > (origin['date'], origin['time'])
                      and (v in scope or v['parent'] == origin['id'])), None)
    faults = [v for v in scope if v['kind'] in ('depannage', 'DEP')]
    code = origin and origin['code']
    repeats = [v for v in faults if code and v['code'] == code]
    maintenance = next((v for v in visits if v['kind'] in ('preventive', 'PREV')), None)
    link = origin or (scope[0] if scope else None)
    if not link:
        confidence = 'Aucun bon terminé rapproché sur le périmètre'
    elif link in exact:
        confidence = 'Confiance élevée · même client et même équipement'
    else:
        confidence = 'Confiance limitée · équipement du bon à confirmer'
    return dict(
        tech=tech, kit=kits.get(tech), unit=unit, client=client,
        part=dict(ref=ref, name=catalog.get(ref, ref), vans=vans.get(ref, {}),
                  stores=stores.get(ref)) if ref else None,
        note=j['notes_dispatch'], confidence=confidence,
        scope='équipement' if j['agence'] == 'Gennevilliers' else 'client uniquement',
        proof=evidence(link) + ' · ' + link['report'] if link else None,
        missing=j['intervention_origine'] if not origin else '',
        later=evidence(later) + ' · ' + later['report'] if later else None,
        linked=bool(later and later['parent'] == origin['id']),
        installed=bool(later and ref in used[later['id']]),
        faults=[evidence(v) for v in faults],
        repeat=dict(code=code, visits=[evidence(v) for v in repeats]) if len(repeats) > 1 else None,
        maintenance=evidence(maintenance) if maintenance else None,
        planned=[f"{fr(parse(k['date_prevue']))} · {k['planif_id']}" for k in jobs
                 if k != j and k['client_ref'] == client and k['type'] == 'preventive'],
        contract=coverage(e, client, day), fluid=fluid(e, day))


output = {j['planif_id']: prepare(j) for j in jobs}
if not output or len(output) != len(jobs) or '' in output:
    raise ValueError('Planning vide ou identifiant de mission absent ou dupliqué')
(ROOT / '.terrain-readiness.json').write_text(json.dumps(output, ensure_ascii=False), encoding='utf-8')
print(len(output), 'missions', {k: sum(bool(v[k]) for v in output.values())
                              for k in ('part', 'later', 'repeat', 'maintenance', 'planned', 'fluid', 'kit', 'missing')})
