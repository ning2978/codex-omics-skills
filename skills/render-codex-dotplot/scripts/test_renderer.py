#!/usr/bin/env python3
import copy
import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
import pandas as pd
import anndata as ad
from scipy import sparse
from render_dotplot import prepare, render

ROOT = Path(__file__).resolve().parents[1]

class RendererTests(unittest.TestCase):
    def synthetic(self,d):
        c=self.fixture(d)
        c.pop('h5ad')
        c.update(summary=str(Path(d)/'synthetic.csv'),group_field='group')
        pd.DataFrame(dict(group=['A candidate']*2+['B review']*2,
                          marker=['A','zero']*2,n_cells=[3,3,1,1],
                          mean_log1p=[1,0,2,0],nonzero_count=[2,0,1,0],
                          nonzero_fraction=[2/3,0,1,0])).to_csv(c['summary'],index=False)
        return c

    def test_synthetic(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        d=tmp.name
        c=self.synthetic(d)
        t,_,_=prepare(c)
        np.testing.assert_allclose(t.marker_zscore,[-1,0,1,0])
        np.testing.assert_allclose(t.nonzero_fraction,[2/3,0,1,0])
        with tempfile.TemporaryDirectory() as d:
            checks=render(t,c,Path(d)/'plot.png')
            self.assertTrue(checks['point_and_legend_area_checked'])
            self.assertTrue(checks['png_decodes'])

    def fixture(self,d,sparse_matrix=False):
        x=np.array([[0.,0.],[1.,0.],[3.,0.],[7.,0.]])
        a=ad.AnnData(X=sparse.csr_matrix(x) if sparse_matrix else x,
                     obs=pd.DataFrame(index=['001','002','003','004']),var=pd.DataFrame(index=['A','zero']))
        a.layers['raw_intensity'] = a.X.copy()
        a.write_h5ad(Path(d)/'raw.h5ad')
        pd.DataFrame({'key':['004','002','001','003'],'label':['B review','A candidate','A candidate','A candidate'],
                      'grade':['review','candidate','candidate','candidate']}).to_csv(Path(d)/'side.csv',index=False)
        return dict(h5ad=str(Path(d)/'raw.h5ad'),matrix='layers/raw_intensity' if sparse_matrix else 'X',sidecar=str(Path(d)/'side.csv'),sidecar_key='key',
                    group_field='label',groups=['A candidate','B review'],markers=['A','zero'],chunk_size=2,
                    intensity_semantics='raw_nonnegative_protein_intensity',source_evidence='synthetic raw intensities')

    def test_cell_join_dense_sparse_and_merge(self):
        for sp in [False,True]:
            with tempfile.TemporaryDirectory() as d:
                c=self.fixture(d,sp)
                t,audit,side=prepare(c)
                np.testing.assert_allclose(t.mean_log1p,[np.log(8)/3,0,np.log(8),0])
                np.testing.assert_allclose(t.nonzero_fraction,[2/3,0,1,0])
                np.testing.assert_allclose(t.marker_zscore,[-1,0,1,0])
                self.assertEqual(side.grade.tolist(),['candidate','candidate','candidate','review'])
                c.update(display_map={'A candidate':'Merged review','B review':'Merged review'},groups=['Merged review'])
                merged,_,_=prepare(c)
                np.testing.assert_allclose(merged.mean_log1p,[np.log(64)/4,0])
                np.testing.assert_allclose(merged.nonzero_fraction,[.75,0])
                np.testing.assert_array_equal(merged.marker_zscore,[0,0])
                # Summary merge must agree with the per-cell merge despite 3:1 group sizes.
                t.to_csv(Path(d)/'summary.csv',index=False)
                sc={k:v for k,v in c.items() if k not in ['h5ad','matrix','sidecar','sidecar_key']}
                sc.update(summary=str(Path(d)/'summary.csv'),group_field='group')
                mt,_,_=prepare(sc)
                np.testing.assert_allclose(mt.mean_log1p,merged.mean_log1p)
                np.testing.assert_allclose(mt.nonzero_fraction,merged.nonzero_fraction)

    def test_invalid_summary(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base=self.synthetic(tmp.name)
        original=pd.read_csv(base['summary'])
        mutations=[lambda t:t.iloc[1:], lambda t:pd.concat([t,t.iloc[:1]]),
                   lambda t:t.assign(nonzero_fraction=1.1),lambda t:t.assign(mean_log1p=np.nan),
                   lambda t:t.assign(n_cells=0), lambda t:t.assign(nonzero_count=-1)]
        with tempfile.TemporaryDirectory() as d:
            for mutation in mutations:
                c=copy.deepcopy(base);c['summary']=str(Path(d)/'bad.csv')
                mutation(original.copy()).to_csv(c['summary'],index=False)
                with self.assertRaises((ValueError,TypeError)):
                    prepare(c)
            c=copy.deepcopy(base);c['markers'].append('missing')
            with self.assertRaises(ValueError):prepare(c)

    def test_invalid_cells(self):
        with tempfile.TemporaryDirectory() as d:
            c=self.fixture(d)
            side=pd.read_csv(c['sidecar'],dtype=str)
            for bad in [pd.concat([side,side.iloc[:1]]),side.iloc[1:]]:
                bad.to_csv(c['sidecar'],index=False)
                with self.assertRaises(ValueError):prepare(c)
            c=self.fixture(d);c['markers'].append('missing')
            with self.assertRaises(ValueError):prepare(c)
            c=self.fixture(d)
            a=ad.read_h5ad(c['h5ad']);a.X[0,0]=np.nan;a.write_h5ad(c['h5ad'])
            with self.assertRaises(ValueError):prepare(c)

if __name__=='__main__':unittest.main(verbosity=2)
