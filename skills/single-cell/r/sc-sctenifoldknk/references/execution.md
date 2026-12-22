# Execution and input contract

Use Python with anndata, numpy, scipy, pandas and h5py. Invoke `python scripts/workflow.py single-ko --config /absolute/config.json --output /new/run` from this skill (or use absolute script paths). Choose the Python executable explicitly; R executable/library paths are config fields.

Example configuration (replace all source-specific values):

```json
{
  "rscript": "/env/bin/Rscript",
  "r_library": "/env/lib/R/library",
  "h5ad": "/data/cells.h5ad",
  "counts_layer": "counts",
  "target": "GENE_SYMBOL",
  "sample_key": "sample_id",
  "selection": {"cell_type": ["selected population"]},
  "symbol_key": "var_names",
  "feature_id_key": "gene_ids",
  "species": "human",
  "project_provenance": {"annotation_grade": "candidate"}
}
```

`symbol_key` and `feature_id_key` name var columns, or `var_names`. Symbols and feature IDs must be unique, nonempty and unambiguous; no automatic aggregation/alias mapping. Resolve mappings upstream with an audited source. `mt_flag` and `ribo_flag` optionally name boolean var columns, independently replacing the species rule. Without a flag, human/mouse rules use case-insensitive `^MT-` and `^RP[SL]`; other species require both flags. Record and assess these rules for the actual assay.

Optional `sidecar`, `sidecar_key`, `sidecar_scope` (`exact`, default; or explicit `subset`) join unique sidecar keys to H5AD obs_names, never to a similarly named nonunique obs column. All sidecar keys must exist in H5AD; overlapping metadata must agree. Subset scope restricts selection to sidecar members. Optional `cell_list` is one exact obs_name per line with no header, no duplicates or missing keys; it intersects explicit selection and requires every requested cell to pass. Selection lists contain string representations (e.g. `"True"`). An empty `selection: {}` explicitly selects all eligible source rows.

Defaults: seed 42; max_cells 1000; max_genes 1000; min_detection 0.1; networks 10; network_cells 500; cpus 8; timeout 1800 seconds per R invocation. These config keys can be overridden explicitly. Selected cells must number at least network_cells; there are at least four genes/cells. Proportional sample allocation uses largest remainders, sorted sample and cell keys, and no replacement. Official internal network sampling retains replacement. Detection and log1p(CPM) population variance use selected cells; CPM denominators include all original genes. Exclude mt/ribo before ranking; force an eligible target into the last selected slot only if absent from the variance shortlist.

Matrix Market is genes × cells; ordered genes.csv contains symbols and original IDs, cells.csv exact obs_names and sample metadata. gene_audit.csv covers all original features; sample_allocation.csv and provenance.json report actual source/eligible/selected counts and hashes. The official synthetic smoke uses its documented 100 genes × 2,000 cells and official QC, rather than the real-data selection limits.

Externally prepared inputs disable official QC and direction prediction. Other algorithm values retain the verified implementation: lambda 0, 3 PC components, scale scores true, asymmetric, q .9, no prior network, tensor K 3/maxIter 1000/maxError 1e-5/nDecimal 3, manifold dimension 2/method manifold, empirical null false. Full actual parameters are saved per run in R syntax. CPU affinity limits the process tree on Linux; BLAS/OMP threads are 1. Timeout terminates the process group. This runner requires Linux affinity and /proc resource accounting.

Outputs: README.md, *_knockout_results.csv, *_networks_result.rds (result WT plus captured KO), exact input manifests, config/parameters, environment versions/package paths/source reference lock, logs/resources, status.json, validation.json and checksummed manifest. Failures retain stage/reason. Existing output paths fail before any modification. No original H5AD is written.

R traces the actual manifold arguments and checks equal dimensions/names, zero target output row and unchanged other rows. Python independently checks BH. Single KO repeats networks and statistics at tolerance 1e-8. Revalidate an existing run read-only with `python scripts/validate.py /run --mode single-ko`. Technical reproducibility is not biological validation; assess stability with larger coverage or independent experiments only if requested.
