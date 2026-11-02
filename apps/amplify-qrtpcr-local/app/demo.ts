import { newExperiment, uid, type Experiment } from "./lab";
export function demoExperiment(): Experiment {
  const experiment = newExperiment();
  experiment.name = "演示数据 · 细胞处理后基因检测";
  experiment.demo = true;
  experiment.operator = "演示操作者";
  experiment.project = "操作练习";
  experiment.note =
    "仅用于功能演示，数值和条件均为虚构示例，不作为实验方法建议。";
  const rtRecipe = uid("MIX");
  const qpcrRecipe = uid("MIX");
  experiment.method = {
    ...experiment.method,
    name: "演示方法",
    ratio280Min: "1.8",
    ratio280Max: "2.1",
    ratio230Min: "1.8",
    recipes: [
      {
        id: rtRecipe,
        name: "演示 RT 20 µL",
        stage: "rt",
        total: "20",
        components: [
          { id: uid("C"), name: "演示 RT 试剂", volume: "4", shared: true },
          { id: uid("C"), name: "RNA", volume: "5", shared: false },
          { id: uid("C"), name: "水", volume: "11", shared: false },
        ],
      },
      {
        id: qpcrRecipe,
        name: "演示 qPCR 20 µL",
        stage: "qpcr",
        total: "20",
        components: [
          { id: uid("C"), name: "2× Mix", volume: "10", shared: true },
          { id: uid("C"), name: "引物组合", volume: "1", shared: true },
          { id: uid("C"), name: "水", volume: "7", shared: true },
          { id: uid("C"), name: "模板 / 对照", volume: "2", shared: false },
        ],
      },
    ],
  };
  const gene = { id: uid("GENE"), name: "GAPDH", type: "内参" };
  experiment.primers = [gene];
  for (let i = 0; i < 2; i++) {
    const sample = {
      id: uid("SAMPLE"),
      rnaId: uid("RNA"),
      name: `示例样本 ${i + 1}`,
      group: i ? "处理组" : "对照组",
      bio: "1",
      source: "演示细胞",
      starting: "示例 10⁶ 细胞",
      kit: "演示试剂盒",
      lot: "DEMO",
      time: "演示时间",
      elution: "30",
      extraction: "演示步骤记录，执行时填写真实条件。",
      concentration: "100",
      unit: "ng/µL",
      ratio280: "2.0",
      ratio230: "2.0",
      qcDecision: "可继续",
      storage: "演示冰箱 / A盒",
    };
    const reaction = {
      id: uid("CDNA"),
      name: `cDNA-${i + 1}`,
      sample: sample.id,
      type: "逆转录",
      mass: "500",
      total: "20",
      other: "4",
      rnaVolume: "5",
      waterVolume: "11",
      recipe: rtRecipe,
      program: "演示程序，需按实际试剂盒填写",
      gdna: "演示去 gDNA 处理",
      dilution: "5",
    };
    experiment.samples.push(sample);
    experiment.rt.push(reaction);
    for (let j = 0; j < 3; j++)
      experiment.wells[`${i ? "B" : "A"}${j + 1}`] = {
        cdna: reaction.id,
        gene: gene.id,
        role: "样本",
        repeat: String(j + 1),
        recipe: qpcrRecipe,
        ct: String(20 + i + j * 0.1),
        undetected: false,
        excluded: false,
        reason: "",
        note: "演示数据",
      };
  }
  experiment.wells.H12 = {
    cdna: "",
    gene: gene.id,
    role: "NTC",
    repeat: "1",
    recipe: qpcrRecipe,
    ct: "",
    undetected: true,
    excluded: false,
    reason: "",
    note: "演示 NTC",
  };
  experiment.run = {
    instrument: "演示仪器",
    detection: "SYBR Green",
    time: "演示时间",
    program: "演示循环程序",
    melt: "演示熔解曲线程序",
  };
  return experiment;
}
