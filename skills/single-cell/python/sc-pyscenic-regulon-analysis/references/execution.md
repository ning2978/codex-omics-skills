# Execution and acceptance

From the skill directory, with project-specific paths supplied by the caller:

```bash
python scripts/run.py --input input.h5ad --layer counts \
  --rankings region_a.genes_vs_motifs.rankings.feather region_b.genes_vs_motifs.rankings.feather \
  --tf-list tfs.txt --motifs motifs.tbl --species SPECIES --genome ASSEMBLY \
  --motif-version COLLECTION --output smoke --mode smoke --cells 300 \
  --sample-key sample_id --seed 123 --workers 8
python scripts/verify.py --output smoke
```

For all cells use `--mode full` and omit `--cells`. Omit `--sample-key` for random
sampling without stratification. Balanced sampling fails if a group lacks its
quota; it never substitutes cells or silently shrinks the requested size.
`--min-cells` defaults to 3 selected cells. No HVG restriction, normalization or
threshold override is applied. Input layer must contain finite nonnegative
integer counts. Symbols and cell IDs must be unique and nonempty.

The current preparation materializes a dense selected cells × all genes matrix;
estimate memory (including copies and worker processes) before full runs. For a
large dataset use a suitably provisioned host; a full run is never silently
replaced by sampling. Process-tree RSS is sampled each second for CLI stages;
it is an approximate peak, not a hard memory limit.

`config.json` records paths, parameters, source/script hashes, Python and installed
versions. Preparation records counts, symbol/filter audits, TF coverage, selected
cells, database coverage and hashes. Stages record commands, input/output hashes,
exit code, elapsed time and sampled memory. Official pruning and AUCell thresholds
remain unchanged. Empty regulons fail before AUCell. `status.json` is the overall
RUNNING/PASS/FAIL record, and `validation.json` is final structural acceptance.
A kill that cannot be caught can leave RUNNING; treat that as incomplete.

An OS advisory lock prevents concurrent writers in the same output directory.
Resume verifies config, environment, resources and products; changed products
rerun their stage. Matching products are skipped. Changed configuration requires
a new output directory. Preparation archives an interrupted loom before rebuilding.
Stages are resumable after failure. Never launch multiple writers on filesystems
that do not support advisory locks.

Acceptance is read-only and emits JSON on stdout with nonzero exit on failure.
It checks exact unique cell/regulon sets, finite values, nonempty regulons, target
weights, motif evidence and stage/resource/source hashes. It neither reruns
analysis nor creates aligned exports. Preserve column order and explicitly reorder
by cell key when consuming activity. For historical artifacts use
`--producer-script original_run.py` to verify their original producer hash;
this does not assert that a historical run used the new orchestration or baseline.

Run `python scripts/test_workflow.py` for isolated orchestration/rejection tests.
These use miniature synthetic fixtures and fake subprocess outputs, not biological
inference. A real previously validated pilot plus read-only acceptance covers
numerical execution when official commands and computational behavior are unchanged.
