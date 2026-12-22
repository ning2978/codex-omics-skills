---
name: render-enrichment
description: 将已有通路结果按组别和数据库绘成横向条形图，显示命中基因数及校正后显著性。适用于已有 FDR 和命中数的 ORA 等通路结果。不得把未校正 P 值当 FDR、推断激活状态或重新计算富集。
---

# 分组 GO / KEGG 富集图

适用于已有 FDR 和命中数的 ORA 等通路结果。不得把未校正 P 值当 FDR、推断激活状态或重新计算富集。 保留项目原始标签、证据等级和历史文件。使用已经核实的输入，不在绘图中改变统计母群。

每个 group、database、term 组合一行。其余必需字段为 pvalue、fdr、count、direction、correction。明确原始方向和多重校正范围，组名要能识别比较和截取规模。按库保留版本、背景基因及富集来源记录。一个面板只能有一个方向和校正口径。count 是非负整数命中数，按原值展示。

database_order 和 palette 均按数据库名设置。每个面板按 fdr、pvalue 和 term 升序稳定排序。可配置 threshold 严格小于筛选和 top_n 截取，默认展示全部输入。FDR 为零须明确提供 zero_floor 作为绘图下界，保留原值和 floored 标记。横轴取 −log₁₀(FDR)，所有面板共用范围。panel_width 设定最小面板宽度，单位英寸。检查 display 和 axis_ticks，核实命中数、方向、校正范围与并列项。

## 运行和验收

用 UTF-8 CSV 或 TSV 及 JSON 配置。参见[合成示例](assets/example.tsv)和[配置](assets/example.json)。columns 支持将标准字段名映射为文件列名。分类键保留前导零，顺序默认按首次出现。group_order 必须完整且唯一。palette 以数据库为键，颜色使用互异的 #RRGGBB。超过 12 类时提供显式色板。同系列图使用完整色板，按名称取色。

title 默认为空，dpi 默认为 240，wrap 控制长标签换行。font_family 默认 Liberation Sans，中文可用 Droid Sans Fallback。请使用含所需字形的本地 TrueType 字体。Python 3.10 以上，详见 [requirements.txt](requirements.txt)。默认只生成 PNG，要求 PDF 时设置 formats 为 ["png","pdf"]。自动检查 PDF 需要在 PATH 中提供 Poppler 的 pdffonts、pdftotext、pdftoppm。

```bash
skill="${CODEX_HOME:-$HOME/.codex}/skills/render-enrichment"
python3 -IB "$skill/scripts/render.py" --input "$skill/assets/example.tsv" --config "$skill/assets/example.json" --out results/render-enrichment/demo
python3 -IB "$skill/tests/test_render.py"
```

使用新的输出前缀。检查同名 JSON 的参数、哈希、颜色、标签和数据摘要。程序核对文字边界、PNG 解码、PDF 字体嵌入、文字提取和页面渲染。交付前目检 PNG 与 PDF，检查缩放后的长标签、图例和颜色。结构检查不代表已在编辑软件中操作。来源及许可说明见 [origin.json](references/origin.json)。

## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
