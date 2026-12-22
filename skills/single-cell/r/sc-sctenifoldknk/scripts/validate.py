"""Independent bridge and BH validation; R validates captured networks."""
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.io import mmread

def validate(out, mode):
    out=Path(out); inp=out/'input'
    x=mmread(inp/'counts.mtx').tocsr(); g=pd.read_csv(inp/'genes.csv',dtype=str); cells=pd.read_csv(inp/'cells.csv',dtype=str)
    checks={'matrix_shape':x.shape==(len(g),len(cells)), 'unique_keys':g.gene_symbol.is_unique and cells.obs_name.is_unique,
            'integer_counts':bool(np.all(np.isfinite(x.data)&(x.data>=0)&(x.data==np.floor(x.data))))}
    for m in (['official'] if mode=='smoke' else ['real','repeat']):
        r=pd.read_csv(out/f'{m}_knockout_results.csv'); p=r['p.value'].to_numpy(); order=np.argsort(p)
        adj=np.minimum.accumulate((p[order]*len(p)/np.arange(1,len(p)+1))[::-1])[::-1].clip(0,1)
        checks[m+'_results']=len(r)>0 and r.gene.is_unique and set(r.gene)<=set(g.gene_symbol) and bool(np.isfinite(r.select_dtypes('number')).all().all())
        checks[m+'_p_values']=bool(r[['p.value','p.adj']].ge(0).all().all() and r[['p.value','p.adj']].le(1).all().all())
        checks[m+'_BH']=bool(np.allclose(r['p.adj'].to_numpy()[order],adj,rtol=1e-10,atol=1e-14))
        checks[m+'_network_capture']=pd.read_csv(out/f'{m}_validation.csv').status.eq('PASS').all()
        if mode!='smoke': checks[m+'_gene_coverage']=set(r.gene)==set(g.gene_symbol)
    if mode!='smoke': checks['reproducibility']=pd.read_csv(out/'reproducibility.csv').iloc[0,:3].all()
    return {k:bool(v) for k,v in checks.items()}

if __name__=='__main__':
    import argparse,json
    p=argparse.ArgumentParser(); p.add_argument('output'); p.add_argument('--mode',choices=['smoke','single-ko'],required=True); a=p.parse_args()
    checks=validate(a.output,a.mode); print(json.dumps(checks,indent=2)); raise SystemExit(0 if all(checks.values()) else 1)
