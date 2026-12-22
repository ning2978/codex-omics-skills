"""Behavioral contract tests with small synthetic counts; no R execution."""
import unittest,tempfile,json,subprocess,sys
from pathlib import Path
import numpy as np,pandas as pd,anndata
from scipy import sparse,io
from prepare import prepare
from workflow import DEFAULTS

class Behavior(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.root=Path(self.tmp.name)
        self.a=anndata.AnnData(sparse.csr_matrix(np.arange(120).reshape(20,6)%7+1),obs=pd.DataFrame({'sample':['a']*10+['b']*10},index=[f'c{i:02}' for i in range(20)]),var=pd.DataFrame(index=[f'G{i}' for i in range(6)]))
        self.a.layers['counts']=self.a.X.copy(); self.a.write_h5ad(self.root/'x.h5ad')
        self.c=DEFAULTS|dict(h5ad=str(self.root/'x.h5ad'),counts_layer='counts',target='G0',sample_key='sample',selection={},symbol_key='var_names',feature_id_key='var_names',species='human',network_cells=5,max_cells=10,max_genes=5)
    def tearDown(self): self.tmp.cleanup()
    def test_shuffled_sidecar(self):
        prepare(self.c,self.root/'plain')
        s=self.a.obs.copy(); s['chosen']='yes'; s.iloc[::-1].to_csv(self.root/'side.csv',index_label='key')
        prepare(self.c|dict(sidecar=str(self.root/'side.csv'),sidecar_key='key',selection={'chosen':['yes']}),self.root/'joined')
        a,b=self.root/'plain',self.root/'joined'
        self.assertEqual(pd.read_csv(a/'cells.csv').obs_name.tolist(),pd.read_csv(b/'cells.csv').obs_name.tolist())
        self.assertEqual((io.mmread(a/'counts.mtx')!=io.mmread(b/'counts.mtx')).nnz,0)
    def test_duplicate_keys(self):
        pd.DataFrame({'key':['c00','c00']}).to_csv(self.root/'side.csv',index=False)
        with self.assertRaises(ValueError): prepare(self.c|dict(sidecar=str(self.root/'side.csv'),sidecar_key='key'),self.root/'bad')
    def test_noninteger(self):
        self.a.layers['counts']=self.a.X.astype(float)*.5; self.a.write_h5ad(self.root/'x.h5ad')
        with self.assertRaisesRegex(ValueError,'integers'): prepare(self.c,self.root/'bad')
    def test_missing_target(self):
        with self.assertRaisesRegex(ValueError,'target absent'): prepare(self.c|dict(target='absent'),self.root/'bad')
    def test_insufficient_cells(self):
        with self.assertRaisesRegex(ValueError,'insufficient cells'): prepare(self.c|dict(network_cells=21),self.root/'bad')
    def test_duplicate_symbols(self):
        self.a.var['symbol']=['G0']*6; self.a.write_h5ad(self.root/'x.h5ad')
        with self.assertRaisesRegex(ValueError,'ambiguous'): prepare(self.c|dict(symbol_key='symbol'),self.root/'bad')
    def test_existing_output(self):
        out=self.root/'existing'; out.mkdir(); (out/'sentinel').write_text('preserve')
        result=subprocess.run([sys.executable,str(Path(__file__).with_name('workflow.py')),'smoke','--config','unused','--output',str(out)],capture_output=True)
        self.assertNotEqual(result.returncode,0); self.assertEqual(list(out.iterdir()),[out/'sentinel']); self.assertEqual((out/'sentinel').read_text(),'preserve')
    def test_failure_record(self):
        (self.root/'config.json').write_text(json.dumps(self.c|dict(cpus=0)))
        result=subprocess.run([sys.executable,str(Path(__file__).with_name('workflow.py')),'single-ko','--config',str(self.root/'config.json'),'--output',str(self.root/'failed')],capture_output=True)
        self.assertNotEqual(result.returncode,0); record=json.loads((self.root/'failed/status.json').read_text()); self.assertEqual(record['technical_status'],'FAIL'); self.assertEqual(record['stage'],'configuration')

if __name__=='__main__': unittest.main(verbosity=2)
