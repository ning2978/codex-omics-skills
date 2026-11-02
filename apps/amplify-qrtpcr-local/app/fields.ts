export type Field = {
  key: string;
  label: string;
  type?: "area" | "number";
  options?: string[];
};
export const oneStepFields: Field[] = [
  {
    key: "inputDilution",
    label: "实际 RNA 稀释倍数（未稀释填 1）",
    type: "number",
  },
  {
    key: "templateVolume",
    label: "实际每孔 RNA 体积 µL（本方法建议 2）",
    type: "number",
  },
  { key: "gdna", label: "去基因组 DNA 处理情况 / 酶批号" },
  { key: "inputNote", label: "稀释操作时间、配制体积与上样备注", type: "area" },
];
export const infoFields: Field[] = [
  { key: "name", label: "实验名称" },
  { key: "date", label: "实验日期 · 可填未知" },
  { key: "operator", label: "操作者" },
  { key: "project", label: "项目 / 课题" },
  { key: "note", label: "实验目的与补录依据", type: "area" },
];
export const sampleFields: Field[] = [
  { key: "name", label: "样本名称" },
  { key: "source", label: "来源 / 细胞 / 组织" },
  { key: "group", label: "实验组" },
  { key: "bio", label: "生物学重复编号" },
  { key: "starting", label: "起始量及单位" },
  { key: "collected", label: "采样日期与时间" },
  { key: "kit", label: "抽提试剂盒 / 方法" },
  { key: "lot", label: "厂家 / 货号 / 批号" },
  { key: "time", label: "实际操作时间" },
  { key: "elution", label: "洗脱体积 µL", type: "number" },
  { key: "storage", label: "保存温度 / 冰箱 / 盒 / 位置" },
  {
    key: "extraction",
    label: "实际抽提步骤 · 含时间、温度、离心条件",
    type: "area",
  },
  { key: "exception", label: "异常与处理", type: "area" },
];
export const qcFields: Field[] = [
  { key: "concentration", label: "RNA 浓度", type: "number" },
  { key: "unit", label: "浓度单位", options: ["ng/µL", "µg/µL", "µg/mL"] },
  { key: "ratio280", label: "A260 / A280", type: "number" },
  { key: "ratio230", label: "A260 / A230", type: "number" },
  { key: "rin", label: "完整性指标 / RIN（可选）" },
  { key: "qcInstrument", label: "检测仪器 / 检测时间" },
  {
    key: "qcDecision",
    label: "质检判断",
    options: ["可继续", "需复测", "不合格", "未判定"],
  },
  { key: "qcNote", label: "判断依据与备注", type: "area" },
];
export const rtFields: Field[] = [
  { key: "name", label: "cDNA / 反应名称" },
  { key: "type", label: "反应类型", options: ["逆转录", "无逆转录"] },
  { key: "kit", label: "逆转录试剂盒 / 厂家 / 货号" },
  { key: "lot", label: "试剂批号" },
  { key: "mass", label: "目标 RNA 投入量 ng", type: "number" },
  { key: "total", label: "反应总体积 µL", type: "number" },
  { key: "other", label: "除 RNA 和水以外组分合计 µL", type: "number" },
  { key: "rnaVolume", label: "实际 RNA 体积 µL", type: "number" },
  { key: "waterVolume", label: "实际补水量 µL", type: "number" },
  { key: "gdna", label: "去基因组 DNA 处理 · 方法或未处理" },
  { key: "time", label: "实际操作时间" },
  { key: "program", label: "实际温控程序", type: "area" },
  { key: "dilution", label: "cDNA 稀释倍数（未稀释填 1）", type: "number" },
  { key: "storage", label: "cDNA 保存温度与位置" },
  { key: "note", label: "实际组分 / 异常与处理", type: "area" },
];
export const primerFields: Field[] = [
  { key: "name", label: "靶基因名称" },
  { key: "type", label: "用途", options: ["靶基因", "内参"] },
  { key: "forward", label: "正向引物 5′ → 3′" },
  { key: "reverse", label: "反向引物 5′ → 3′" },
  { key: "stock", label: "储液浓度与单位" },
  { key: "working", label: "工作浓度与单位" },
  { key: "lot", label: "供应商 / 批号" },
  { key: "note", label: "扩增子长度 / 效率 / 备注" },
];
export const runFields: Field[] = [
  { key: "passiveReference", label: "被动参比染料", options: ["ROX", "None"] },
  { key: "instrument", label: "仪器型号 / 编号" },
  {
    key: "detection",
    label: "检测方式",
    options: ["SYBR Green", "探针法", "其他"],
  },
  { key: "time", label: "上机日期与时间" },
  { key: "operator", label: "上机操作者" },
  { key: "kit", label: "qPCR 试剂 / 厂家 / 货号 / 批号" },
  { key: "volume", label: "上机反应体积 µL", type: "number" },
  {
    key: "program",
    label: "实际循环程序 · 温度 / 时间 / 循环数",
    type: "area",
  },
  { key: "melt", label: "熔解曲线程序 / 不适用原因", type: "area" },
  { key: "threshold", label: "基线 / 阈值 / 软件版本" },
  { key: "note", label: "运行异常与备注", type: "area" },
];
export const methodFields: Field[] = [
  { key: "name", label: "方法名称" },
  { key: "version", label: "方法版本" },
  { key: "ratio280Min", label: "A260/A280 下限（可选）", type: "number" },
  { key: "ratio280Max", label: "A260/A280 上限（可选）", type: "number" },
  { key: "ratio230Min", label: "A260/A230 下限（可选）", type: "number" },
  { key: "loss", label: "混合液额外损耗 %", type: "number" },
  { key: "extraction", label: "抽提参考方法", type: "area" },
  { key: "rtProgram", label: "逆转录参考程序", type: "area" },
  { key: "qpcrProgram", label: "qPCR 参考程序", type: "area" },
];
