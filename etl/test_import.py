import json
import unittest
from collections import Counter
from pathlib import Path
from import_data import DATA_DIR, records, normalize, date, literal, contract_term, DAYS


class ImportTest(unittest.TestCase):
    def test_formats(self):
        self.assertEqual(date('02/12/24'), '2024-12-02')
        self.assertEqual(normalize({'Total HT':'1 140,00'},Counter())['amountCents'],114000)
        self.assertEqual(literal("l'atelier"),"'l''atelier'")

    def test_contract_boundary(self):
        row = dict(statut='actif',date_debut='2023-02-01',dernier_renouvellement='2026-02-01',date_fin=None)
        contract_term(row)
        self.assertIsNone(row['sourceEndDate'])
        self.assertEqual(row['date_fin'],'2027-01-31')
        expired = dict(statut='échu non renouvelé',date_fin='2025-02-01')
        contract_term(expired)
        self.assertEqual(expired['date_fin'],expired['sourceEndDate'])

    def test_two_runs(self):
        files = {Path(m['path']).stem:m for m in json.loads((DATA_DIR/'SCHEMA.json').read_text())['files']}
        primary = set()
        for attempt in range(2):
            aliases,counts,issues = [],{},Counter()
            sites = set()
            shifts, jobs = Counter(), Counter()
            count = 0
            for row in records(files,'test',issues,counts,aliases):
                count += 1
                primary.add(row[:3])
                if row[1]=='customer':
                    sites.add(row[3])
                if row[1]=='shift' and row[7]['date'] in DAYS:
                    shifts[row[3]] += 1
                    self.assertTrue(row[7]['technicianId'])
                if row[1]=='job':
                    jobs[row[3]] += 1
                    self.assertEqual(row[7]['durationMinutes'],120)
                    self.assertTrue(row[7]['customerId'])
                    self.assertTrue(row[7]['start'].endswith('+01:00'))
                    self.assertTrue(row[7]['start'] < row[7]['end'])
            self.assertEqual(shifts,{'idf':186,'lyon':76})
            self.assertEqual(jobs,{'idf':143,'lyon':47})
            self.assertEqual(len(primary),count)
            self.assertEqual(sites,{'idf','lyon'})
            self.assertEqual(len(counts),20)
            self.assertGreater(issues['ambiguous initials'],0)
            self.assertEqual(len(aliases),sum(n for p,n in counts.items() if p.startswith('crm/')))
            self.assertEqual(len(set(a[3] for a in aliases)),sum(k[1]=='customer' for k in primary))
