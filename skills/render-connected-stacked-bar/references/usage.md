# 输入、布局和复核

命令参数为 `--input TABLE --config CONFIG.json --out NEW_PREFIX`，可另加 `--palette UMAP.json`。输入文件扩展名为 .tsv 时用制表符，否则用逗号。表头区分大小写。额外列不参加作图。输出为同前缀的 .png 或 .pdf 以及 .json，已有目标会报错。

## 用计数画比例

```json
{
  "columns": {"sample":"tissue","group":"celltype","value":"n"},
  "unit":"count","mode":"proportion","show_counts":true,
  "sample_order":["A","B"],"group_order":["Type 1","Type 2"],
  "sample_labels":{"A":"Treatment","B":"Control"},
  "palette":{"Type 1":"#186b76","Type 2":"#db8049"}
}
```

- 默认列为 sample、group、value。每对键只能有一行，所有组合须齐全。标签直接按字符串读入，保留前导零。样本和类别顺序默认按首次出现排列，指定顺序时须各自完整且无重复。确认展示需要后显式指定，输入排序变化才不会影响图形。
- `unit` 必填。count 是非负整数，每个样本总数应大于零。fraction 和 percent 分别要求每组之和为 1 和 100，换算为比例后绝对容差为 1e-8。只有舍入值时应取回原计数或更高精度结果。
- `mode` 默认 proportion，按每柱总数计算比例。输入已经是比例时保持原比例。数量图用 count，只有计数输入可用数量图或 `show_counts`。n 是该柱原始计数总和。用细胞数时，n 表示细胞数。
- `group_order` 为从上到下的堆叠和图例顺序。sample_labels 与 group_labels 只控制显示文本。字符串中的换行符可手动分行。`palette` 使用原始类别名到 #RRGGBB 的字典，也可通过 --palette 传同结构的 JSON。二选一。允许 UMAP 色板含额外类别，显示的颜色须齐全且互异。未提供时使用内置 12 色，更多类别须明确给出色板。
- `title` 默认空，`ylabel`、`legend_title` 支持自定义。wrap 默认每行 28 字符，横轴每行最多 18 字符。width、height 单位为英寸，省略时按标签估算。dpi 默认 300。bar_width 默认 0.7，范围 (0, 1)，连接带横向宽度随柱间距变化。ribbon_alpha 默认 0.4，范围 [0, 1]。每个类别连接对应柱段的上下端，零值处收拢，两端同为零时省略。
- 字体首选 font_family，默认 Liberation Sans。内置检查会尝试 DejaVu Sans、Droid Sans Fallback、Noto Sans CJK SC、WenQuanYi Zen Hei，缺字或重叠时停止。增加画布、调整 wrap 或选用本机有授权的 TrueType 字体后重新导出。
- formats 默认为 ["png"]，也接受 ["pdf"] 或 ["png","pdf"]。PDF 由同一图对象导出，使用 TrueType 文字。检查 PDF 时提取标题、轴名、刻度与图例，核验嵌入字体，再渲染查看，记录是否实际使用编辑器。JSON 包含实际参数、色板、版本、几何、输入与输出哈希。

## 设计来源

图形参考[新叶 MR01 教程](http://mp.weixin.qq.com/s?__biz=MzAxMDkxODM1Ng==&mid=2247539767&idx=1&sn=ed0c3b0eb2a8b4414a5d40d620605444&chksm=9b4b1c8cac3c959a35b8ad126017a21d4fbc9df217669ae381a97953cee39ca905c9daa14b22#rd)与用户确认的历史样图。[相关论文](https://doi.org/10.1038/s41467-022-31113-w)提供图形背景。新叶 0.8.0 的第三方声明未给出统一再分发许可。这里用 Matplotlib 的矩形与四边形独立实现，附带自行构造的数据，未打包教程、原脚本、参考图片或真实细胞表。
