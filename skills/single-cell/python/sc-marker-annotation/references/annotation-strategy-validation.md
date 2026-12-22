# Annotation strategy and validation

Read for strategy reviews, reference-method selection or designing validation. This guide does not authorize training, new clustering, masking, cell removal, registry promotion or experiments. Preserve the user's selected methods and scope. For routine annotation, adequate measured evidence can support a broad identity without adding a classifier.

## Choose the resolution before the model

Separate lineage, subtype, state and malignancy. Establish which distinctions the assay can measure and which the reference actually contains. For each requested fine distinction, examine complementary positive and competing markers, feature mapping, detection and biological-unit support. Broad labels may be defensible where fine labels are not; use broader or unknown/review outcomes rather than optimizing label coverage.

For targeted assays, assess separability for the specific competing types, not just total shared-gene count. Distinguish unmeasured, measured-low-detection, filtered-from-testing and artificially-zeroed features. Restrict a reference to the measured panel for a pilot and optionally match detection depth; this estimates information loss but does not reproduce segmentation errors or establish target-domain accuracy.

## Select a complementary method only when it answers a gap

| Approach | Useful role | Conditions and limits |
|---|---|---|
| Complete markers plus manual program review | Transparent initial identities, novel/disease programs and competing explanations | Review beyond top-N; a cluster can contain mixed populations. Marker-selected labels require separate evidence to validate accuracy. |
| SingleR | Lightweight reference-similarity check, often useful for broad identities | Match species, tissue, reference level and informative features. Inspect score separation and pruned labels; pruning is not a calibrated guarantee that unknown types will be detected. |
| CellTypist | Scalable classification where an appropriate pretrained or custom reference exists | An immune model cannot validate epithelial or stromal identities. Default best-label assignment can force known classes; assess probability-match rejection and calibrate it on held-out units. Majority voting may hide rare/mixed populations; inspect individual predictions and disagreement. |
| Seurat reference mapping | Map a query to a well-curated atlas with compatible shared features | Retain prediction scores, alternatives and measured query evidence. UMAP projection and transferred/imputed expression do not independently confirm labels. Missing reference types and domain shifts can yield confident errors. |
| scANVI with optional scArches mapping | Large labeled/partially labeled reference integration or reusable atlas mapping when simpler checks are inadequate | scANVI is semi-supervised; scArches is a transfer-learning framework, not an interchangeable classifier. Training labels and count-model assumptions matter. Masked structural zeros and targeted panels need explicit suitability checks. Resource cost is higher; follow existing environment/GPU and user-authorization gates. Unknown types need explicit evaluation and rejection rules. |

Do not run every method or resolve disagreement by automatic majority vote. Methods sharing training labels, genes or embeddings have correlated errors. Choose an orthogonal check for the material doubt, retain disagreements, and prefer measured complementary evidence over confidence alone.

For segmented Xenium, compare an independent measured-expression annotation with reference predictions, then review discordance using original transcripts, segmentation/imagery and patient support as available. Do not validate predictions using expression imputed by the same transfer model. These are segmented-cell identities; spot deconvolution addresses mixtures and is not the default replacement. Route implementation to the Xenium label-transfer skill.

## Validate without information leakage

- Separate the labels used for discovery, model fitting and evaluation. Record their origin and grade; user-approved or existing atlas labels are not automatically independent ground truth.
- When fitting or calibrating a model, hold out genuine patients/donors, and studies when testing cross-study transfer. Keep paired tissues and repeated samples from one patient together. Fit data-dependent feature selection, thresholds and model/resolution choices within the training/development data; reserve evaluation units for evaluation. Shared preprocessing or integration that uses held-out queries is transductive and must be identified as such.
- If the same patients were used to choose a resolution, gene mask, marker panel or an enriched cluster, leave-one-patient-out summaries computed after that choice are sensitivity checks. Use a nested design or untouched units for a validation claim. Do not promise independence by resplitting data after inspecting all outcomes.
- Test rejection with withheld cell types as well as low-confidence cells. Tune thresholds for the intended coarse/fine level and report known-type retention alongside unknown-type detection. Reference distance, vote fraction and softmax score are not calibrated accuracy probabilities by default.
- Where independent adjudicated labels exist, report per-type confusion, precision/recall or macro-F1, rejection/unknown rate and accuracy versus retained coverage. Stratify by patient/study, rarity and relevant detection-depth ranges; express uncertainty at the biological-unit level. Report how many units actually support each type.
- Without independent truth, report concordance, conflict, coverage, reproducibility and marker/orthogonal support, not accuracy. A rare type need not occur in every patient; one-patient dominance limits generalizability without proving the identity false.

## Proportionate improvement order

1. **Existing evidence, low cost:** reconcile source/cluster/matrix provenance; assess panel gaps, competing programs, same-cell co-detection, unit concentration and existing raw-versus-derived sensitivity. Reuse adequate evidence. Label missing checks explicitly.
2. **Small pilot, moderate cost:** if authorized, evaluate a suitable reference method on representative biological units, use measured-panel restriction for targeted data, calibrate rejection and compare with the unintegrated baseline. Evaluate rare/mixed cells separately; global mixing or ARI can hide their loss.
3. **Reanalysis or new evidence, higher cost:** propose only for a consequential unresolved question—e.g. representation sensitivity, segmentation review/reassignment, orthogonal protein/RNA assays or malignancy evidence. State expected benefit, required inputs and acceptance criterion before execution; a strategy review alone authorizes none of these actions.

Keep recommendations specific to the gap and distinguish observed defects, plausible risks and unavailable evidence. Do not make every annotation wait for all three tiers.

## Method references

- [SingleR original paper](https://www.nature.com/articles/s41590-018-0276-y) and [pruning implementation/documentation](https://github.com/SingleR-inc/SingleR/blob/master/R/pruneScores.R).
- [CellTypist official usage, probability match and majority voting](https://github.com/Teichlab/celltypist).
- [Seurat reference mapping](https://satijalab.org/seurat/articles/integration_mapping).
- [scANVI model guide](https://docs.scvi-tools.org/en/stable/user_guide/models/scanvi.html) and [scArches original paper](https://www.nature.com/articles/s41587-021-01001-7).
- [Abdelaal et al., annotation-method benchmark](https://doi.org/10.1186/s13059-019-1795-z): includes cross-dataset performance and rejection; not a universal ranking for a new panel or tissue.
- [Luecken et al., atlas integration benchmark](https://www.nature.com/articles/s41592-021-01336-8): assess biological conservation alongside batch removal; an integration benchmark is not direct evidence of label accuracy.
