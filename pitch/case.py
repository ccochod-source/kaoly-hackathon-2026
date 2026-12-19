"""Reproduce the 12-month quote cohort and proposed economics."""
from pathlib import Path
import csv
from datetime import date
from decimal import Decimal
from math import ceil

groups = [[], []]
with (Path(__file__).resolve().parents[1] / 'data/commerce/devis.csv').open(encoding='utf-8-sig') as source:
    for row in csv.DictReader(source):
        start, end = row['date_demande'], row['date_envoi']
        if '2025-11-01' <= start <= end <= '2026-10-31':
            days = (date.fromisoformat(end) - date.fromisoformat(start)).days
            groups[days > 3].append(row)
for label, cohort in zip(('Within 3 days', 'Later'), groups):
    wins = [Decimal(r['montant_ht']) for r in cohort if r['statut'] == 'accepte'
            and r['date_envoi'] <= r['date_reponse'] <= '2026-11-30']
    basket = round(sum(wins) / len(wins))
    print(label, len(wins), '/', len(cohort), 'quoted', sum(Decimal(r['montant_ht']) for r in cohort), 'average win', basket)
budget = 60000
margin = basket * .25
print('Break-even wins', ceil(budget / margin))
for points in (0, 1, 3, 6):
    jobs = round(len(groups[1]) * points / 100)
    gain = jobs * margin - budget
    print(points, 'points', jobs, 'wins', jobs * basket, 'sales', gain, 'net contribution', f'{gain/budget:.0%}', 'ROI')
