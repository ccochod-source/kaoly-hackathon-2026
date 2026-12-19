import json
import unittest
from collections import Counter
from pathlib import Path
from import_data import DATA_DIR, records, normalize, date, literal


class ImportTest(unittest.TestCase):
    def test_formats(self):
        self.assertEqual(date('02/12/24'), '2024-12-02')
        self.assertEqual(normalize({'Total HT':'1 140,00'},Counter())['amountCents'],114000)
        self.assertEqual(literal("l'atelier"),"'l''atelier'")

    def test_two_runs(self):
        files = {Path(m['path']).stem:m for m in json.loads((DATA_DIR/'SCHEMA.json').read_text())['files']}
        primary = set()
        for attempt in range(2):
            aliases,counts,issues = [],{},Counter()
            sites = set()
            count = 0
            for row in records(files,'test',issues,counts,aliases):
                count += 1
                primary.add(row[:3])
                if row[1]=='customer':
                    sites.add(row[3])
                if row[1]=='job':
                    self.assertTrue(row[7]['start'] < row[7]['end'])
            self.assertEqual(len(primary),count)
            self.assertEqual(sites,{'idf','lyon'})
            self.assertEqual(len(counts),20)
            self.assertGreater(issues['ambiguous initials'],0)
            self.assertEqual(len(aliases),sum(n for p,n in counts.items() if p.startswith('crm/')))
            self.assertEqual(len(set(a[3] for a in aliases)),sum(k[1]=='customer' for k in primary))
