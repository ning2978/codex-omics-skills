# Candidate grouping adapter contract

Read for an explicit request to plot unregistered candidate groups, a display merge of them, or declared derived/masked expression. Current registered-label plots remain on the canonical CLI and input contract. Do not add skip-registry flags, fabricate source IDs or update a registry to make a plot pass. This contract describes a task-local adapter, not a new public CLI/API.

## Authority and alignment

Record candidate authority/status, source H5AD/layer, sidecar and field, analysis version, source hashes, marker mapping, cell scope, original cluster namespace and requested display map. Resolve applicable project registry roles for any registered source actually consumed, retaining their source gates; candidate fields remain explicitly unregistered and cannot substitute for current labels.

Require unique obs_name on both Xenium inputs and exact set equality for the declared plotting subset, followed by key-based alignment. If selecting a subset, save its exact key list and source relationship first. Never join on cell_id or row order. Preserve identity, subtype, state and evidence grade; T-board is only a user-configured display label and cannot upgrade unresolved cells to T identity.

For display-only merging, preserve cell set, neighbor graph and UMAP fingerprints. Save namespace/cluster-to-display mapping, group order and expected cell counts. Recompute statistics using per-cell expression under the new labels; do not average old avg.exp, pct.exp or scaled dots. Changed group composition also changes across-group scaling.

## Matrix declaration

Declare original versus derived counts and the exact normalization layer/parameters. For masked inputs record source raw and masked fingerprints, approved transformation and cell ledger; never describe the derived matrix as raw. Reject scaled/PCA/integrated expression as DotPlot input.

Compute complete-library totals over all available genes before marker slicing, then CP10K/log1p separately for the chosen counts source. Zero-library cells cannot be normalized: record their keys/reason in the analysis ledger and define the plotting scope explicitly, never silently drop them during rendering. Audit feature IDs, duplicate symbols and unavailable genes; unavailable is not zero.

## Existing shared native renderer interface

Use [the shared R renderer](../../_shared/dotplot/seurat_dotplot_renderer.R) and [style contract](../../_shared/dotplot/style.md). Inspect the installed interface before adapting; project scripts are examples, not portable executors. Its ten positional arguments are counts.mtx, data.mtx, marker_contract.csv, cells.csv, group_levels.csv, native_dir, figure_dir, width, height, dpi.

- Export marker-by-cell sparse matrices in identical order: selected counts and log1p CP10K computed with full-library totals, not renormalized after slicing.
- cells.csv contains unique obs_name plus each grouping column.
- marker_contract.csv contains gene, marker_program, marker_program_short_label, marker_program_color, marker_program_size, marker_role, program_order, program_gene_order, marker_order. marker_order is contiguous and zero-based; program sizes/strip coordinates follow final filtering.
- group_levels.csv contains grouping_level, group_order, group_label, group_title and group_subtitle, height_inches, gene_font_pt, group_font_pt, strip_font_pt, legend_font_pt, title_font_pt, strip_height_inches. Supply these style fields explicitly: the R renderer accesses them directly. Group levels and observed labels must agree exactly.
- Keep native Idents and DotPlot(object, features=markers, assay="RNA") statistics and unmodified plot$data export. Retain native Percent Expressed size legend, fixed blue-white-red scale and program strip. A presentation-only adapter may suppress the existing single-group caption to comply with project no-footnote policy; document unscaled semantics outside the figure. Do not change the shared API or statistics.

## Independent validation and output

Compute Python group means of linear CP10K, log1p means, per-gene sample z-scores (ddof=1), native clipped scaled values and detection percentages from the declared cells. Compare against unmodified Seurat output with recorded tolerances (the canonical defaults are 1e-9 for expression/scaling and 1e-10 for percentages). Check missing-value positions as well as finite values. Single-group native output is unscaled log1p mean with missing z-score; constant multi-group genes preserve native missing scaled values.

Check actual R/Seurat/SeuratObject versions against declared versions, matrix dimensions/order, counts and mapping coverage. Fail on numeric disagreement or changed protected inputs. The R renderer printing PASS alone is not adapter acceptance, and canonical validate does not certify an unregistered adapter package.

Save candidate provenance, mapping/counts, marker audit, native tables, independent parity report, versions, protected-input hashes, artifact manifest and acceptance result. Produce PNG only, decode and visually inspect labels, margins, overlap and legends. For accompanying categorical UMAPs use a saved complete unique and visually distinguishable palette with point/legend agreement; do not confuse categorical colors with the DotPlot continuous scale. Verify figure/table counts against the same cell set. Store methods and provenance in accompanying records, not figure footnotes.
