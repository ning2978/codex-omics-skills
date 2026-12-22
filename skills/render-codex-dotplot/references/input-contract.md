# Configuration and input contract

Run from any directory; source and output paths are resolved against the working directory. Prefer absolute paths. `--config` accepts JSON. Output directory must not exist (no overwrite).

Required common keys:

```json
{
  "intensity_semantics": "raw_nonnegative_protein_intensity",
  "source_evidence": "Document original raw matrix, per-cell transform, annotation authority and caveats here",
  "group_field": "identity",
  "groups": ["T candidate", "Myeloid review"],
  "markers": ["CD3", "CD68"],
  "output_dir": "/absolute/new-output-directory"
}
```

Groups and markers are nonempty, unique ordered strings, also selecting display scope. Group labels outside groups and markers outside markers are excluded explicitly; requested empty groups/missing markers fail. Labels are not automatically renamed. `filters` is an optional mapping of column names to allowed value lists, applied before display grouping. Use exact types as read from CSV, e.g. `{"sample_id":["combined"]}`. `display_map` optionally maps original groups to display groups; unmapped groups retain their names. Preserve review/candidate qualifiers unless a user explicitly requests a display merge, recording retained original evidence.

Summary mode: set `summary` to CSV/CSV.gz with group_field, `marker`, `n_cells`, `mean_log1p`, `nonzero_fraction`, optional `nonzero_count`. Fractions are 0–1, not percentages. Counts must be positive integers and constant across markers per group. Full precision fractions must represent integer nonzero counts (absolute count tolerance 1e-6). Missing values and missing combinations fail. Duplicate source group/marker rows fail; select a single scope via filters first. For pooling samples, use disjoint sample×group labels as source groups and explicit display_map, never a mixture of sample and combined statistics. Extra evidence columns are retained in validation records.

H5AD mode: set `h5ad`, `matrix` (explicit `layers/raw_intensity`, `X`, or another confirmed raw-intensity HDF5 matrix path), `sidecar`, `sidecar_key`, `h5ad_key` (`obs_name` or unique obs column). Markers must exactly match unique var_names. Both key sets must be unique, nonmissing and equal before filtering; row order is irrelevant. CSV key parsing preserves strings/leading zeros. All selected sidecar columns including original labels/evidence grades are saved to selected_cell_audit.csv.gz. Filters operate on sidecar columns. Dense and sparse matrices are read in row chunks (`chunk_size`, default 10000); only requested markers/selected rows enter statistics. Nonfinite/negative selected intensities fail. No missing-marker fallback or inferred normalization.

Optional layout: `title` (absent means none), `color_limits` (default [-2.5,2.5], symmetric around zero), `max_area` (default 180 pt², maximum 400), `dpi` (default 180). Figure dimensions grow with row/column counts and label lengths. Very long titles or unusual fonts require visual inspection and layout adjustment.

Outputs: dotplot.png, dotplot_statistics.csv, parameters.json, validation.json; H5AD additionally selected_cell_audit.csv.gz. Records include input/script SHA256, selected counts, mapping/source evidence, population Z-score policy, area checks, color limits, decoded dimensions and output hashes. Source evidence is declared, not proof that an input matrix has not been normalized; verify it before running. Visual review starts pending and must be recorded after actual inspection.
