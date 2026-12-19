"""Depuis la racine : python3 scripts/desk.py puis TERRAIN_DEMO=1 npm run dev."""
import csv
import json
from datetime import date
from pathlib import Path


def rows(name):
    with Path("data", name + ".csv").open(encoding="utf-8-sig", newline="") as f:
        yield from csv.DictReader(f, delimiter=";" if "lyon" in name else ",")


def iso(value):
    if "/" not in value:
        return value
    d, m, y = map(int, value.split("/"))
    return date(y + 2000 if y < 100 else y, m, d).isoformat()


def euro(value):
    if not value:
        return "—"
    amount = float("".join(value.split()).replace(",", "."))
    return f"{amount:,.2f} €".replace(",", " ").replace(".", ",")


def add(tab, city, *cells):
    tables.setdefault(tab, []).append([city, *cells])


tables = {}
clients = {}
for lyon, source in enumerate(["crm/clients_idf_sellsy", "crm/clients_lyon_ebp"]):
    city = "Lyon" if lyon else "Paris"
    for r in rows(source):
        if lyon:
            key, name, segment, phone, state = (r[k] for k in ("Code", "Nom", "Catégorie", "Tél", "Actif"))
            address = " ".join(r[k] for k in ("Adresse 1", "CP", "Ville"))
            state = "Actif" if state == "Oui" else "Inactif"
        else:
            key, name, segment, phone, state = (r[k] for k in ("id_client", "raison_sociale", "segment", "telephone", "statut"))
            address = " ".join(r[k] for k in ("adresse", "code_postal", "ville"))
        clients[key] = name
        add("Clients", city, name, key, address, segment, phone, state.capitalize())

for r in rows("contrats/contrats_maintenance"):
    key = r["client_ref"]
    add("Contrats", "Lyon" if key.startswith("411") else "Paris", clients.get(key,key),
        r["contrat_id"], r["formule"], r["date_debut"], r["date_fin"],
        euro(r["prix_annuel_ht"]), r["statut"].capitalize())

labels = dict(a_envoyer="À envoyer", accepte="Accepté", en_attente="En attente",
              refuse="Refusé", sans_reponse="Sans réponse")
for r in sorted(rows("commerce/devis"), key=lambda x:x["date_demande"], reverse=True):
    key = r["client_ref"]
    add("Devis", "Lyon" if r["agence"] == "Vénissieux" else "Paris",
        clients.get(key,key), r["devis_id"], r["objet"], r["date_demande"],
        euro(r["montant_ht"]), labels[r["statut"]])

for lyon, source in enumerate(["finance/factures_idf_sage", "finance/factures_lyon_ebp"]):
    for r in rows(source):
        keys = ("Code client","N° pièce","Date","Echéance","Total TTC","Relances","Réglée le") if lyon else (
            "client_ref","numero","date_facture","date_echeance","montant_ttc","nb_relances","date_reglement")
        key, ref, issued, due, value, count, paid = (r[k] for k in keys)
        due = iso(due)
        state = "Réglée" if paid else "En retard" if due and due < "2026-12-01" else "Non réglée"
        add("Facturation", "Lyon" if lyon else "Paris", clients.get(key,key), ref,
            iso(issued), due, euro(value), count or "0", state)
tables["Facturation"].sort(key=lambda row:row[3], reverse=True)

parts = {r["ref"]:r for r in rows("stock/catalogue_pieces")}
for r in rows("stock/stock_magasins"):
    part = parts[r["ref"]]
    for city, field in [("Paris","stock_gennevilliers"), ("Lyon","stock_venissieux")]:
        n, threshold = int(r[field]), int(r["seuil_reappro"])
        add("Stocks", city, part["libelle"], r["ref"], part["marque"], str(n),
            str(threshold), "Rupture" if not n else "Sous le seuil" if n < threshold else "Disponible")

for tab, table in tables.items():
    path = Path(".terrain-desk-" + tab + ".json")
    path.write_text(json.dumps(table, ensure_ascii=False), encoding="utf-8")
    print(tab, len(table))
