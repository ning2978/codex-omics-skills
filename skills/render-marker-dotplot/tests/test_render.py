import csv
import json
import runpy
import unittest
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
mod = runpy.run_path(str(ROOT/'scripts/render.py'))
load_table = mod['load']
asset = ROOT/'assets/example.tsv'


class TestRenderer(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)/'table.csv'
        with asset.open() as f:
            self.rows = list(csv.DictReader(f,delimiter='\t'))
        self.cfg = json.loads((ROOT/'assets/example.json').read_text())

    def read(self):
        with self.path.open('w') as f:
            writer = csv.DictWriter(f,fieldnames=self.rows[0])
            writer.writeheader()
            writer.writerows(self.rows)
        return load_table(self.path,self.cfg)

    def test_csv_and_tsv(self):
        self.assertEqual(self.read(),load_table(asset,self.cfg))

    def test_order(self):
        self.rows.reverse()
        c,data = self.read()
        self.assertEqual(c['group_order'],self.cfg['group_order'])
        self.assertEqual(c['palette'],self.cfg['palette'])

    def test_duplicate(self):
        self.rows.append(self.rows[0])
        with self.assertRaises(ValueError):
            self.read()

    def test_missing(self):
        self.rows[0]['group'] = ''
        with self.assertRaises(ValueError):
            self.read()

    def test_nonfinite(self):
        k = next(k for k in ('x','value','fdr') if k in self.rows[0])
        self.rows[0][k] = 'nan'
        with self.assertRaises(ValueError):
            self.read()

    def test_invalid_order(self):
        self.cfg['group_order'] = self.cfg['group_order'][:1]*2
        with self.assertRaises(ValueError):
            self.read()

    def test_color_collision(self):
        x,y = self.cfg['palette']
        self.cfg['palette'][y] = self.cfg['palette'][x].upper()
        with self.assertRaises(ValueError):
            self.read()

    def test_long_text(self):
        t = '长标签 ' + 'myeloid cells '*9
        self.assertEqual(mod['wrap'](t,18).split(),t.split())

    def test_mapping(self):
        self.cfg['columns'] = {'group':'label'}
        for row in self.rows:
            row['label']=row.pop('group')
        self.assertEqual(self.read()[1],load_table(asset,{})[1])

    def test_incomplete(self):
        self.rows.pop()
        with self.assertRaises(ValueError):
            self.read()

    def test_real_zero(self):
        c,rows = self.read()
        self.assertEqual(rows[2]['value'],0.)
        self.assertEqual(rows[-2]['value'],1.5)
        if mod['DOT']:
            self.assertEqual(rows[0]['percent'],0.)

    def test_scale(self):
        self.cfg['limits']=[-1,1]
        with self.assertRaises(ValueError):
            self.read()

    def test_marker_conflict(self):
        self.rows[0]['program']='Mismatch'
        with self.assertRaises(ValueError):
            self.read()

    def test_range(self):
        if mod['DOT']:
            self.rows[0]['percent']='101'
        else:
            self.cfg['gene_order']=['G1','G3','G2','G4']
        with self.assertRaises(ValueError):
            self.read()

if __name__=='__main__':
    unittest.main(verbosity=2)
