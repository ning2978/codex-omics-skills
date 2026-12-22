---
name: render-connected-stacked-bar
description: 用已有组成表绘制竖向连线堆叠柱图（连带堆积图、MR01、connected stacked bars）。支持数量或百分比、继承 UMAP 色板、指定顺序、中文标签及可编辑文字 PDF。适用于比较多个组中同一组类别的构成，不用于推断迁移、转化或配对流量。
---

# 竖向连线堆叠柱图

使用本目录的独立 Python 程序。所需数据为每个横轴组与每个堆叠类别的汇总值。先确认分母、顺序、单位及零值含义，按项目约定解析数据来源与展示分组。项目配置和细胞数据留在项目目录。

1. 准备 UTF-8 CSV 或 TSV 长表，明确 `unit`。从完整成员统计时先核实分组，只有能确认无观测的组合可显式填 0。缺失或未测的组合应查清来源，渲染器不会补零。
2. 按[参数说明](references/usage.md)准备 JSON。参考 [模拟表](assets/example.tsv) 和 [数量图配置](assets/example.json)。沿用 UMAP 颜色时，按原始标签读入色板，明确指定从上到下的类别顺序。不得按行号匹配颜色。
3. 使用新输出前缀。常规交付只导出 PNG，要求 PDF 或图包时设 `formats` 为 `["png","pdf"]`。例中同时测试两种格式。默认无图下注释。
4. 对照同名 JSON 检查原始值、各柱分母、类别顺序、端点、颜色和输入哈希。检查成图与图例，按所在项目要求登记。连接带表示相邻柱同类别的构成差异，不能据此推断个体去向。

```bash
skill="${CODEX_HOME:-$HOME/.codex}/skills/render-connected-stacked-bar"
python3 -I -B "$skill/scripts/render.py" --input "$skill/assets/example.tsv" \
  --config "$skill/assets/example.json" --out results/connected_demo/counts
```

Python 3.10 以上，依赖见 [requirements.txt](requirements.txt)。用 `python3 -I -B "$skill/tests/test_render.py"` 运行行为测试。无需 MCP 或项目模块。来源、许可和环境说明见[参数说明](references/usage.md)。

## Export review

Keep a unique category-to-hex map across panels and check legends against plotted values. Inspect margins, cropping and overlaps. Keep methods outside the figure. For requested PDF or archive exports, preserve editable labels, embed fonts, extract expected text and inspect a rendered copy. Rasterize dense points only.
