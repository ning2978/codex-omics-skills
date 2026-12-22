# Compatibility and resources

Use conda and pip; do not substitute mamba/micromamba. From the skill directory:

```bash
conda create -n scenic python=3.10 pip
conda activate scenic
python -m pip install -r references/requirements.txt
python -m pip check
python -c "import pyscenic, ctxcore, arboreto, loompy, anndata, numba, pyarrow; print('imports OK')"
pyscenic grn --help
pyscenic ctx --help
pyscenic aucell --help
```

The [core pins](requirements.txt) reproduce the verified Python 3.10 / pySCENIC
0.12.1 compatibility baseline, not every platform's complete lockfile. Export
`conda env export` and `python -m pip freeze` into the analysis directory after
installation. NumPy 1.23.5 retains aliases used by this pySCENIC release; the
paired Dask/distributed versions avoid newer execution incompatibilities.
Changing these dependencies needs a new real technical pilot. No GPU is required.

Choose species-specific symbol-based TFs, matching genome/region gene ranking
Feather v2 databases (`genes_vs_motifs.rankings.feather`, motifs index), and motif
annotations from the same motif collection. Record download URL, release,
assembly and provider checksum in project provenance; verify provider checksums
before use. The runner computes SHA256 itself, audits gene and motif overlap and
rejects zero overlap. Review partial coverage before launching expensive runs;
nonzero overlap cannot detect every wrong assembly or closely related species.

Official references: [pySCENIC](https://pyscenic.readthedocs.io/en/latest/),
[CLI implementation](https://github.com/aertslab/pySCENIC/tree/0.12.1/src/pyscenic/cli),
[cisTarget resources](https://resources.aertslab.org/cistarget/).
