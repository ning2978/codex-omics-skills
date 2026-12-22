"""Strict H5AD -> genes x cells bridge. Selection uses JSON equality lists only."""
from pathlib import Path
import json, hashlib
import numpy as np
import pandas as pd
from scipy import sparse, io
import anndata

def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(8388608),b''): h.update(b)
    return h.hexdigest()

def prepare(c, out):
    out=Path(out); out.mkdir(exist_ok=False)
    a=anndata.read_h5ad(c['h5ad'])
    if not a.obs_names.is_unique or not a.var_names.is_unique: raise ValueError('duplicate H5AD keys')
    x=sparse.csr_matrix(a.layers[c['counts_layer']]); x.sum_duplicates()
    if not np.all(np.isfinite(x.data)&(x.data>=0)&(x.data==np.floor(x.data))): raise ValueError('counts must be finite nonnegative integers')
    obs=a.obs.copy(); obs.index=obs.index.astype(str)
    hashes={c['h5ad']:sha(c['h5ad'])}
    if c.get('sidecar'):
        s=pd.read_csv(c['sidecar'],dtype=str,keep_default_na=False).set_index(c['sidecar_key'],verify_integrity=True)
        if '' in s.index or not s.index.isin(obs.index).all(): raise ValueError('invalid sidecar key')
        if c.get('sidecar_scope','exact')=='exact' and set(s.index)!=set(obs.index): raise ValueError('sidecar exact-set mismatch')
        if c.get('sidecar_scope','exact') not in ('exact','subset'): raise ValueError('invalid sidecar_scope')
        # Overlap must agree; no silently replacing existing metadata.
        for k in s.columns.intersection(obs.columns):
            if not np.array_equal(obs.loc[s.index,k].astype(str),s[k]): raise ValueError('conflicting metadata: '+k)
        obs=obs.reindex(s.index)
        for k in s: obs[k]=s[k]
        hashes[c['sidecar']]=sha(c['sidecar'])
    if 'selection' not in c and 'cell_list' not in c: raise ValueError('explicit selection or cell_list required')
    for k,values in c.get('selection',{}).items():
        if not isinstance(values,list) or not values: raise ValueError('selection values must be nonempty lists')
        obs=obs[obs[k].astype(str).isin([str(v) for v in values])]
    if c.get('cell_list'):
        keys=Path(c['cell_list']).read_text().splitlines()
        if len(set(keys))!=len(keys) or not set(keys)<=set(obs.index): raise ValueError('invalid exact cell list')
        obs=obs.loc[keys]; hashes[c['cell_list']]=sha(c['cell_list'])
    if obs[c['sample_key']].isna().any() or (obs[c['sample_key']].astype(str)=='').any(): raise ValueError('missing sample')
    obs[c['sample_key']]=obs[c['sample_key']].astype(str)
    n=min(c['max_cells'],len(obs))
    if n<c['network_cells']: raise ValueError('insufficient cells')
    sizes=obs.groupby(c['sample_key']).size().sort_index(); expected=sizes*n/len(obs); take=np.floor(expected).astype(int)
    for k in (expected-take).sort_values(ascending=False,kind='stable').index[:n-take.sum()]: take[k]+=1
    rng=np.random.default_rng(c['seed']); keys=[]
    for k in sizes.index: keys.extend(rng.choice(sorted(obs[obs[c['sample_key']]==k].index),size=take[k],replace=False))
    chosen=obs.loc[sorted(keys)]; y=x[a.obs_names.get_indexer(chosen.index)]
    lib=np.asarray(y.sum(axis=1)).ravel()
    if (lib<=0).any(): raise ValueError('zero cell library')
    symbols=pd.Index(a.var_names if c['symbol_key']=='var_names' else a.var[c['symbol_key']])
    ids=pd.Index(a.var_names if c['feature_id_key']=='var_names' else a.var[c['feature_id_key']])
    for label,v in [('symbols',symbols),('feature IDs',ids)]:
        if v.hasnans or not v.is_unique or any(not str(t).strip() or str(t)!=str(t).strip() for t in v): raise ValueError('missing, duplicate or ambiguous '+label)
    symbols=symbols.astype(str); ids=ids.astype(str)
    excluded=np.zeros(len(symbols),dtype=bool); rules=[]
    for kind in ('mt','ribo'):
        flag=c.get(kind+'_flag')
        if flag:
            vals=a.var[flag].astype(str).str.lower()
            if not vals.isin(['true','false','0','1']).all(): raise ValueError('invalid feature flag')
            excluded|=vals.isin(['true','1']).to_numpy(); rules.append(flag)
        else:
            if c.get('species') not in ('human','mouse'): raise ValueError('provide species human/mouse or both feature flags')
            pattern=r'(?i)^MT-' if kind=='mt' else r'(?i)^RP[SL]'
            excluded|=symbols.str.match(pattern); rules.append(pattern)
    z=y.multiply(1e6/lib[:,None]).tocsr(); z.data=np.log1p(z.data)
    variance=np.asarray(z.power(2).mean(axis=0)-np.square(z.mean(axis=0))).ravel()
    detection=np.asarray((y>0).mean(axis=0)).ravel(); eligible=(detection>=c['min_detection'])&~excluded
    target=c['target']
    if target not in symbols: raise ValueError('target absent')
    ti=symbols.get_loc(target)
    if not eligible[ti]: raise ValueError('target fails detection/exclusion gate')
    pick=sorted(np.flatnonzero(eligible),key=lambda i:(-variance[i],symbols[i]))[:c['max_genes']]
    if len(pick)<4: raise ValueError('insufficient genes')
    forced=ti not in pick
    if forced: pick[-1]=ti
    audit=pd.DataFrame(dict(gene_symbol=symbols,feature_id=ids,detection=detection,variance=variance,excluded=excluded,selected=np.isin(np.arange(len(symbols)),pick)))
    audit.to_csv(out/'gene_audit.csv',index=False); audit.iloc[pick].to_csv(out/'genes.csv',index=False)
    chosen.to_csv(out/'cells.csv',index_label='obs_name'); obs.to_csv(out/'eligible_cells.csv',index_label='obs_name')
    pd.DataFrame(dict(eligible=sizes,sampled=take)).to_csv(out/'sample_allocation.csv')
    io.mmwrite(out/'counts.mtx',y[:,pick].T.astype(np.int64)); (out/'target.txt').write_text(target+'\n')
    meta=dict(source_sha256=hashes,source_cells=a.n_obs,eligible_cells=len(obs),input_cells=n,source_genes=a.n_vars,input_genes=len(pick),exclusion_rules=rules,target_forced=forced,target_detection=float(detection[ti]),CPM_denominator='all source genes before filtering',project_provenance=c.get('project_provenance',{}))
    (out/'provenance.json').write_text(json.dumps(meta,indent=2)); return meta
