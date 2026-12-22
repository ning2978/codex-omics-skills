#!/usr/bin/env python
"""Read-only structural and provenance acceptance; never runs inference or writes outputs."""
import argparse
import ast
import csv
import contextlib
import sys
import json
from pathlib import Path
import numpy as np
import pandas as pd
from run import digest


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate(out):
    from pyscenic.cli.utils import load_signatures
    out = Path(out)
    adj = pd.read_csv(out/'adjacencies.tsv', sep='\t')
    require(len(adj) and {'TF', 'target', 'importance'} <= set(adj.columns), 'Invalid adjacency table')
    require(np.isfinite(adj.importance).all() and not adj[['TF', 'target']].duplicated().any(), 'Invalid edges')
    with contextlib.redirect_stdout(sys.stderr):
        regs = load_signatures(str(out/'regulons.csv'))
    require(regs and len({r.name for r in regs}) == len(regs), 'Empty or duplicate regulons')
    require(all(r.gene2weight and np.isfinite(list(r.gene2weight.values())).all() for r in regs), 'Invalid regulon weights')
    with open(out/'aucell.csv', newline='') as handle:
        header = next(csv.reader(handle))[1:]
    require(len(header) == len(set(header)), 'Duplicate AUCell columns')
    auc = pd.read_csv(out/'aucell.csv', index_col=0, converters={0: str})
    ids = pd.read_csv(out/'selected_cells.csv', dtype={'obs_name': str}).obs_name
    require(len(ids) and ids.notna().all() and ids.is_unique and auc.index.is_unique, 'Duplicate/missing cell IDs')
    require(set(auc.index) == set(ids), 'AUCell cell set mismatch')
    require(set(auc.columns) == {r.name for r in regs}, 'AUCell regulon set mismatch')
    require(np.isfinite(auc.to_numpy()).all(), 'Nonfinite AUCell')
    return dict(status='PASS', cells=len(ids), regulons=len(regs), edges=len(adj), exact_cell_set=True, finite_aucell=True)


def verify(out, producer_script=None):
    out = Path(out)
    report = validate(out)
    config = json.loads((out/'config.json').read_text())
    # Historical runs may supply their original runner explicitly. Never compare
    # a historical producer hash to this newly installed implementation.
    producer = producer_script or Path(__file__).with_name('run.py')
    require(digest(producer) == config['script_sha256'], 'Producer script hash mismatch')
    if 'validator_sha256' in config:
        require(digest(Path(__file__)) == config['validator_sha256'], 'Validator hash mismatch')
    require(digest(config['input']) == config['input_sha256'], 'Source hash mismatch')
    require(json.loads((out/'validation.json').read_text())['status'] == 'PASS', 'No passed validation')
    if (out/'status.json').exists():
        require(json.loads((out/'status.json').read_text())['status'] == 'PASS', 'Pipeline did not pass')
    prep = json.loads((out/'prepare.json').read_text())
    require(prep['status'] == 'PASS', 'Preparation failed')
    records = [(prep, ('resources', 'outputs'))]
    for stage in ('01_grn', '02_ctx', '03_aucell'):
        rec = json.loads((out/(stage+'.json')).read_text())
        require(rec['status'] == 'PASS' and rec['exit_code'] == 0, 'Stage failed: '+stage)
        records.append((rec, ('inputs', 'outputs')))
    for rec, fields in records:
        for field in fields:
            require(bool(rec[field]), 'Missing hash evidence')
            for path, sha in rec[field].items():
                require(digest(path) == sha, 'Artifact hash mismatch: '+path)
    features = pd.read_csv(out/'regulons.csv', header=[0,1], index_col=[0,1])['Enrichment']
    require(len(features) and np.isfinite(features.NES).all() and (features.NES >= 3).all(), 'Invalid motif enrichment')
    manifest = json.loads((out/'database_manifest.json').read_text())
    # Both schema versions record TF then motif annotation resources explicitly.
    motifs = config.get('motifs', manifest['resources'][1]['path'])
    annotation = pd.read_csv(motifs, sep='\t', usecols=[0])
    require(set(features.index.get_level_values(1)) <= set(annotation.iloc[:,0]), 'Motif annotation mismatch')
    require(features.Annotation.notna().all(), 'Missing motif support')
    genes = set(pd.read_csv(out/'gene_audit.csv').query('retained').gene)
    for value in features.TargetGenes:
        targets = ast.literal_eval(value)
        require(targets and all(g in genes and np.isfinite(w) for g,w in targets), 'Invalid target genes')
    report.update(stage_hashes_match=True, producer_hash_matches=True, motif_rows=len(features), minimum_NES=float(features.NES.min()))
    return report


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--producer-script', type=Path, help='Original runner for historical artifacts')
    args = p.parse_args()
    try:
        print(json.dumps(verify(args.output, args.producer_script), indent=2))
    except Exception as exc:
        print(json.dumps(dict(status='FAIL', error=str(exc))))
        raise SystemExit(1)

if __name__ == '__main__':
    main()
