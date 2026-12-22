import csv
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

import numpy as np
from PIL import Image
HERE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('bars',HERE/'scripts/render.py')
bars=importlib.util.module_from_spec(spec)
spec.loader.exec_module(bars)

class ConnectedBars(unittest.TestCase):
    def setUp(self):
        main=tempfile.TemporaryDirectory()
        self.addCleanup(main.cleanup)
        self.base=Path(main.name)
        self.dest=self.base/'result'
        self.table=self.base/'measurements.csv'
        self.table.write_text('sample,group,value\nB,red,0\nA,blue,2\nB,blue,8\nA,red,6\n')
        self.opts=dict(unit='count',dpi=96,sample_order=['A','B'],group_order=['red','blue'],
                       palette=dict(blue='#123456',red='#a12345'))
    def read(self,**options):
        return bars.read_table(self.table,bars.config({**self.opts,**options}))
    def test_order_and_denominators(self):
        raw,totals,shares,lo,hi=self.read()
        np.testing.assert_array_equal(raw,[[6,2],[0,8]])
        np.testing.assert_array_equal(totals,[8,8])
        np.testing.assert_allclose(shares,[[.75,.25],[0,1]])
        np.testing.assert_allclose(hi-lo,shares)
        np.testing.assert_allclose(hi[:,0],1)
        np.testing.assert_allclose(hi[:,1],lo[:,0])
    def test_units_equivalent(self):
        for unit,x,y,z in [('percent',75,25,100),('fraction',.75,.25,1)]:
            self.table.write_text(f'sample,group,value\nB,red,0\nA,blue,{y}\nB,blue,{z}\nA,red,{x}\n')
            np.testing.assert_allclose(self.read(unit=unit)[2],[[.75,.25],[0,1]])
    def test_missing_duplicate_blank_extra(self):
        for suffix in ['','B,blue,8\nB,blue,8','B,blue,','B,blue,8\nC,red,7','B,blue,8,9','B,,9']:
            self.table.write_text('sample,group,value\nA,red,6\nA,blue,2\nB,red,0\n'+suffix)
            with self.subTest(suffix=suffix),self.assertRaises(ValueError):
                self.read()
    def test_invalid_numbers_and_total(self):
        for x in ['-1','NaN','4.3','0','INF','bad','1e800']:
            self.table.write_text('sample,group,value\nA,red,1\nA,blue,2\nB,red,0\nB,blue,'+x)
            with self.subTest(x=x),self.assertRaises(ValueError):
                self.read()
    def test_invalid_share(self):
        for unit in ['fraction','percent']:
            with self.assertRaises(ValueError):
                self.read(unit=unit)
            with self.assertRaises(ValueError):
                self.read(unit=unit,mode='count')
            with self.assertRaises(ValueError):
                self.read(unit=unit,show_counts=True)
    def test_bad_mapping_and_style(self):
        for opt in [dict(group_order=['red']*2),dict(sample_order=['A','Z']),dict(palette={'blue':'#aabbcc'}),
                    dict(palette={'red':'#AABBCC','blue':'#aabbcc'}),dict(bar_width=1),dict(ribbon_alpha=2),
                    dict(unit='ratio'),dict(wrap=0),dict(columns={'value':'n'}),dict(sample_labels={'Q':'bad'}),
                    dict(group_labels={'red':'blue'}),dict(formats=['jpeg']),dict(legend_typo='abc')]:
            with self.subTest(opt=opt),self.assertRaises(ValueError):
                self.read(**opt)
        with self.assertRaises(ValueError):
            bars.config({})
    def test_json_duplicates(self):
        f=self.base/'bad.json'
        f.write_text('{"sample":"one","sample":"two"}')
        with self.assertRaises(ValueError):
            bars.read_json(f)
    def test_geometry_and_shared_palette(self):
        palette=self.base/'palette.json'
        palette.write_text(json.dumps({**self.opts.pop('palette'),'unused':'#fafafa'}))
        r=bars.render(self.table,dict(**self.opts,bar_width=.5,ribbon_alpha=.35,show_counts=True),self.dest,palette)
        self.assertEqual(r['ticks'],['A\n(n=8)','B\n(n=8)'])
        self.assertEqual(r['legend'],['red','blue'])
        self.assertEqual(r['drawn_ribbons'],2)
        self.assertEqual(r['geometry'][2]['connection_from_previous'],[[.25,.25],[.75,1],[.75,1],[.25,1]])
        self.assertEqual(r['geometry'][1]['color'],'#123456')
        self.assertEqual(r['zeros'],1)
        self.assertEqual(set(r['config']['palette']),{'red','blue'})
        self.assertFalse(self.dest.with_suffix('.pdf').exists())
        self.assertEqual(json.loads(self.dest.with_suffix('.json').read_text())['outputs'],r['outputs'])
        with Image.open(self.dest.with_suffix('.png')) as png:
            png.load()
        with self.assertRaises(ValueError):
            bars.render(self.table,self.opts,self.dest)
    def test_count_and_custom_columns(self):
        r=bars.render(HERE/'assets/example.tsv',{**bars.read_json(HERE/'assets/example.json'),'dpi':96},self.dest)
        self.assertEqual(r['rows'],16)
        self.assertEqual(r['geometry'][0]['y1'],250)
        self.assertEqual(r['geometry'][0]['y0'],210)
        self.assertEqual(r['geometry'][7]['y1'],0)
        self.assertEqual(len(r['outputs']),2)
    def test_long_labels_and_count_axis(self):
        for n in [1,3,7,12]:
            with self.subTest(n=n):
                with self.table.open('w') as fd:
                    w=csv.writer(fd)
                    w.writerow(['sample','group','value'])
                    for s in ('s1','s2','s3'):
                        for j in range(n):
                            w.writerow([s,f'Type {j}',1])
                opt=dict(unit='count',mode='count',dpi=92,group_labels={'Type 0':'Very long subtype name with a multi-word description'},
                         sample_labels={'s2':'治疗后长期随访分组的多行中文标签测试'},wrap=14)
                r=bars.render(self.table,opt,self.base/f'r{n}')
                self.assertIn('\n',r['ticks'][1])
                self.assertIn('\n',r['legend'][0])
                self.assertEqual(r['drawn_ribbons'],n*2)
                self.assertEqual(len(set(r['config']['palette'].values())),n)
    def test_double_zero_and_one_sample(self):
        self.table.write_text('sample,group,value\nA,red,0\nA,blue,2\nB,red,0\nB,blue,8')
        r=bars.render(self.table,self.opts,self.dest)
        self.assertEqual(r['drawn_ribbons'],1)
        self.table.write_text('sample,group,value\nA,only,1')
        r=bars.render(self.table,{'unit':'count','dpi':96},self.base/'solo')
        self.assertEqual(r['drawn_ribbons'],0)
    def test_clipping_stops_export(self):
        with self.assertRaises(ValueError):
            bars.render(self.table,dict(**self.opts,width=5,title='Wide title '*50),self.dest)
        self.assertFalse(self.dest.with_suffix('.png').exists())

if __name__=='__main__':
    unittest.main(verbosity=2)
