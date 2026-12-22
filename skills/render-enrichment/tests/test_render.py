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

    def test_zero(self):
        self.rows[0]['count']='0'
        self.rows[0]['fdr']='0'
        with self.assertRaises(ValueError):
            self.read()
        self.cfg['zero_floor']=1e-18
        r=next(iter(self.read()[1].values()))[0]
        self.assertEqual((r['count'],r['fdr'],r['score']),(0,0.,18.))

    def test_threshold(self):
        self.cfg['threshold']=.01
        self.assertTrue(all(len(a)==1 and a[0]['fdr']==.005 for a in self.read()[1].values()))

    def test_ties(self):
        self.rows[0]['fdr']=self.rows[1]['fdr']
        self.rows[0]['term']='Z'
        self.rows[1]['term']='A'
        self.rows[0]['pvalue']='1e-7'
        self.assertEqual(next(iter(self.read()[1].values()))[0]['term'],'Z')
        self.rows[1]['pvalue']='1e-7'
        self.assertEqual(next(iter(self.read()[1].values()))[0]['term'],'A')

    def test_family(self):
        self.rows[0]['correction']='different family'
        with self.assertRaises(ValueError):
            self.read()

    def test_count(self):
        self.rows[0]['count']='0.5'
        with self.assertRaises(ValueError):
            self.read()

if __name__=='__main__':
    unittest.main(verbosity=2)
