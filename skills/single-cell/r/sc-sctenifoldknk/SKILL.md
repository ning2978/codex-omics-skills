---
name: sc-sctenifoldknk
description: Check an isolated scTenifoldKnk R runtime, run the official smoke example, or perform a single-gene virtual knockout in an explicitly selected scRNA cell population. Excludes multi-target screens, overexpression and automatic enrichment.
---

# Single-gene virtual knockout

Read [the execution contract](references/execution.md) before preparing inputs or running.
Use [environment setup](references/environment.md) only for deployment/repair; ordinary runs install nothing.

1. Follow local AGENTS.md and resolve the requested current annotation route and eligibility gates before selecting cells. Preserve candidate/review grades. Pass resolved sources, keys, gates and provenance to the generic bridge; do not bake project registries into scripts.
2. Require an explicit H5AD, counts layer, one target gene, sample key, cell selection, symbol/feature ID mapping and new output directory. Use JSON equality lists, a uniquely keyed sidecar, or an exact cell list. No executable selection expressions. Stop on ambiguous symbols, missing/ineligible target or insufficient cells; never substitute a target in `single-ko`.
3. Run `scripts/workflow.py preflight`, `smoke` or `single-ko` with the chosen Python interpreter and JSON config. The two analysis modes are `smoke` (official synthetic example) and `single-ko` (selected counts); preflight only checks the environment. Single KO automatically repeats the exact input/seed for acceptance.
4. Inspect status, validation, captured WT/KO networks, coverage and resource logs. Accept only after matrix/order, actual manifold KO row, other rows, finite results, independent BH and repeat tolerance checks pass. A target with no WT output edges is `WARN_NO_EFFECT`; report technical and interpretation statuses separately, including failed/undefined statistics.
5. Deliver the run README and differential-regulation table with their limitations. Network perturbation statistics are neither measured expression changes nor causal evidence. Default 1,000-cell/1,000-gene coverage is subset exploration, not a full-transcriptome conclusion; pooled sampling does not provide sample-level inference.

The scripts preserve original inputs and refuse an existing output directory. No figures, annotation promotion, multi-target ranking, enrichment or expression reclustering are implied.
