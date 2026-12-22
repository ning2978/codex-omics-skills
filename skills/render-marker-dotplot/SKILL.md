---
name: render-marker-dotplot
description: 使用已验证的缩放表达和阳性百分比绘制 SC09 风格紫色气泡图，附亚群与基因分块色条。仅在选择这种展示版式时使用。scRNA、Xenium 和 CODEX 的统计、证据和可测性规则继续由各自的流程管理。需要原始统计时先完成对应流程。
---

# 紫色 Marker DotPlot

仅在选择这种展示版式时使用。scRNA、Xenium 和 CODEX 的统计、证据和可测性规则继续由各自的流程管理。需要原始统计时先完成对应流程。 保留项目原始标签、证据等级和历史文件。使用已经核实的输入，不在绘图中改变统计母群。

使用完整的 gene × group 长表，每个组合仅一行。gene 为标记名，group 为展示亚群，program 为连续基因块，value 为已验证的有限表达值。按原分析检查成员、标签、证据和测量范围。保留缺测状态并报告，不能补零。绘图程序拒绝缺失组合，不重新缩放或聚类。

gene_order 从上往下，group_order 从左往右。program_palette 按程序名称映射色值。limits 只控制显示范围，须覆盖所有值，默认以零为中心对称取值。gradient 接受十六进制色值列表，value_label 表示统计量。column_width 和 row_height 使用英寸。配套图共用输入表、顺序、limits 和两份色板。核对 JSON 的 matrix、program_order 以及图中注释条。

另需 percent 列，以 0 至 100 表示表达百分比。圆的面积参数与比例成正比，零值留空。max_diameter 默认 14 磅，必须小于单格尺寸。可用 columns 映射 Seurat 导出字段，例如 {"gene":"features.plot","group":"id","value":"avg.exp.scaled","percent":"pct.exp"}，另按基因补齐 program 列。

## 运行和验收

用 UTF-8 CSV 或 TSV 及 JSON 配置。参见[合成示例](assets/example.tsv)和[配置](assets/example.json)。columns 支持将标准字段名映射为文件列名。分类键保留前导零，顺序默认按首次出现。group_order 必须完整且唯一。palette 以类别为键，颜色使用互异的 #RRGGBB。超过 12 类时提供显式色板。同系列图使用完整色板，按名称取色。

title 默认为空，dpi 默认为 240，wrap 控制长标签换行。font_family 默认 Liberation Sans，中文可用 Droid Sans Fallback。请使用含所需字形的本地 TrueType 字体。Python 3.10 以上，详见 [requirements.txt](requirements.txt)。默认只生成 PNG，要求 PDF 时设置 formats 为 ["png","pdf"]。自动检查 PDF 需要在 PATH 中提供 Poppler 的 pdffonts、pdftotext、pdftoppm。

```bash
skill="${CODEX_HOME:-$HOME/.codex}/skills/render-marker-dotplot"
python3 -IB "$skill/scripts/render.py" --input "$skill/assets/example.tsv" --config "$skill/assets/example.json" --out results/render-marker-dotplot/demo
python3 -IB "$skill/tests/test_render.py"
```

使用新的输出前缀。检查同名 JSON 的参数、哈希、颜色、标签和数据摘要。程序核对文字边界、PNG 解码、PDF 字体嵌入、文字提取和页面渲染。交付前目检 PNG 与 PDF，检查缩放后的长标签、图例和颜色。结构检查不代表已在编辑软件中操作。来源及许可说明见 [origin.json](references/origin.json)。

## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
Use measured, traceable naming markers for presentation. Verify aliases and coverage. Reserve competing programs and generic states for review. For merged labels recompute statistics from member cells before scaling.
