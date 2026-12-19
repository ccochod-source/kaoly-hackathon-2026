"""Generate the Cash tab from the Brévane snapshot. All amounts in cents."""

import csv
import json
from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from statistics import median

root = Path(__file__).resolve().parents[1]
data = root / "data"
schema = json.loads((data / "SCHEMA.json").read_text())
day = date.fromisoformat(schema["_meta"]["export_date"])
files = {Path(f["path"]).stem: f for f in schema["files"]}
actions = []
names, sites = {}, {}
inactive = set()


def rows(key):
    f = files[key]
    with (data / f["path"]).open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream, delimiter=f["delimiter"])


def dt(s):
    s = s.split()[0]
    if "/" not in s:
        return date.fromisoformat(s)
    d, m, y = map(int, s.split("/"))
    return date(y + 2000 if y < 100 else y, m, d)


def fr(d):
    return d.strftime("%d/%m/%Y")


def cents(s):
    return int(Decimal("".join(s.split()).replace(",", ".")) * 100)


def add(group, ref, c, title, reason, proof, when, amount=None, unit="", rank=0):
    actions.append(
        dict(
            id=group + "-" + ref,
            city="Lyon" if c.startswith("411") else "Paris",
            client=names.get(c, c),
            ref=c,
            group=group,
            title=title,
            reason=reason,
            proof=proof,
            amount=amount,
            unit=unit,
            asOf=day.isoformat(),
            order=(rank, when.isoformat(), -(amount or 0)),
        )
    )


for lyon in (False, True):
    for r in rows("clients_lyon_ebp" if lyon else "clients_idf_sellsy"):
        c = r["Code" if lyon else "id_client"]
        names[c] = r["Nom" if lyon else "raison_sociale"]
        sites[c] = "".join(r["Siret" if lyon else "siret"].split()) or c
        if r["Actif" if lyon else "statut"] in ("Non", "inactif"):
            inactive.add(c)

    source = "factures_lyon_ebp" if lyon else "factures_idf_sage"
    for r in rows(source):
        num, issued, c, total, due, paid, n = [
            r[k]
            for k in (
                [
                    "N° pièce",
                    "Date",
                    "Code client",
                    "Total TTC",
                    "Echéance",
                    "Réglée le",
                    "Relances",
                ]
                if lyon
                else [
                    "numero",
                    "date_facture",
                    "client_ref",
                    "montant_ttc",
                    "date_echeance",
                    "date_reglement",
                    "nb_relances",
                ]
            )
        ]
        if paid or dt(issued) > day or cents(total) <= 0:
            continue
        if not c:
            c = num
            names[c] = r.get("client_libelle") or "Client à identifier"
        due = dt(due)
        late = (day - due).days
        add(
            "Factures",
            num,
            c,
            (
                "Rapprocher le client avant relance"
                if c == num
                else (
                    "Vérifier le solde avant relance"
                    if late > 0
                    else "Suivre l’échéance"
                )
            ),
            f"Échéance le {fr(due)} · "
            + (
                f"{late} j de retard"
                if late > 0
                else "aujourd’hui" if not late else f"dans {-late} j"
            ),
            [
                f"{source}.csv · {num} du {fr(dt(issued))}",
                f"Règlement non renseigné · relances : {n or 'non renseignées'}",
            ],
            due,
            cents(total),
            "TTC",
            1 if late > 0 else 6,
        )

covered = set()
expired = {}
for r in rows("contrats_maintenance"):
    c = r["client_ref"]
    site = sites.get(c, c)
    if r["statut"] == "actif":
        covered.add(site)
    elif r["statut"] == "échu non renouvelé" and dt(r["date_fin"]) < day:
        if site not in expired or expired[site]["date_fin"] < r["date_fin"]:
            expired[site] = r

quotes = list(rows("devis"))
history = defaultdict(list)
offers = set()
for r in quotes:
    if (
        r["statut"] in ("accepte", "refuse")
        and r["date_reponse"]
        and dt(r["date_reponse"]) <= day
    ):
        history[r["agence"], r["objet"]].append(r)
for r in quotes:
    state = r["statut"]
    sent = dt(r["date_envoi"] or r["date_demande"])
    age = (day - sent).days
    if (
        age < 0
        or state not in ("a_envoyer", "en_attente", "sans_reponse")
        or (state == "sans_reponse" and age > 90)
    ):
        continue
    c = r["client_ref"]
    if r["objet"] == "Contrat de maintenance":
        offers.add(sites.get(c, c))
    pending = state == "a_envoyer"
    sample = [
        x
        for x in history[r["agence"], r["objet"]]
        if x["date_reponse"] < r["date_demande"]
    ]
    won = [cents(x["montant_ht"]) for x in sample if x["statut"] == "accepte"]
    comparison = "Historique insuffisant pour comparer."
    if len(sample) >= 5:
        comparison = f"Même agence et objet avant la demande : {len(won)}/{len(sample)} acceptés parmi les réponses."
        if won:
            comparison += f" Médiane acceptée : {median(won)/100:.0f} € HT."
    add(
        "Devis",
        r["devis_id"],
        c,
        (
            "Envoyer"
            if pending
            else "Vérifier la validité" if state == "sans_reponse" else "Relancer"
        )
        + " · "
        + r["objet"],
        ("Demande" if pending else "Envoi") + " du " + fr(sent) + f" · {age} j",
        [f"devis.csv · {r['devis_id']} · {state.replace('_',' ')}", comparison],
        sent,
        cents(r["montant_ht"]),
        "HT",
        2 if pending else 4 if state == "en_attente" else 7,
    )

jobs = {}
faults = defaultdict(list)
for lyon in (False, True):
    src = "interventions_lyon" if lyon else "interventions_idf"
    for r in rows(src):
        if r["Etat" if lyon else "statut"].lower() != "terminee":
            continue
        j, c, t, kind = [
            r[k]
            for k in (
                ["N° bon", "Code client", "Date interv", "Type"]
                if lyon
                else ["intervention_id", "client_ref", "debut_intervention", "type"]
            )
        ]
        if not t or dt(t) > day:
            continue
        t = dt(t)
        jobs[j] = (c, t, r.get("equipement_id"), src)
        site = sites.get(c, c)
        if (
            kind in ("DEP", "depannage")
            and (day - t).days < 365
            and not r.get("contrat_id")
        ):
            faults[site].append((t, j, c, src))

for site in (set(expired) | set(faults)) - covered - offers:
    calls = sorted(faults[site], reverse=True)
    old = expired.get(site)
    if not old and len(calls) < 2:
        continue
    c = old["client_ref"] if old else calls[0][2]
    if c in inactive:
        continue
    proof = ["contrats_maintenance.csv · aucun actif trouvé par client ou SIRET"] + [
        f"{s}.csv · {j} du {fr(t)} ({client})" for t, j, client, s in calls
    ]
    if old:
        end = dt(old["date_fin"])
        proof.insert(
            0,
            f"contrats_maintenance.csv · {old['contrat_id']} · {old['formule']} · dernier tarif annuel",
        )
        add(
            "Contrats",
            old["contrat_id"],
            c,
            "Proposer un renouvellement",
            f"Échu le {fr(end)} · {len(calls)} dépannage(s) sur 365 j",
            proof,
            day + (day - end),
            cents(old["prix_annuel_ht"]),
            "HT/an",
            5,
        )
    else:
        add(
            "Pannes",
            c,
            c,
            "Proposer une maintenance",
            f"{len(calls)} dépannages sur 365 j · aucun contrat actif trouvé",
            proof,
            day - timedelta(days=len(calls)),
            rank=8,
        )

equipment = {r["equipement_id"]: r for r in rows("parc_equipements")}
claimed = set()
for r in rows("garanties_constructeur"):
    j = r["intervention_id"]
    claimed.add(j)
    if r["statut"] != "en attente" or dt(r["date_demande"]) > day:
        continue
    c = equipment[r["equipement_id"]]["client_ref"]
    add(
        "Garanties",
        r["demande_id"],
        c,
        "Suivre l’avoir · " + r["fabricant"],
        "En attente depuis le " + fr(dt(r["date_demande"])),
        [
            f"garanties_constructeur.csv · {r['demande_id']} · {r['ref_piece']}",
            f"parc_equipements.csv · {r['equipement_id']} · bon déclaré {j}",
        ],
        dt(r["date_demande"]),
        cents(r["montant_reclame_ht"]),
        "HT réclamés",
        3,
    )


catalog = {r["ref"]: r for r in rows("catalogue_pieces")}
parts = defaultdict(Counter)
for r in rows("pieces_utilisees"):
    j = r["intervention_id"]
    if j in jobs and j not in claimed:
        parts[j][r["ref_piece"]] += Decimal(r["quantite"])
for j, items in parts.items():
    c, t, eq, src = jobs[j]
    limit = t + timedelta(days=60)
    if limit < day or eq not in equipment:
        continue
    e = equipment[eq]
    if e["client_ref"] != c or not e["date_mise_en_service"]:
        continue
    start = dt(e["date_mise_en_service"])
    brand = e["marque"]
    years = 2 if brand in ("Polarys", "Glacéo", "Vulcane") else 1
    if not start <= t or (t.year - years, t.month, t.day) >= (
        start.year,
        start.month,
        start.day,
    ):
        continue
    eligible = {
        k: q
        for k, q in items.items()
        if catalog[k]["marque"] == brand
        and catalog[k]["famille"]
        in "SURCH POMPE ELECV MOTEX RESIS COMP BRAS DETEN VCOND GENVA VEVAP REGUL".split()
    }
    if not eligible:
        continue
    add(
        "Garanties",
        j,
        c,
        "Vérifier la garantie · " + brand,
        f"Dépôt avant expiration le {fr(limit)} · remplacement à confirmer",
        [
            f"{src}.csv · {j} du {fr(t)}",
            f"parc_equipements.csv · {eq} en service le {fr(start)}",
            f"pieces_utilisees.csv × catalogue_pieces.csv · "
            + ", ".join(f"{q} × {k}" for k, q in eligible.items()),
            f"garanties_fabricants.md · {years*12} mois, 60 j pour déposer, achat + 65 € par intervention. Aucune demande trouvée dans garanties_constructeur.csv.",
        ],
        limit,
        6500
        + int(sum(q * cents(catalog[k]["prix_achat_ht"]) for k, q in eligible.items())),
        "HT estimés",
        0,
    )

actions.sort(key=lambda a: (a["order"], a["id"]))
for a in actions:
    del a["order"]
assert len({a["id"] for a in actions}) == len(actions)
(root / ".terrain-cash.json").write_text(
    json.dumps(actions, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
)
print(Counter((a["city"], a["group"], a["unit"]) for a in actions))
