"""Run python3 scripts/business.py from the repository root."""
import csv
import json
from datetime import date
from decimal import Decimal
from pathlib import Path

START = date(2025, 12, 1)
END = date(2026, 11, 30)


def rows(name):
    with Path("data", name + ".csv").open(encoding="utf-8-sig", newline="") as source:
        yield from csv.DictReader(source, delimiter=";" if "lyon" in name else ",")


def day(value):
    token = value.split()[0]
    if "/" in token:
        d, m, y = map(int, token.split("/"))
        return date(y + 2000 if y < 100 else y, m, d)
    return date.fromisoformat(token)


def money(value):
    return Decimal("".join(value.split()).replace(",", "."))


def invoices():
    total = untouched = Decimal(0)
    count = 0
    for name, due, paid, amount, reminders in [
        ("idf_sage", "date_echeance", "date_reglement", "montant_ttc", "nb_relances"),
        ("lyon_ebp", "Echéance", "Réglée le", "Total TTC", "Relances"),
    ]:
        for r in rows("finance/factures_" + name):
            if day(r[due]) >= END or (r[paid] and day(r[paid]) <= END):
                continue
            total += money(r[amount])
            if r[reminders] == "0":
                count += 1
                untouched += money(r[amount])
    return dict(overdue=float(total), unreminded=float(untouched), invoiceCount=count)


def service():
    calls = missed = corrective = returns = 0
    for r in rows("telephonie/appels_aircall"):
        if r["file"].startswith("SAV ") and START <= day(r["date_heure"]) <= END:
            calls += 1
            missed += r["decroche"] == "non"

    for agency, status, kind, visit, repair, revisit in [
        ("idf", "statut", "type", "debut_intervention", "depannage", "revisite"),
        ("lyon", "Etat", "Type", "Date interv", "DEP", "RETOUR"),
    ]:
        for r in rows("interventions/interventions_" + agency):
            if r[status].lower() != "terminee" or r[kind] not in (repair, revisit):
                continue
            if START <= day(r[visit]) <= END:
                corrective += 1
                returns += r[kind] == revisit
    return dict(calls=calls, missed=missed, corrective=corrective, returns=returns)


def quotes():
    fast = slow = early_wins = late_wins = 0
    revenue = Decimal(0)
    for r in rows("commerce/devis"):
        if not r["objet"].startswith("Remplacement") or not r["date_envoi"]:
            continue
        requested, sent = day(r["date_demande"]), day(r["date_envoi"])
        if not date(2025, 11, 1) <= requested <= sent <= date(2026, 10, 31):
            continue
        won = r["statut"] == "accepte" and bool(r["date_reponse"]) and day(r["date_reponse"]) <= END
        if (sent - requested).days <= 3:
            fast += 1
            early_wins += won
        else:
            slow += 1
            if won:
                late_wins += 1
                revenue += money(r["montant_ht"])
    return dict(fast=fast, fastWon=early_wins, slow=slow, slowWon=late_wins,
                basket=float(round(revenue / late_wins, 2)))


def contracts():
    active = set()
    expired = {}
    for r in rows("contrats/contrats_maintenance"):
        ref = r["client_ref"]
        if r["statut"] == "actif":
            active.add(ref)
        elif r["statut"] == "échu non renouvelé" and START <= day(r["date_fin"]) <= END:
            expired[ref] = expired.get(ref, 0) + money(r["prix_annuel_ht"])
    prospects = expired.keys() - active
    return dict(prospects=len(prospects), recurring=float(sum(expired[k] for k in prospects)))


def schedule():
    sites = {"Gennevilliers": "idf", "Vénissieux": "lyon"}
    states = {"planifiee": "planned", "en_attente_piece": "waiting", "en_cours": "active"}
    agencies = {site: dict.fromkeys(states.values(), 0) for site in sites.values()}
    for r in rows("interventions/interventions_planifiees"):
        agencies[sites[r["agence"]]][states[r["statut"]]] += 1
    return dict(agencies=agencies, waiting=sum(a["waiting"] for a in agencies.values()))


if __name__ == "__main__":
    result = {**invoices(), **service(), **quotes(), **contracts(), **schedule()}
    Path("src/business.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
