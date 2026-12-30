# Codex Omics Skills

59 个可复用 Codex skills，覆盖单细胞 RNA-seq、Visium、Visium HD、Xenium、
CODEX/IMC、DotPlot，以及环境、运行时和发表级质量控制。发布副本按本地最新
方法与证据契约更新；项目专用路径、队列示例和运行结果不随包发布。

Reusable skills for single-cell and spatial omics, with portable scripts,
shared resources, explicit evidence contracts and synthetic regression tests.

**源码公开，仅限非商业使用。** 允许非商业修改和免费再分发，商业使用须事先另获书面授权。详见 [CellWeft 非商业许可协议 1.0](LICENSE)。

## 本地实验应用

[Amplify · qRT-PCR 本地实验工作台](apps/amplify-qrtpcr-local/README.md) 覆盖 RNA 抽提到 Ct 登记，支持 96 孔批量选孔、配液计算、附件及备份。每位使用者在自己的电脑独立运行，数据保存在本机。Windows 安装 Node.js 24 后可双击应用目录中的 `start-local.cmd` 启动。

## 技能目录

从 [`f396e90`](https://github.com/ning2978/codex-omics-skills/commit/f396e9016c6236f15be69241564b8a7a974d2a6d) 的 44 项更新至 [`8688e75`](https://github.com/ning2978/codex-omics-skills/commit/8688e758f604561fffe9956f11cc6d5d5f4b42d2) 的 **59 项**，其中 **新增 15 项、修订 6 项、沿用 38 项**。[查看版本差异](https://github.com/ning2978/codex-omics-skills/compare/f396e90...8688e75)

点击技能名称查看使用说明。按名称安装时，安装器会根据 [`catalog.json`](catalog.json) 自动解析依赖。

- [环境管理与分析规范（5）](#环境管理与分析规范)
- [单细胞分析（14）](#单细胞分析)
- [空间转录组通用分析（7）](#空间转录组通用分析)
- [Visium 与 Visium HD（10）](#visium-与-visium-hd)
- [Xenium（11）](#xenium)
- [CODEX 与空间蛋白组（2）](#codex-与空间蛋白组)
- [科研绘图（10）](#科研绘图)
- [六项修订说明](#六项修订说明)
- [安装](#安装)

同时包含 `_shared/dotplot`、`_shared/spatial`、各 skill 的脚本、参考文档和
合成数据测试。不包含患者数据、项目 annotation registry、结果、日志、缓存、
服务器绝对路径或项目专用绘图 skill。历史 Git 提交保留。

路由入口为 `skills-taxonomy`。
选择最小相关 skill，并在实际需要时加载其资源；安装依赖不意味着自动运行分析。

### 环境管理与分析规范

| 技能 | 功能 | 状态 |
|---|---|---|
| [`skills-taxonomy`](skills/_meta/skills-taxonomy/SKILL.md) | 技能分类与工作流路由 | 修订 |
| [`environment-installation-policy`](skills/_meta/environment-installation-policy/SKILL.md) | 环境安装规范 | 沿用 |
| [`omics-environment-setup`](skills/_meta/omics-environment-setup/SKILL.md) | 组学分析环境部署 | 沿用 |
| [`omics-analysis-runtime-preflight`](skills/_meta/omics-analysis-runtime-preflight/SKILL.md) | 分析运行前检查 | 沿用 |
| [`publication-grade-omics-analysis`](skills/publication-grade-omics-analysis/SKILL.md) | 发表级分析质量控制 | 沿用 |

### 单细胞分析

| 技能 | 功能 | 状态 |
|---|---|---|
| [`workflow-sc-analysis`](skills/single-cell/workflow/workflow-sc-analysis/SKILL.md) | 单细胞完整分析流程 | 沿用 |
| [`sc-preprocessing-qc`](skills/single-cell/python/sc-preprocessing-qc/SKILL.md) | 预处理与质量控制 | 沿用 |
| [`sc-integration-clustering`](skills/single-cell/python/sc-integration-clustering/SKILL.md) | 整合、降维与聚类 | 沿用 |
| [`sc-marker-annotation`](skills/single-cell/python/sc-marker-annotation/SKILL.md) | Marker 筛选与细胞注释 | 修订 |
| [`sc-subcluster-analysis`](skills/single-cell/python/sc-subcluster-analysis/SKILL.md) | 亚群聚类与迭代审核 | 修订 |
| [`t-cell-annotation`](skills/t-cell-annotation/SKILL.md) | T 细胞精细注释 | 新增 |
| [`sc-sample-level-comparison`](skills/single-cell/python/sc-sample-level-comparison/SKILL.md) | 样本水平组间比较 | 沿用 |
| [`sc-cell-communication`](skills/single-cell/python/sc-cell-communication/SKILL.md) | 细胞通讯分析 | 沿用 |
| [`sc-multiomics-tcr-vdj-analysis`](skills/single-cell/python/sc-multiomics-tcr-vdj-analysis/SKILL.md) | TCR/VDJ 多组学分析 | 沿用 |
| [`sc-pyscenic-regulon-analysis`](skills/single-cell/python/sc-pyscenic-regulon-analysis/SKILL.md) | 转录调控网络分析 | 修订 |
| [`sc-velocity-paga-cellrank-analysis`](skills/single-cell/python/sc-velocity-paga-cellrank-analysis/SKILL.md) | RNA velocity 与细胞命运 | 沿用 |
| [`sc-r-monocle2-analysis`](skills/single-cell/r/sc-r-monocle2-analysis/SKILL.md) | Monocle2 拟时序 | 沿用 |
| [`sc-sctenifoldknk`](skills/single-cell/r/sc-sctenifoldknk/SKILL.md) | 虚拟基因敲除 | 新增 |
| [`h5ad-to-r-bridge`](skills/single-cell/shared/h5ad-to-r-bridge/SKILL.md) | Python 与 R 数据转换 | 沿用 |

### 空间转录组通用分析

| 技能 | 功能 | 状态 |
|---|---|---|
| [`workflow-st-analysis`](skills/spatial/shared/workflow-st-analysis/SKILL.md) | 空间转录组完整流程 | 沿用 |
| [`st-data-preparation`](skills/spatial/low-resolution/visium-spot/st-data-preparation/SKILL.md) | 空间数据准备 | 沿用 |
| [`algorithm-cellcharter`](skills/spatial/shared/algorithm-cellcharter/SKILL.md) | 空间生态位识别 | 沿用 |
| [`algorithm-commot`](skills/spatial/shared/algorithm-commot/SKILL.md) | 空间细胞通讯 | 沿用 |
| [`spatial-null-model`](skills/spatial/shared/spatial-null-model/SKILL.md) | 空间零模型与置换检验 | 沿用 |
| [`squidpy-spatial-image-features`](skills/spatial/shared/squidpy-spatial-image-features/SKILL.md) | 空间图像特征 | 沿用 |
| [`stlearn-spatial-trajectory`](skills/spatial/low-resolution/visium-spot/stlearn-spatial-trajectory/SKILL.md) | 空间轨迹分析 | 沿用 |

### Visium 与 Visium HD

| 技能 | 功能 | 状态 |
|---|---|---|
| [`workflow-deconvolution-run`](skills/spatial/shared/workflow-deconvolution-run/SKILL.md) | 解卷积分析流程 | 沿用 |
| [`algorithm-cell2location`](skills/spatial/low-resolution/visium-spot/algorithm-cell2location/SKILL.md) | Cell2location | 沿用 |
| [`algorithm-rctd`](skills/spatial/low-resolution/visium-spot/algorithm-rctd/SKILL.md) | RCTD | 沿用 |
| [`algorithm-tangram`](skills/spatial/shared/algorithm-tangram/SKILL.md) | Tangram | 沿用 |
| [`cell2location-result-visualization`](skills/spatial/low-resolution/visium-spot/cell2location-result-visualization/SKILL.md) | 解卷积结果可视化 | 沿用 |
| [`visium-spot-niche-annotation`](skills/spatial/low-resolution/visium-spot/visium-spot-niche-annotation/SKILL.md) | Spot 生态位注释 | 沿用 |
| [`visium-spot-squidpy-proximity`](skills/spatial/low-resolution/visium-spot/visium-spot-squidpy-proximity/SKILL.md) | 空间邻近分析 | 沿用 |
| [`visiumhd-qc-analysis`](skills/spatial/high-resolution/visium-hd/visiumhd-qc-analysis/SKILL.md) | Visium HD 质量控制 | 沿用 |
| [`visiumhd-spatial-domain-neighborhood`](skills/spatial/high-resolution/visium-hd/visiumhd-spatial-domain-neighborhood/SKILL.md) | 空间结构域与邻域 | 沿用 |
| [`visiumhd-cellcharter-visualization`](skills/spatial/high-resolution/visium-hd/visiumhd-cellcharter-visualization/SKILL.md) | CellCharter 可视化 | 沿用 |

### Xenium

| 技能 | 功能 | 状态 |
|---|---|---|
| [`xenium-roi-h5ad-qc-segmentation`](skills/spatial/high-resolution/xenium/xenium-roi-h5ad-qc-segmentation/SKILL.md) | ROI 数据与分割质控 | 沿用 |
| [`xenium-roi-dapi-overlays`](skills/spatial/high-resolution/xenium/xenium-roi-dapi-overlays/SKILL.md) | DAPI 图像叠加 | 沿用 |
| [`xenium-segmentation-new`](skills/spatial/high-resolution/xenium/xenium-segmentation-new/SKILL.md) | 细胞分割 | 沿用 |
| [`xenium-resegmentation`](skills/spatial/high-resolution/xenium/xenium-resegmentation/SKILL.md) | 重新分割 | 沿用 |
| [`xenium-scrna-label-transfer`](skills/spatial/high-resolution/xenium/xenium-scrna-label-transfer/SKILL.md) | 单细胞标签迁移 | 沿用 |
| [`xenium-scimap-neighborhood-analysis`](skills/spatial/high-resolution/xenium/xenium-scimap-neighborhood-analysis/SKILL.md) | 空间邻域与 RCN 分析 | 沿用 |
| [`xenium-rcn-anchor-nearest-cell-analysis`](skills/spatial/high-resolution/xenium/xenium-rcn-anchor-nearest-cell-analysis/SKILL.md) | 锚点最近邻分析 | 沿用 |
| [`xenium-tumor-boundary`](skills/spatial/high-resolution/xenium/xenium-tumor-boundary/SKILL.md) | 肿瘤边界与空间分区 | 新增 |
| [`xenium-foreign-gene-mask`](skills/xenium-foreign-gene-mask/SKILL.md) | 外源基因信号屏蔽 | 新增 |
| [`xenium-explorer-package`](skills/xenium-explorer-package/SKILL.md) | Explorer 数据包制作 | 新增 |
| [`xenium-explorer-cell-groups`](skills/xenium-explorer-cell-groups/SKILL.md) | Explorer 细胞分组导出 | 新增 |

### CODEX 与空间蛋白组

| 技能 | 功能 | 状态 |
|---|---|---|
| [`codex-protein-clustering`](skills/codex-protein-clustering/SKILL.md) | 蛋白表达聚类与注释 | 新增 |
| [`codex-imc-neighborhood-analysis`](skills/spatial/high-resolution/codex-imc/codex-imc-neighborhood-analysis/SKILL.md) | 空间蛋白组邻域分析 | 沿用 |

### 科研绘图

| 技能 | 功能 | 状态 |
|---|---|---|
| [`render-scrna-dotplot`](skills/render-scrna-dotplot/SKILL.md) | scRNA DotPlot | 修订 |
| [`render-xenium-dotplot`](skills/render-xenium-dotplot/SKILL.md) | Xenium DotPlot | 修订 |
| [`render-codex-dotplot`](skills/render-codex-dotplot/SKILL.md) | CODEX DotPlot | 新增 |
| [`render-marker-dotplot`](skills/render-marker-dotplot/SKILL.md) | 通用 Marker DotPlot | 新增 |
| [`render-umap`](skills/render-umap/SKILL.md) | UMAP | 新增 |
| [`render-expression-heatmap`](skills/render-expression-heatmap/SKILL.md) | 表达热图 | 新增 |
| [`render-enrichment`](skills/render-enrichment/SKILL.md) | 富集分析图 | 新增 |
| [`render-rcn-enrichment-heatmap`](skills/render-rcn-enrichment-heatmap/SKILL.md) | RCN 富集热图 | 新增 |
| [`render-connected-stacked-bar`](skills/render-connected-stacked-bar/SKILL.md) | 连线堆叠柱状图 | 新增 |
| [`render-velocity-streamlines`](skills/render-velocity-streamlines/SKILL.md) | RNA velocity 流线图 | 新增 |

### 六项修订说明

- **`skills-taxonomy`** 补齐 15 项新增技能的路由，涵盖蛋白聚类、细胞注释、空间数据导出和绘图等任务。
- **`sc-marker-annotation`** 先结合表达强度、检出率、同细胞共表达和生物学重复判断内源身份，再分别记录亚型、功能状态和混合信号。
- **`sc-subcluster-analysis`** 在亚群复审中保留候选、待复核等证据等级。仅凭双阳性不能排除细胞。
- **`sc-pyscenic-regulon-analysis`** 提供 GRNBoost2 → cisTarget → AUCell 全流程运行与验收脚本，区分全量推断、抽样技术测试和既有结果只读验收。
- **`render-scrna-dotplot`** 和 **`render-xenium-dotplot`** 统一核对命名 marker 的来源、别名和覆盖率。合并标签后按成员细胞重算统计量再缩放。导出时检查图例、裁切和重叠，交付 PDF 时还需核验嵌入字体和可编辑文字。

## 安装

```bash
git clone https://github.com/ning2978/codex-omics-skills.git
cd codex-omics-skills
python scripts/install_skills.py --dry-run
python scripts/install_skills.py
```

默认目标为 `${CODEX_HOME}/skills`；未设置时为 `~/.codex/skills`。
用 `--target /path/to/skills` 指定其他位置。保留原目录层级，不要把叶节点扁平化。

```bash
python scripts/install_skills.py --name render-scrna-dotplot
python scripts/install_skills.py --name sc-subcluster-analysis
python scripts/install_skills.py --category spatial
python scripts/install_skills.py --list
python scripts/install_skills.py --force
```

按名称、分类或全量安装均递归包含 catalog 声明的 skill 依赖和共享资源。
安装器在本次复制的每个技能和共享资源目录中附上 `CELLWEFT-LICENSE.txt`。
[`dependencies.json`](dependencies.json) 声明资源所有者、代码依赖和必要路由叶节点；
条件性方法建议不一律视为依赖。taxonomy 安装包含完整路由集合。`--name` 可重复，
与 `--category` 同时使用时先取交集，再展开依赖。

目标目录已存在时默认跳过并返回 1，包括共享资源目录；不会悄悄覆盖本机修改。
更新时显式 `--force` 覆盖同名文件，但不删除无关文件。安装到已有旧版目录时，
历史额外文件也保留；需要精确发布文件集时安装到新目录。`--dry-run` 不写入文件；
名称或分类无匹配时返回 2。

## 新手入口：先部署分析环境

首次使用可让 Codex「使用 `$omics-environment-setup`，检查我的电脑并部署
Python 单细胞和 R/Seurat 基础环境」。支持 Linux x86_64 和 Apple Silicon
macOS；Windows 请在 WSL2 内操作。macOS 原生验收目前待运行，不能视为 PASS。

```bash
python3 skills/_meta/omics-environment-setup/scripts/setup.py plan \
  --profile both --report-dir "$HOME/omics-reports/plan-01"
python3 skills/_meta/omics-environment-setup/scripts/setup.py create \
  --profile both --bootstrap --install-dir "$HOME/omics-environments" \
  --report-dir "$HOME/omics-reports/create-01"
```

需要 Python 3.10+ 启动部署脚本；无需先安装 conda。`inspect`/`plan` 只检查并写
报告，`create` 可引导安装固定版本 Miniforge，并从平台锁定文件创建独立环境。
不会修改 shell 配置或升级原环境。使用报告中的准确解释器路径运行后续任务。
详见 [部署 skill](skills/_meta/omics-environment-setup/SKILL.md) 和
[本次验收](ENVIRONMENT_VALIDATION.md)。

**环境可用不等于已有完整分析 runner。** 基础环境覆盖 Scanpy、Seurat、桥接、
DotPlot 和 edgeR；没有新增完整 Seurat 分析 skill，也不保证全部 59 skills
的方法运行条件。scVI、cell2location、Monocle2 等仍需对应方法环境与 runtime-preflight。

## 运行依赖与可移植性

安装器只安装 skills 文件，不安装分析软件。使用实际任务已验证的 conda/pip
环境。Python 脚本按功能需要 NumPy、pandas、SciPy、AnnData/Scanpy、h5py、
PyYAML、Pillow、pyarrow、matplotlib、tifffile 或 Scirpy 等；R 工具需要各自
的 Seurat、edgeR、spacexr 等包。先使用 runtime-preflight 核实精确解释器和版本。

DotPlot 的 Rscript 路径及期望 R/Seurat/SeuratObject 版本由 run YAML 指定；
共享 R 渲染器通过安装树相对路径解析，不依赖符号链接。DotPlot 仍要求注释
registry/guide 一致、精确键连接、来源值和适用门槛校验。队列限制使用 typed
`cohort_gate`，旧的文字范围须提供明确配置映射；不再推断疾病代码。

只提供方法契约而未附实现的项目 QC、DAPI、Visium HD 或结果绘图入口，已明确
说明应使用经过验证的项目 runner。可选 `xenium_downstream` recluster guard
属于消费项目，不是本仓库依赖；其启用和豁免须遵守项目政策。

图形默认 PNG，不在底部添加解释、方法或 provenance。保留轴、图例和程序条。
单组 DotPlot 保留 native log1p mean、缺失 z-score 与 `Expression (unscaled)`
图例，并把未缩放说明写入结果记录和文档。

## 校验

无需分析依赖的发布检查：

```bash
python -B scripts/build_catalog.py --check
python -B scripts/validate_repo.py
python -B -m unittest discover -s scripts -p 'test_*.py' -v
```

覆盖 59 个 skill 的元数据、taxonomy、资源链接、Python 语法、确定性 catalog、
依赖闭包、可移植性和数据/缓存排除；安装测试在临时目录验证全量、单个 DotPlot、
分类、重复、显式覆盖和 dry-run。GitHub Actions 执行这些检查。

在具备对应分析依赖的环境中运行：

```bash
export PYTHONDONTWRITEBYTECODE=1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python -m unittest discover -s skills/_shared/dotplot/tests -v
python -m unittest discover -s skills/_shared/spatial/tests -v
python -m unittest discover -s skills/_meta/skills-taxonomy/scripts -v
python -m unittest discover -s skills/single-cell/workflow/workflow-sc-analysis/scripts -v
python -m unittest discover -s skills/single-cell/python/sc-multiomics-tcr-vdj-analysis/scripts -v
SC_BRIDGE_RSCRIPT=/path/to/Rscript python -m unittest discover -s skills/single-cell/shared/h5ad-to-r-bridge/scripts -v
/path/to/Rscript --vanilla skills/single-cell/python/sc-sample-level-comparison/scripts/edger_runtime_smoke.R
python skills/_shared/dotplot/tests/verify_style.py --rscript /path/to/Rscript --work-dir /path/to/new-test-output
```

最后一项合成测试当前使用 R 4.4.3、Seurat 5.5.1、SeuratObject 5.4.0；生产 run
使用自己的显式版本契约。可选 `--baseline /path/to/previous/render_scrna_dotplot.py`
增加新旧统计回归对照。不指定 baseline 时仍执行 Python–Seurat 数值一致性检查，
但不会声称完成历史版本对照。测试输出写在发布树之外。

本次发布的检查结果与未执行范围见 [VALIDATION.md](VALIDATION.md)。

## 非商业许可 / Noncommercial license

本仓库中权利人有权授权的原创代码、技能指令、模板、示例与文档采用
[CellWeft 非商业许可协议 1.0](LICENSE)（`LicenseRef-CellWeft-NC-1.0`）。

- 允许非商业学习、科研、教学、修改及免费分享原版或修改版。再分发时请保留版权与许可声明、附上许可全文、标明改动，延续非商业条件。
- 商业使用须事先另获相应权利人的书面授权，包括转售、用于收费课程或付费分析服务、商业软件集成和营利业务的内部生产流程。
- 独立完成的研究数据和论文不因使用本项目自动受此许可约束。第三方依赖、工具、教程、既有脚本、厂商文档、商标及数据集遵循各自条款。来源说明不构成再授权。
- 本次许可变更不追溯改变已按原许可取得的版本。此前版本的条款见[变更前的许可](https://github.com/ning2978/codex-omics-skills/blob/d69238af425cd61b2816766b03530e3fce2b2b8f/LICENSE)。

Original materials in this version are source-available for noncommercial use.
Modification and free redistribution are allowed under the [license](LICENSE).
Commercial use requires separate prior written permission. Third-party rights
and prior grants are unaffected.
