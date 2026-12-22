#!/usr/bin/env python3
"""CODEX raw-intensity DotPlot; run with --config config.json."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
import pandas as pd


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(8 * 1024 * 1024), b''):
            h.update(b)
    return h.hexdigest()


def read_csv(path):
    return pd.read_csv(path, keep_default_na=False)


def select(df, filters):
    for col, values in filters.items():
        require(col in df, f'Missing filter column: {col}')
        df = df[df[col].isin(values)]
    return df.copy()


def validate_table(t, groups, markers):
    required = ['group', 'marker', 'n_cells', 'mean_log1p', 'nonzero_fraction']
    require(all(k in t for k in required), f'Required columns: {required}')
    require(not t.duplicated(['group', 'marker']).any(), 'Duplicate group/marker keys; select one disjoint summary scope')
    for col in required[2:]:
        t[col] = pd.to_numeric(t[col], errors='raise')
        require(np.isfinite(t[col]).all(), f'Nonfinite {col}')
    require(((t.n_cells > 0) & (t.n_cells % 1 == 0)).all(), 'Invalid cell count')
    require((t.mean_log1p >= 0).all(), 'Negative mean log1p intensity')
    require(t.nonzero_fraction.between(0, 1).all(), 'Invalid nonzero fraction')
    expected = {(g, m) for g in groups for m in markers}
    require(set(zip(t.group, t.marker)) == expected, 'Missing marker or incomplete group/marker combinations')
    require(t.groupby('group').n_cells.nunique().eq(1).all(), 'Marker-specific denominators are not permitted')
    nz = t.nonzero_fraction * t.n_cells
    require(np.allclose(nz, np.rint(nz), atol=1e-6, rtol=0), 'Fraction does not represent an integer nonzero cell count')
    if 'nonzero_count' in t:
        values = pd.to_numeric(t.nonzero_count, errors='raise')
        require(np.allclose(values, nz, atol=1e-6, rtol=0), 'Nonzero count/fraction mismatch')
    t['nonzero_count'] = np.rint(nz).astype('int64')
    return t


def summary(c):
    t = select(read_csv(c['summary']), c.get('filters', {}))
    t = t.rename(columns={c['group_field']: 'group'})
    mapping = c.get('display_map', {})
    require(t.group.notna().all() and t.group.ne('').all(), 'Missing group labels')
    t['source_group'] = t.group.astype(str)
    t['group'] = t.source_group.map(lambda x: mapping.get(x, x))
    t = t[t.group.isin(c['groups']) & t.marker.isin(c['markers'])].copy()
    # Validate before merging so overlapping combined/sample summaries cannot double count.
    raw = t.drop(columns='group').rename(columns={'source_group': 'group'})
    raw = validate_table(raw, list(raw.group.unique()), c['markers'])
    raw['source_group'] = raw.group
    raw['group'] = raw.group.map(lambda x: mapping.get(x, x))
    records = []
    for (g, m), sub in raw.groupby(['group', 'marker'], sort=False):
        records.append(dict(group=g, marker=m, n_cells=int(sub.n_cells.sum()),
                            mean_log1p=float(np.average(sub.mean_log1p, weights=sub.n_cells)),
                            nonzero_fraction=float(sub.nonzero_count.sum()/sub.n_cells.sum())))
    return pd.DataFrame(records), {'source_summary_rows': len(t), 'source_groups': list(raw.source_group.unique()),
                                 'preserved_source_records': t.to_dict(orient='records')}


def cells(c):
    import h5py
    from anndata.io import read_elem, sparse_dataset
    from scipy import sparse
    with h5py.File(c['h5ad'], 'r') as f:
        obs, var = read_elem(f['obs']), read_elem(f['var'])
        key = c.get('h5ad_key', 'obs_name')
        keys = pd.Series(obs.index if key == 'obs_name' else obs[key].values, dtype='string')
        require(keys.notna().all() and keys.ne('').all() and keys.is_unique, 'H5AD keys must be unique and nonmissing')
        require(var.index.is_unique, 'Duplicate marker keys in H5AD')
        require(set(c['markers']) <= set(var.index), 'Missing marker in H5AD')
        side = pd.read_csv(c['sidecar'], dtype={c['sidecar_key']: 'string'}, keep_default_na=False)
        sk = c['sidecar_key']
        require(side[sk].notna().all() and side[sk].ne('').all() and side[sk].is_unique, 'Duplicate or missing sidecar keys')
        require(set(keys) == set(side[sk]), 'Sidecar must exactly cover H5AD keys; subset with filters after join')
        side = side.set_index(sk).loc[keys].reset_index()
        side['_matrix_row'] = np.arange(len(side))
        side = select(side, c.get('filters', {}))
        require(side[c['group_field']].notna().all() and side[c['group_field']].ne('').all(), 'Missing group labels')
        side['_source_group'] = side[c['group_field']].astype(str)
        side['_display_group'] = side['_source_group'].map(lambda x: c.get('display_map', {}).get(x, x))
        side = side[side._display_group.isin(c['groups'])].copy()
        require(len(side) > 0, 'No selected cells')
        path = c['matrix']
        require(path in f, f'Missing explicitly selected raw matrix: {path}')
        node = f[path]
        matrix = sparse_dataset(node) if isinstance(node, h5py.Group) else node
        require(matrix.shape == (len(obs), len(var)), 'Matrix shape mismatch')
        indices = var.index.get_indexer(c['markers'])
        sums = {g: np.zeros(len(indices)) for g in c['groups']}
        nz = {g: np.zeros(len(indices), dtype='int64') for g in c['groups']}
        counts = dict.fromkeys(c['groups'], 0)
        chunk = int(c.get('chunk_size', 10000))
        require(chunk > 0, 'chunk_size must be positive')
        for start in range(0, len(obs), chunk):
            sub = side[(side._matrix_row >= start) & (side._matrix_row < start+chunk)]
            if sub.empty:
                continue
            block = matrix[start:start+chunk, :][:, indices]
            if sparse.issparse(block):
                block = block.toarray()
            block = np.asarray(block, dtype=float)[sub._matrix_row.to_numpy()-start]
            require(np.isfinite(block).all() and (block >= 0).all(), 'Raw intensities must be finite and nonnegative; missing is not zero')
            for g, rows in sub.groupby('_display_group').indices.items():
                x = block[rows]
                sums[g] += np.log1p(x).sum(axis=0)
                nz[g] += (x > 0).sum(axis=0)
                counts[g] += len(x)
        require(all(counts.values()), 'Empty requested group')
        records = [dict(group=g, marker=m, n_cells=counts[g], mean_log1p=sums[g][j]/counts[g],
                        nonzero_fraction=nz[g][j]/counts[g]) for g in c['groups'] for j, m in enumerate(c['markers'])]
        audit = side.groupby(['_source_group', '_display_group'], sort=False).size().reset_index(name='n_cells')
        return pd.DataFrame(records), {'join': 'unique exact-set keys, reordered by key', 'n_input_cells': len(obs),
                                      'n_selected_cells': len(side), 'display_mapping': audit.to_dict(orient='records')}, side


def prepare(c):
    for k in ['groups', 'markers']:
        require(isinstance(c[k], list) and len(c[k]) > 0 and all(isinstance(x, str) and x for x in c[k]) and len(set(c[k])) == len(c[k]), f'Invalid {k} order')
    require(c.get('intensity_semantics') == 'raw_nonnegative_protein_intensity', 'Explicit raw protein intensity contract required')
    require(bool(c.get('source_evidence')), 'Document matrix/summary provenance in source_evidence')
    require(('summary' in c) != ('h5ad' in c), 'Choose summary or H5AD input')
    side = None
    if 'summary' in c:
        t, audit = summary(c)
    else:
        t, audit, side = cells(c)
    t = validate_table(t, c['groups'], c['markers'])
    t = t.set_index(['group', 'marker']).loc[pd.MultiIndex.from_product([c['groups'], c['markers']])].reset_index()
    means = t.mean_log1p.to_numpy().reshape(len(c['groups']), len(c['markers']))
    sd = means.std(axis=0, ddof=0)
    z = np.divide(means-means.mean(axis=0), sd, out=np.zeros_like(means), where=sd > 0)
    t['marker_zscore'] = z.ravel()
    audit['zero_variance_markers'] = [m for m, s in zip(c['markers'], sd) if s == 0]
    return t, audit, side


def render(t, c, output):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.colors import LinearSegmentedColormap, Normalize
    from PIL import Image
    groups, markers = c['groups'], c['markers']
    low, high = c.get('color_limits', [-2.5, 2.5])
    require(np.isfinite([low, high]).all() and low < 0 < high and np.isclose(-low, high), 'Color limits must be symmetric about zero')
    area = float(c.get('max_area', 180))
    require(np.isfinite(area) and 0 < area <= 400, 'max_area must be in (0,400] pt²')
    left = max(1.6, max(map(len, groups)) * .078)
    bottom = max(1.0, max(map(len, markers)) * .078)
    plotw, ploth = max(3.0, len(markers)*.40), max(2.5, len(groups)*.40)
    width, height = left+plotw+2.6, bottom+ploth+.55
    fig = plt.figure(figsize=(width, height))
    ax = fig.add_axes([left/width, bottom/height, plotw/width, ploth/height])
    x = np.tile(np.arange(len(markers)), len(groups)); y = np.repeat(np.arange(len(groups)), len(markers))
    cmap = LinearSegmentedColormap.from_list('blue_white_red', ['#2166ac', '#ffffff', '#b2182b'], N=257)
    dots = ax.scatter(x, y, s=t.nonzero_fraction.to_numpy()*area, c=t.marker_zscore,
                      cmap=cmap, norm=Normalize(low, high, clip=True), edgecolors='none')
    ax.set(xticks=np.arange(len(markers)), yticks=np.arange(len(groups)), xlim=(-.6,len(markers)-.4), ylim=(len(groups)-.4,-.6))
    ax.set_xticklabels(markers, rotation=90, fontsize=10)
    ax.set_yticklabels(groups, fontsize=10)
    ax.tick_params(length=0, pad=7)
    for spine in ax.spines.values(): spine.set_visible(False)
    if c.get('title'): ax.set_title(c['title'], fontsize=12, pad=14)
    right = left+plotw+.35
    cb = fig.add_axes([right/width, (bottom+ploth*.52)/height, .14/width, ploth*.46/height])
    fig.colorbar(dots, cax=cb, ticks=[low, 0, high]).set_label('Mean log1p intensity\n(marker Z-score)', fontsize=9)
    lax = fig.add_axes([right/width, bottom/height, 2.1/width, ploth*.48/height]); lax.axis('off')
    fractions = np.array([.25,.5,.75,1.])
    handles = [lax.scatter([], [], s=area*p, color='#666666', edgecolors='none') for p in fractions]
    lax.legend(handles, ['25%', '50%', '75%', '100%'], title='Nonzero fraction', loc='center left', frameon=False, labelspacing=.9)
    require(np.allclose(dots.get_sizes(), t.nonzero_fraction*area), 'Point area mismatch')
    require(np.allclose([h.get_sizes()[0] for h in handles], fractions*area), 'Legend area mismatch')
    require(np.allclose(cmap(.5)[:3], [1,1,1]), 'Color midpoint is not white')
    fig.savefig(output, dpi=int(c.get('dpi', 180)), bbox_inches='tight', pad_inches=.12)
    plt.close(fig)
    with Image.open(output) as im:
        im.load(); size = list(im.size)
    return {'png_decodes': True, 'png_size': size, 'point_and_legend_area_checked': True,
            'color_limits': [low, high], 'colormap': ['#2166ac','#ffffff','#b2182b'],
            'max_area_pt2': area, 'legend_fractions': fractions.tolist(), 'visual_review': 'pending'}


def run(config):
    c = json.loads(Path(config).read_text())
    inputs = [Path(config), Path(__file__)] + [Path(c[k]) for k in ['summary', 'h5ad', 'sidecar'] if k in c]
    before = {str(p.resolve()): sha(p) for p in inputs}
    t, audit, side = prepare(c)
    out = Path(c['output_dir']); out.mkdir(parents=True, exist_ok=False)
    t.to_csv(out/'dotplot_statistics.csv', index=False)
    if side is not None: side.to_csv(out/'selected_cell_audit.csv.gz', index=False)
    (out/'parameters.json').write_text(json.dumps(c, indent=2, ensure_ascii=False)+'\n')
    audit.update(render(t, c, out/'dotplot.png'))
    require(before == {str(p.resolve()): sha(p) for p in inputs}, 'Input changed during run')
    audit.update(status='structural_checks_passed', sources_sha256=before, n_combinations=len(t),
                 n_cells=int(t.groupby('group').n_cells.first().sum()), zscore_ddof=0,
                 color_weighting='equal across displayed groups', output_sha256={p.name:sha(p) for p in out.iterdir()})
    (out/'validation.json').write_text(json.dumps(audit, indent=2, ensure_ascii=False)+'\n')
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', required=True)
    args = parser.parse_args()
    print(run(args.config))
