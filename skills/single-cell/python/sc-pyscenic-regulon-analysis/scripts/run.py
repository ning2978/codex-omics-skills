#!/usr/bin/env python
"""Counts-first official pySCENIC CLI pipeline; immutable configuration and resumable stages."""
import argparse
import fcntl
from contextlib import contextmanager
import hashlib
import json
import os
import signal
from pathlib import Path
import subprocess
import sys
import time


def digest(path, algorithm='sha256'):
    h = hashlib.new(algorithm)
    with open(path, 'rb') as handle:
        for block in iter(lambda: handle.read(8 * 1024**2), b''):
            h.update(block)
    return h.hexdigest()


def save(path, value):
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(json.dumps(value, indent=2) + '\n')
    tmp.replace(path)


@contextmanager
def output_lock(out):
    # Advisory OS lock releases on process exit; never unlink a live lock inode.
    with open(out / '.run.lock', 'a+') as handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError('Another run owns this output directory')
        try:
            yield
        finally:
            fcntl.flock(handle, fcntl.LOCK_UN)


def read_record(path):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return {}


def stage(out, name, command, inputs, outputs):
    import psutil
    record = out / (name + '.json')
    signatures = {str(p): digest(p) for p in inputs}
    if record.exists():
        old = read_record(record)
        if (old.get('status') == 'PASS' and old.get('command') == command
                and old.get('inputs') == signatures
                and all(p.exists() and old.get('outputs', {}).get(str(p)) == digest(p) for p in outputs)):
            print('Resume verified:', name, flush=True)
            return
    state = dict(status='RUNNING', command=command, inputs=signatures, started=time.time())
    save(record, state)
    peak = 0
    env = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1', MKL_NUM_THREADS='1', NUMBA_NUM_THREADS='1')
    for product in outputs:
        if product.exists():
            product.rename(product.with_name(product.name + f'.previous.{time.time_ns()}'))
    proc = None
    try:
        with open(out / (name + '.log'), 'w') as log:
            proc = subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT, env=env, start_new_session=True)
            while proc.poll() is None:
                try:
                    tree = [psutil.Process(proc.pid)] + psutil.Process(proc.pid).children(recursive=True)
                    rss = 0
                    for p in tree:
                        try:
                            rss += p.memory_info().rss
                        except psutil.Error:
                            pass
                    peak = max(peak, rss)
                except psutil.Error:
                    pass
                time.sleep(1)
    except BaseException as exc:
        if proc is not None:
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
        state.update(status='FAIL', error=repr(exc), elapsed_seconds=time.time()-state['started'])
        save(record, state)
        raise
    state.update(exit_code=proc.returncode, elapsed_seconds=time.time()-state['started'],
                 peak_process_tree_rss_bytes=peak, memory_sampling_seconds=1,
                 status='PASS' if proc.returncode == 0 and all(p.exists() and p.stat().st_size for p in outputs) else 'FAIL',
                 outputs={str(p): digest(p) for p in outputs if p.exists()})
    save(record, state)
    if state['status'] != 'PASS':
        raise RuntimeError(f'{name} failed: see {name}.log')
    print(name, state['elapsed_seconds'], 'seconds', flush=True)


def prepare(args, out, dbs, tf, motifs):
    import anndata as ad
    import numpy as np
    import pandas as pd
    import pyarrow as pa
    import pyarrow.ipc as ipc
    import loompy
    from scipy import sparse
    a = ad.read_h5ad(args.input, backed='r')
    try:
        if any(not str(c).strip() for c in a.obs_names):
            raise ValueError('Missing cell IDs')
        if not a.obs_names.is_unique or not a.var_names.is_unique:
            raise ValueError('Duplicate cell IDs or gene symbols')
        if args.sample_key:
            samples = a.obs[args.sample_key]
            if samples.isna().any():
                raise ValueError('Missing sample IDs')
            samples = samples.astype(str).to_numpy()
        else:
            samples = np.repeat('all', a.n_obs)
        groups = sorted(set(samples))
        if args.mode == 'full':
            selected = np.arange(a.n_obs)
        else:
            if args.cells < len(groups) or args.cells > a.n_obs:
                raise ValueError('Invalid balanced sample size')
            rng = np.random.default_rng(args.seed)
            selected = []
            for i, group in enumerate(groups):
                n = args.cells // len(groups) + (i < args.cells % len(groups))
                pool = np.flatnonzero(samples == group)
                if len(pool) < n:
                    raise ValueError(f'Insufficient cells for balanced sampling: {group}')
                selected.extend(rng.choice(pool, n, replace=False))
            selected = np.sort(selected)
        x = a.layers[args.layer][selected, :]
        x = x.toarray() if sparse.issparse(x) else np.asarray(x)
        if not np.isfinite(x).all() or (x < 0).any() or not np.equal(x, np.rint(x)).all():
            raise ValueError('Counts must be finite, nonnegative integers')
        genes = a.var_names.astype(str).to_numpy()
        if any(not g.strip() or g != g.strip() for g in genes) or any(g.startswith('ENS') and g[3:4].isupper() and any(c.isdigit() for c in g) for g in genes):
            raise ValueError('Expected unique gene symbols; map stable IDs explicitly before running')
        detected = (x > 0).sum(axis=0)
        keep = detected >= args.min_cells
        tfs = set(tf.read_text().split())
        pd.DataFrame({'gene': genes, 'detected_cells': detected, 'retained': keep, 'is_tf': np.isin(genes, list(tfs))}).to_csv(out/'gene_audit.csv', index=False)
        genes = genes[keep]
        if not set(genes) & tfs:
            raise ValueError('No expressed TFs')
        annotation = pd.read_csv(motifs, sep='\t')
        motif_ids = set(annotation.iloc[:, 0].astype(str))
        databases = []
        for db in dbs:
            with pa.memory_map(str(db), 'r') as source:
                reader = ipc.open_file(source)
                names = reader.schema.names
                if 'motifs' not in names:
                    raise ValueError('Expected genes_vs_motifs Feather v2')
                table = reader.read_all()
                db_motifs = set(table.column('motifs').to_pylist())
            overlap = db_motifs & motif_ids
            coverage = set(genes) & set(names)
            if not overlap or not coverage:
                raise ValueError('Database genes or motifs mismatch')
            databases.append(dict(path=str(db), sha256=digest(db),
                                  format='Feather v2', genes=len(names)-1, motifs=len(db_motifs),
                                  annotation_matched_motifs=len(overlap), retained_gene_overlap=len(coverage),
                                  retained_gene_coverage=len(coverage)/len(genes)))
        save(out/'database_manifest.json', dict(species=args.species, genome=args.genome, motif_version=args.motif_version, rankings=databases,
            resources=[dict(path=str(p), sha256=digest(p)) for p in (tf, motifs)]))
        pd.DataFrame({'obs_name': a.obs_names[selected], 'sample_id': samples[selected], 'source_row': selected}).to_csv(out/'selected_cells.csv', index=False)
        loompy.create(str(out/'expression.loom'), x[:, keep].T.astype(np.float32),
                      {'Gene': genes}, {'CellID': a.obs_names[selected].to_numpy()})
        save(out/'input_audit.json', dict(cells=len(selected), genes_before=a.n_vars, genes_retained=len(genes),
            expressed_tfs=len(set(genes)&tfs), tf_list_total=len(tfs), sample_counts={g:int((samples[selected]==g).sum()) for g in groups},
            duplicate_symbols=0, duplicate_cell_ids=0, source='layers/'+args.layer, filter=f'detected in >={args.min_cells} selected cells',
            matrix='raw nonnegative integer counts', seed=args.seed))
    finally:
        a.file.close()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input', type=Path, required=True)
    p.add_argument('--rankings', type=Path, nargs='+', required=True)
    p.add_argument('--tf-list', type=Path, required=True)
    p.add_argument('--motifs', type=Path, required=True)
    p.add_argument('--species', required=True)
    p.add_argument('--genome', required=True)
    p.add_argument('--motif-version', required=True)
    p.add_argument('--mode', choices=['smoke', 'full'], required=True)
    p.add_argument('--min-cells', type=int, default=3)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--layer', required=True)
    p.add_argument('--sample-key')
    p.add_argument('--cells', type=int)
    p.add_argument('--workers', type=int, default=8)
    p.add_argument('--seed', type=int, default=123)
    args = p.parse_args()
    if args.workers < 1 or args.min_cells < 1 or (args.mode == 'smoke' and (args.cells is None or args.cells < 1)) or (args.mode == 'full' and args.cells is not None):
        p.error('Use smoke with positive --cells or full without --cells; workers/min-cells must be positive')
    for key in ('input','tf_list','motifs','output'):
        setattr(args, key, getattr(args,key).resolve())
    out = args.output
    out.mkdir(parents=True, exist_ok=True)
    args.rankings = [f.resolve() for f in args.rankings]
    with output_lock(out):
        try:
            save(out/'status.json', dict(status='RUNNING', started=time.time()))
            execute(args, out)
            save(out/'status.json', dict(status='PASS', ended=time.time()))
        except BaseException as exc:
            save(out/'status.json', dict(status='FAIL', error=repr(exc), ended=time.time()))
            raise


def execute(args, out):
    config = json.loads(json.dumps(vars(args), default=str))
    config['input_sha256'] = digest(args.input)
    config['script_sha256'] = digest(Path(__file__))
    config['validator_sha256'] = digest(Path(__file__).with_name('verify.py'))
    from importlib.metadata import distributions
    config['environment'] = {d.metadata['Name']:d.version for d in distributions()}
    config['python'] = sys.version
    config['executable'] = sys.executable
    if (out/'config.json').exists() and read_record(out/'config.json') != config:
        raise ValueError('Configuration/source/script/environment changed: use a new output directory')
    save(out/'config.json', config)
    dbs, tf, motifs = args.rankings, args.tf_list, args.motifs
    # Preparation is restartable only after its complete artifact hash record exists.
    artifacts = [out/n for n in ('expression.loom','selected_cells.csv','gene_audit.csv','database_manifest.json','input_audit.json')]
    prep = out/'prepare.json'
    resource_hashes = {str(f):digest(f) for f in [tf,motifs]+dbs}
    old = read_record(prep)
    if not (old.get('status') == 'PASS' and old.get('resources') == resource_hashes and all(f.exists() and old.get('outputs',{}).get(str(f)) == digest(f) for f in artifacts)):
        if (out/'expression.loom').exists():
            (out/'expression.loom').rename(out/f'expression.interrupted.{time.time_ns()}.loom')
        start = time.time()
        prepare(args,out,dbs,tf,motifs)
        save(prep,dict(status='PASS', elapsed_seconds=time.time()-start,resources=resource_hashes,outputs={str(f):digest(f) for f in artifacts}))
    cli = str(Path(sys.executable).parent/'pyscenic')
    for sub in ('grn','ctx','aucell'):
        with open(out/f'help_{sub}.txt','w') as f:
            subprocess.run([cli,sub,'--help'],stdout=f,stderr=subprocess.STDOUT,check=True)
    expr, adj, reg, auc = [out/n for n in ('expression.loom','adjacencies.tsv','regulons.csv','aucell.csv')]
    workers = ['--num_workers',str(args.workers)]
    stage(out,'01_grn',[cli,'grn',str(expr),str(tf),'--output',str(adj),'--method','grnboost2','--seed',str(args.seed)]+workers,[expr,tf],[adj])
    stage(out,'02_ctx',[cli,'ctx',str(adj)]+list(map(str,dbs))+['--annotations_fname',str(motifs),'--expression_mtx_fname',str(expr),'--output',str(reg)]+workers,[adj,expr,motifs]+dbs,[reg])
    # Refuse an empty pruning result before AUCell.
    from pyscenic.cli.utils import load_signatures
    if not load_signatures(str(reg)):
        raise RuntimeError('Empty motif-supported regulons; thresholds were not relaxed')
    stage(out,'03_aucell',[cli,'aucell',str(expr),str(reg),'--output',str(auc),'--seed',str(args.seed)]+workers,[expr,reg],[auc])
    from verify import validate
    try:
        report = validate(out)
        save(out/'validation.json', report)
    except Exception as exc:
        save(out/'validation.json',dict(status='FAIL',error=repr(exc)))
        raise
    print(json.dumps(report), flush=True)

if __name__ == '__main__':
    main()
