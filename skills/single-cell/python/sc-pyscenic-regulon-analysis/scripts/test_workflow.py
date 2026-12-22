"""Isolated orchestration and contract tests; no real inference or project inputs."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import numpy as np
import pandas as pd
import anndata as ad
import pyarrow as pa
import pyarrow.feather as feather
from run import stage, prepare, output_lock, main, execute
from verify import validate


class Contracts(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.out = Path(self.temp.name)

    def test_stage_resume_corruption_failure(self):
        source, product = self.out/'source', self.out/'product'
        source.write_text('input')
        cmd = [sys.executable, '-c', 'from pathlib import Path; Path('+repr(str(product))+').write_text("valid")']
        stage(self.out, 'stage', cmd, [source], [product])
        stamp = product.stat().st_mtime_ns
        stage(self.out, 'stage', cmd, [source], [product])
        self.assertEqual(stamp, product.stat().st_mtime_ns)
        product.write_text('broken')
        stage(self.out, 'stage', cmd, [source], [product])
        self.assertEqual(product.read_text(), 'valid')
        with self.assertRaises(RuntimeError):
            stage(self.out, 'stage', [sys.executable, '-c', 'raise SystemExit(2)'], [source], [product])
        self.assertEqual(json.loads((self.out/'stage.json').read_text())['status'], 'FAIL')

    def test_complete_pipeline_resume_and_invalidation(self):
        resources = [self.out/n for n in ('input.h5ad','ranking.feather','tf.txt','motifs.tbl')]
        for resource in resources:
            resource.write_text('fixture')
        args = argparse.Namespace(input=resources[0], rankings=[resources[1]], tf_list=resources[2], motifs=resources[3], seed=123, workers=1)
        artifacts = ['expression.loom','selected_cells.csv','gene_audit.csv','database_manifest.json','input_audit.json']
        def fake_prepare(*unused):
            for name in artifacts:
                (self.out/name).write_text('prepared')
        def fake_stage(out, name, command, inputs, outputs):
            # Exercise real stage hashing/subprocess/resume with cheap fake products.
            code = 'from pathlib import Path; Path('+repr(str(outputs[0]))+').write_text('+repr(name)+')'
            stage(out, name, [sys.executable,'-c',code], inputs, outputs)
        with patch('run.prepare', side_effect=fake_prepare) as prep, patch('run.stage', side_effect=fake_stage), patch('run.subprocess.run'), patch('pyscenic.cli.utils.load_signatures',return_value=[object()]), patch('verify.validate',return_value={'status':'PASS'}):
            execute(args,self.out)
            stages = [self.out/(n+'.json') for n in ('01_grn','02_ctx','03_aucell')]
            stamps = [f.stat().st_mtime_ns for f in stages]
            execute(args,self.out)
            self.assertEqual(stamps,[f.stat().st_mtime_ns for f in stages])
            self.assertEqual(prep.call_count,1)
            (self.out/'regulons.csv').write_text('corrupt')
            execute(args,self.out)
            self.assertEqual((self.out/'regulons.csv').read_text(),'02_ctx')
            self.assertEqual(stamps[0],stages[0].stat().st_mtime_ns)
            self.assertNotEqual(stamps[1],stages[1].stat().st_mtime_ns)
            # Identical regenerated upstream bytes permit downstream resume.
            self.assertEqual(stamps[2],stages[2].stat().st_mtime_ns)
            (self.out/'gene_audit.csv').write_text('corrupt')
            execute(args,self.out)
            self.assertEqual(prep.call_count,2)
            args.seed=124
            with self.assertRaisesRegex(ValueError,'changed'):
                execute(args,self.out)

    def test_lock(self):
        with output_lock(self.out):
            code = 'from pathlib import Path; from run import output_lock\nwith output_lock(Path('+repr(str(self.out))+')): pass'
            proc = subprocess.run([sys.executable, '-B', '-c', code], cwd=Path(__file__).parent, capture_output=True)
            self.assertNotEqual(proc.returncode, 0)
        with output_lock(self.out):
            pass

    def test_overall_failure(self):
        argv = ['run.py','--input','input.h5ad','--layer','counts','--rankings','db.feather','--tf-list','tf.txt','--motifs','motifs.tbl','--species','species','--genome','assembly','--motif-version','collection','--output',str(self.out),'--mode','full']
        with patch.object(sys, 'argv', argv), patch('run.execute', side_effect=ValueError('fixture failure')):
            with self.assertRaises(ValueError):
                main()
        self.assertEqual(json.loads((self.out/'status.json').read_text())['status'], 'FAIL')

    def test_prepare_and_database_rejection(self):
        h5 = self.out/'input.h5ad'
        a = ad.AnnData(np.ones((6,3), dtype=np.float32))
        a.obs_names = ['c'+str(i) for i in range(6)]
        a.var_names = ['TF1','GENE2','GENE3']
        a.layers['counts'] = a.X.copy()
        a.obs['sample'] = ['a']*3+['b']*3
        a.write_h5ad(h5)
        tf, motifs, db = [self.out/n for n in ('tfs.txt','motifs.tbl','db.feather')]
        tf.write_text('TF1\n'); motifs.write_text('motif\nM1\n')
        feather.write_feather(pa.table({'TF1':[0], 'GENE2':[1], 'GENE3':[2], 'motifs':['M1']}), db)
        args = argparse.Namespace(input=h5, sample_key='sample', mode='smoke', cells=4, seed=123, layer='counts', min_cells=3, species='test', genome='test', motif_version='test')
        prepare(args,self.out,[db],tf,motifs)
        ids = pd.read_csv(self.out/'selected_cells.csv')
        self.assertEqual(len(ids),4)
        self.assertEqual(ids.sample_id.value_counts().to_dict(), {'a':2,'b':2})
        motifs.write_text('motif\nWRONG\n')
        with self.assertRaisesRegex(ValueError,'mismatch'):
            prepare(args,self.out,[db],tf,motifs)
        motifs.write_text('motif\nM1\n')
        a.layers['counts'][0,0] = np.nan
        a.write_h5ad(h5)
        args.mode = 'full'
        with self.assertRaisesRegex(ValueError,'finite'):
            prepare(args,self.out,[db],tf,motifs)

    def test_output_rejections(self):
        pd.DataFrame({'TF':['TF1'],'target':['G'],'importance':[1.]}).to_csv(self.out/'adjacencies.tsv',sep='\t',index=False)
        pd.DataFrame({'obs_name':['c1','c2']}).to_csv(self.out/'selected_cells.csv',index=False)
        reg = SimpleNamespace(name='TF1(+)', gene2weight={'G':1.})
        good = pd.DataFrame({'TF1(+)':[0.1,0.2]}, index=['c1','c2'])
        with patch('pyscenic.cli.utils.load_signatures', return_value=[reg]):
            good.to_csv(self.out/'aucell.csv')
            self.assertEqual(validate(self.out)['cells'],2)
            for bad in (good.set_axis(['c1','c1']),good.iloc[:1],good*float('nan')):
                bad.to_csv(self.out/'aucell.csv')
                with self.assertRaises(ValueError):
                    validate(self.out)
        with patch('pyscenic.cli.utils.load_signatures', return_value=[]):
            with self.assertRaisesRegex(ValueError,'Empty'):
                validate(self.out)

if __name__ == '__main__':
    unittest.main()
