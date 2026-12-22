---
name: render-umap
description: 从已有坐标绘制带方向箭头的分类 UMAP，等比例保留细胞位置、顺序色板和图例。适用于已有二维嵌入和明确分类的散点图。不能生成新坐标、筛除离群点或推断分群。
---

# 分类 UMAP

适用于已有二维嵌入和明确分类的散点图。不能生成新坐标、筛除离群点或推断分群。 保留项目原始标签、证据等级和历史文件。使用已经核实的输入，不在绘图中改变统计母群。

每个细胞一行，提供唯一的 obs_name、有限数值 x 和 y、分类 group。先按唯一键核实来源、成员、类别和颜色。坐标原样使用，seed 仅决定覆盖顺序，默认 0。point_size 是点面积参数，默认 4 平方磅。span 为长轴绘图区的参考英寸数，默认 5.9。导出时只对散点层栅格化。对照 JSON 中按标识排序的坐标及类别摘要、各组计数和等比例检查。

## 运行和验收

用 UTF-8 CSV 或 TSV 及 JSON 配置。参见[合成示例](assets/example.tsv)和[配置](assets/example.json)。columns 支持将标准字段名映射为文件列名。分类键保留前导零，顺序默认按首次出现。group_order 必须完整且唯一。palette 以类别为键，颜色使用互异的 #RRGGBB。超过 12 类时提供显式色板。同系列图使用完整色板，按名称取色。

title 默认为空，dpi 默认为 240，wrap 控制长标签换行。font_family 默认 Liberation Sans，中文可用 Droid Sans Fallback。请使用含所需字形的本地 TrueType 字体。Python 3.10 以上，详见 [requirements.txt](requirements.txt)。默认只生成 PNG，要求 PDF 时设置 formats 为 ["png","pdf"]。自动检查 PDF 需要在 PATH 中提供 Poppler 的 pdffonts、pdftotext、pdftoppm。

```bash
skill="${CODEX_HOME:-$HOME/.codex}/skills/render-umap"
python3 -IB "$skill/scripts/render.py" --input "$skill/assets/example.tsv" --config "$skill/assets/example.json" --out results/render-umap/demo
python3 -IB "$skill/tests/test_render.py"
```

使用新的输出前缀。检查同名 JSON 的参数、哈希、颜色、标签和数据摘要。程序核对文字边界、PNG 解码、PDF 字体嵌入、文字提取和页面渲染。交付前目检 PNG 与 PDF，检查缩放后的长标签、图例和颜色。结构检查不代表已在编辑软件中操作。来源及许可说明见 [origin.json](references/origin.json)。

## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
