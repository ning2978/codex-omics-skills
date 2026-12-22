---
name: render-rcn-enrichment-heatmap
description: 绘制 RCN × 邻居表型的富集倍数热图，可直接使用 O/E 长表，或从固定空间邻域分配和逐中心计数计算同 ROI 背景的 observed/expected。适用于全体、非上皮或指定表型贡献池。基因表达和通路富集图另用对应绘图工具。
---

# RCN 邻居富集热图

先按项目规则确认队列、完整分配 namespace、表型来源、证据等级、距离和贡献池。每张图只用一套固定分区。比较不同 K 时按成员重叠解释。记录来源及排除规则，保留 candidate 和 review。只作描述性空间分析。

## 调用

使用 Python 3.10+，需要 pandas、numpy、matplotlib、Pillow，Parquet 另需 pyarrow。使用独立的空输出目录。

```bash
s="${CODEX_HOME:-$HOME/.codex}/skills/render-rcn-enrichment-heatmap"
python -B "$s/scripts/render.py" --input "$s/assets/counts.csv" \
  --assignments "$s/assets/assignments.csv" --config "$s/assets/example.json" --out results/oe_example
python -B "$s/scripts/render.py" --input results/oe_example/enrichment.csv \
  --config "$s/assets/example.json" --out results/oe_redraw
python -B "$s/tests/test_render.py"
```

## 数据与计算

输入支持 UTF-8 CSV、TSV 和 Parquet。参考 assets 中的合成数据。

- 已有长表省略 --assignments。region、assignment、cell、centers、percent、oe 分别是分区简称、完整成员标签、表型、分区中心数、中心百分数（0–100）、原始倍数。每个分区与表型组合一行。缺失倍数写 NA，保留真实零。可另给 O、E 两列比例总和做核验。若提供 total 则核对百分数。换贡献池需返回逐中心计数重算。
- 计算模式的两表都需唯一 obs_name、sample_roi 和相同的完整细胞集合，包含仅可贡献邻居的细胞。计数表用 phenotype 指定自身贡献表型列，空值表示不贡献。features 列出全部表型对应的计数列，须已在同 ROI 内按固定半径排除自身。确认上游空间计数来源，汇总计数仅能检测超过背景上限等异常。分配表以完整 namespace 为列名，值为相同 namespace 加双冒号和 RCN 数字，未分配行写 unassigned。其他命名先显式映射并保存原标签。
- 可用 pool 指定 features 中的有序贡献子集，例如非上皮列表。固定中心和分区，同时限制邻居和同 ROI 背景，背景仅在中心属于该池时扣除自身。每个有效中心先计算邻居比例和背景比例，分区内分别相加后相除。零有效邻居中心不进入比例计算，保留 centers，另列 valid_centers。背景总和为零显示 NA。percent 以输入全体行为分母。

## 呈现与验收

JSON 必填 namespace。labels 可将完整成员标签映射为简称，order 指定完整行序。列序由 pool、features 或长表首次出现顺序决定。title 和 context 控制顶部文字。limit 控制 log₂(O/E) 对称色阶，默认 3，colors 可指定发散色板。蓝色为低于背景，白色为 1×，红色为富集，灰色为 NA。格内保留未截断的倍数。默认 220 dpi。

核对 enrichment.csv、validation.json、heatmap.png，包括来源散列、行列、中心数、背景及标签遮挡。仅在请求 PDF 时使用 formats 为 ["png","pdf"]，逐图用 pdffonts、pdftotext 和 pdftoppm 核验嵌入字体、标题与图例文本和版式。按项目规则登记图件。

## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
