---
name: render-codex-dotplot
description: Render CODEX/IMC protein marker DotPlots from raw-intensity H5AD plus unique-key labels or validated summaries, with marker-wise blue-white-red Z-scores and nonzero-fraction dot areas. Use for CODEX protein DotPlot requests; not RNA/Seurat expression statistics or clustering.
---

# CODEX protein DotPlot

Use `scripts/render_dotplot.py --config CONFIG.json` in an existing Python environment with numpy, pandas, matplotlib and Pillow; H5AD mode also needs anndata, h5py and scipy. No analysis rerun or annotation promotion is authorized by plotting.

## Statistical contract

- Per displayed category and marker, compute the mean of **log1p(raw protein intensity)** across selected cells. Do not use log1p of a mean, RNA normalization, Seurat expression statistics, batch-corrected values or an already transformed matrix.
- Standardize these means for each marker over **displayed categories with equal weight**, population SD (`ddof=0`). Exactly zero variance gives Z=0. Save untruncated Z in CSV; clip only the color display, default [-2.5,2.5], blue–white–red with white at zero.
- Dot **area** is linear in the fraction of selected cells with raw intensity >0. Zero means zero area. Legend: 25%, 50%, 75%, 100%, titled `Nonzero fraction` using identical area scaling.
- Nonzero fraction is **not antibody positivity**. Color expresses relative enrichment within one marker, not comparable absolute intensity across markers. Weak/nonspecific markers can have high Z. Put these explanations and source limitations in records/documentation, never below the figure by default.
- Merge categories from cells or weight summary mean_log1p and fractions by actual cell counts. Never average old cluster means equally. Summary rows must represent disjoint groups in one selected scope; do not combine a `combined` row with its component samples.

## Workflow

1. Resolve the requested source matrix/summary, unique join keys, source evidence/annotation authority, group field, explicit display scope and biological marker/category order. Follow applicable repository policies. CODEX does not inherit RNA/Xenium annotation registries. Preserve candidate/review labels and original grades; explicit display merges do not validate identity. Do not silently substitute markers or coerce missing data to zero.
2. Read [input contract](references/input-contract.md), then write a JSON config with source evidence. Inspect provenance to establish raw intensity semantics: a nonnegative matrix alone cannot establish that it is raw. Select one source scope explicitly. Existing summaries must document that means were computed from per-cell log1p and that all cells contributed to each denominator.
3. Run the script to a **new output directory**. It validates duplicate keys, complete combinations, denominators, finite/nonnegative intensities and fractions; H5AD joins require exact unique key sets before explicit display filtering. It preserves all selected sidecar columns in the audit. Summary evidence columns remain in validation source records. Never remove review/candidate qualifications through display_map; preserve source evidence if an explicitly requested display merge changes a label.
4. Check statistics, source hashes, untruncated Z, PNG decoding and consistent area/legend/color scale. Visually inspect the exported PNG for clipped labels, overlap, excessive margins or explanatory footnotes. Adjust layout if necessary, export to a fresh directory, and record actual visual review in `validation.json`; structural success alone is not visual acceptance. Default layout: categories as rows, markers vertically labelled in columns, separate right colorbar and size legend, optional title. PNG only; PDF requests need a separate text-preserving export implementation.
5. Deliver the requested PNG and statistics with provenance/parameters. Keep original data, labels, historical images and other skills untouched.


## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
Use measured, traceable naming markers for presentation. Verify aliases and coverage. Reserve competing programs and generic states for review. For merged labels recompute statistics from member cells before scaling.
