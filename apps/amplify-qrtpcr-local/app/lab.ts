import { z } from "zod";

export const stages = [
  "实验信息",
  "样本与抽提",
  "RNA 质检",
  "逆转录",
  "96 孔配板",
  "上机与 Ct",
] as const;
export type Row = Record<string, string> & { id: string };
export type Component = {
  id: string;
  name: string;
  volume: string;
  shared: boolean;
};
export type Recipe = {
  id: string;
  name: string;
  stage: "rt" | "qpcr";
  total: string;
  components: Component[];
};
export type Method = {
  runDefaults?: Record<string, string>;
  workflow?: "one-step" | "two-step";
  protocol?: string;
  name: string;
  version: string;
  extraction: string;
  rtProgram: string;
  qpcrProgram: string;
  ratio280Min: string;
  ratio280Max: string;
  ratio230Min: string;
  loss: string;
  recipes: Recipe[];
};
export type Well = {
  rna?: string;
  cdna: string;
  gene: string;
  role: string;
  repeat: string;
  recipe: string;
  ct: string;
  undetected: boolean;
  excluded: boolean;
  reason: string;
  note: string;
};
export type Audit = {
  at: string;
  actor: string;
  reason: string;
  changes: string[];
};
export type Experiment = {
  schema: 1;
  name: string;
  date: string;
  operator: string;
  project: string;
  note: string;
  demo: boolean;
  created: string;
  method: Method;
  samples: Row[];
  rt: Row[];
  primers: Row[];
  plateId: string;
  runId: string;
  wells: Record<string, Well>;
  run: Record<string, string>;
  complete: boolean[];
  review: boolean[];
  history: Audit[];
  sourceHistory?: Audit[];
};
export type RecordItem = {
  id: string;
  kind: "experiment" | "method";
  version: number;
  updated: string;
  data: Experiment | Method;
};
export const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const positions = Array.from(
  { length: 96 },
  (_, i) => `${"ABCDEFGH"[Math.floor(i / 12)]}${(i % 12) + 1}`,
);
export const blankWell = (): Well => ({
  rna: "",
  cdna: "",
  gene: "",
  role: "样本",
  repeat: "1",
  recipe: "",
  ct: "",
  undetected: false,
  excluded: false,
  reason: "",
  note: "",
});
export function assignWells(
  wells: Record<string, Well>,
  selected: string[],
  draft: Well,
) {
  const result = structuredClone(wells);
  const cdna = draft.role === "NTC" ? "" : draft.cdna;
  const rna = draft.role === "NTC" ? "" : draft.rna || "";
  const previousRepeats = Object.entries(wells)
    .filter(
      ([position, well]) =>
        !selected.includes(position) &&
        well.cdna === cdna &&
        (well.rna || "") === rna &&
        well.gene === draft.gene &&
        well.role === draft.role &&
        well.recipe === draft.recipe,
    )
    .map(([, well]) => Number(well.repeat) || 0);
  const start = Math.max(0, ...previousRepeats) + 1;
  positions
    .filter((position) => selected.includes(position))
    .forEach((position, index) => {
      result[position] = {
        ...draft,
        cdna,
        rna,
        repeat: String(start + index),
        ct: "",
        undetected: false,
        excluded: false,
        reason: "",
      };
    });
  return result;
}
export function defaultMethod(): Method {
  return {
    name: "通用方法 · 待配置",
    version: "1",
    extraction: "",
    rtProgram: "",
    qpcrProgram: "",
    ratio280Min: "",
    ratio280Max: "",
    ratio230Min: "",
    loss: "10",
    recipes: [],
  };
}
export function newExperiment(method: Method = defaultMethod()): Experiment {
  return {
    schema: 1,
    name: "未命名实验",
    date: today(),
    operator: "",
    project: "",
    note: "",
    demo: false,
    created: new Date().toISOString(),
    method: structuredClone(method),
    samples: [],
    rt: [],
    primers: [],
    plateId: uid("PLATE"),
    runId: uid("RUN"),
    wells: {},
    run: {},
    complete: Array(6).fill(false),
    review: Array(6).fill(false),
    history: [],
  };
}
export function cloneExperiment(source: Experiment): Experiment {
  const copy = structuredClone(source);
  const ids = new Map<string, string>();
  for (const row of [...copy.samples, ...copy.rt, ...copy.primers]) {
    const old = row.id;
    row.id = uid(old.split("-")[0]);
    ids.set(old, row.id);
    if (row.rnaId) row.rnaId = uid("RNA");
  }
  copy.rt.forEach((row) => {
    row.sample = ids.get(row.sample) || "";
  });
  Object.values(copy.wells).forEach((well) => {
    if (well.rna) well.rna = ids.get(well.rna) || "";
    well.cdna = ids.get(well.cdna) || "";
    well.gene = ids.get(well.gene) || "";
    well.ct = "";
    well.undetected = false;
    well.excluded = false;
    well.reason = "";
  });
  copy.name += " · 副本";
  copy.created = new Date().toISOString();
  copy.date = today();
  copy.plateId = uid("PLATE");
  copy.runId = uid("RUN");
  copy.run = {};
  copy.complete = Array(6).fill(false);
  copy.review = Array(6).fill(false);
  copy.history = [];
  copy.rt.forEach((row) => {
    delete row.calculation;
    delete row.rnaVolume;
    delete row.waterVolume;
  });
  return copy;
}
const str = z.string().max(20000);
const id = z.string().min(1).max(100);
const rowSchema = z.record(str).superRefine((row, context) => {
  const error = (message: string) =>
    context.addIssue({ code: z.ZodIssueCode.custom, message });
  if (!row.id) error("记录缺少编号");
  for (const key of [
    "concentration",
    "ratio280",
    "ratio230",
    "elution",
    "mass",
    "total",
    "other",
    "rnaVolume",
    "waterVolume",
    "dilution",
  ]) {
    if (
      row[key] &&
      (!row[key].trim() ||
        !Number.isFinite(Number(row[key])) ||
        Number(row[key]) < 0)
    )
      error(`${key} 需为有效的非负数`);
  }
});
export const methodSchema = z.object({
  runDefaults: z.record(str).optional(),
  workflow: z.enum(["one-step", "two-step"]).optional(),
  protocol: str.optional(),
  name: str,
  version: str,
  extraction: str,
  rtProgram: str,
  qpcrProgram: str,
  ratio280Min: str,
  ratio280Max: str,
  ratio230Min: str,
  loss: str,
  recipes: z
    .array(
      z.object({
        id,
        name: str,
        stage: z.enum(["rt", "qpcr"]),
        total: str,
        components: z
          .array(z.object({ id, name: str, volume: str, shared: z.boolean() }))
          .max(40),
      }),
    )
    .max(50),
});
const wellSchema = z.object({
  rna: str.optional(),
  cdna: str,
  gene: str,
  role: z.enum(["样本", "NTC", "无逆转录"]),
  repeat: str,
  recipe: str,
  ct: str,
  undetected: z.boolean(),
  excluded: z.boolean(),
  reason: str,
  note: str,
});
export const experimentSchema = z
  .object({
    schema: z.literal(1),
    name: str,
    date: str,
    operator: str,
    project: str,
    note: str,
    demo: z.boolean(),
    created: str,
    method: methodSchema,
    samples: z.array(rowSchema).max(1000),
    rt: z.array(rowSchema).max(2000),
    primers: z.array(rowSchema).max(200),
    plateId: id,
    runId: id,
    wells: z.record(wellSchema),
    run: z.record(str),
    complete: z.array(z.boolean()).length(6),
    review: z.array(z.boolean()).length(6),
    history: z.array(
      z.object({ at: str, actor: str, reason: str, changes: z.array(str) }),
    ),
    sourceHistory: z
      .array(
        z.object({ at: str, actor: str, reason: str, changes: z.array(str) }),
      )
      .optional(),
  })
  .superRefine((experiment, context) => {
    const error = (message: string) =>
      context.addIssue({ code: z.ZodIssueCode.custom, message });
    for (const list of [experiment.samples, experiment.rt, experiment.primers])
      if (new Set(list.map((row) => row.id)).size !== list.length)
        error("记录编号重复");
    if (isOneStep(experiment) && experiment.rt.length)
      error("一步法实验直接关联RNA，请将独立cDNA反应保留在两步法实验中");
    for (const reaction of experiment.rt)
      if (
        reaction.sample &&
        !experiment.samples.some((s) => s.id === reaction.sample)
      )
        error("逆转录引用的样本不存在");
    for (const [position, well] of Object.entries(experiment.wells)) {
      if (
        well.rna &&
        !experiment.samples.some((sample) => sample.id === well.rna)
      )
        error(`${position} 的 RNA 来源不存在`);
      if (isOneStep(experiment) && (well.cdna || well.role === "无逆转录"))
        error(
          `${position} 一步法需直接关联 RNA，独立无逆转录验证需另建相应实验`,
        );
      if (!isOneStep(experiment) && well.rna)
        error(`${position} 两步法应关联 cDNA`);
      if (!positions.includes(position)) error(`无效孔位 ${position}`);
      if (well.cdna && !experiment.rt.some((r) => r.id === well.cdna))
        error(`${position} 的 cDNA 不存在`);
      if (well.gene && !experiment.primers.some((p) => p.id === well.gene))
        error(`${position} 的引物不存在`);
      if (
        well.ct &&
        (!well.ct.trim() ||
          !Number.isFinite(Number(well.ct)) ||
          Number(well.ct) < 0)
      )
        error(`${position} 的 Ct 无效`);
      if (well.ct && well.undetected)
        error(`${position} 不能同时填写 Ct 与未检出`);
      if (well.excluded && !well.reason.trim())
        error(`${position} 排除必须填写原因`);
    }
    const snapshots = [
      ...experiment.rt.map((reaction) => reaction.calculation),
      experiment.run.rtMix,
      experiment.run.qpcrMix,
    ].filter(Boolean);
    for (const snapshot of snapshots) {
      try {
        JSON.parse(snapshot);
      } catch {
        error("计算快照格式损坏，请从有效备份恢复");
      }
    }
  });
export function rnaCalculation(
  concentration: string,
  unit: string,
  mass: string,
  total: string,
  other: number,
) {
  const c = Number(concentration) * (unit === "µg/µL" ? 1000 : 1);
  const m = Number(mass);
  const t = Number(total);
  if (
    ![c, m, t].every((n) => Number.isFinite(n) && n > 0) ||
    !Number.isFinite(other) ||
    other < 0
  )
    throw new Error("请填写有效的浓度、RNA 投入量、反应总体积及组分体积");
  if (!["ng/µL", "µg/µL", "µg/mL"].includes(unit))
    throw new Error("请选择支持的浓度单位");
  const rna = m / c;
  const water = t - other - rna;
  if (water < -1e-8)
    throw new Error(
      "RNA 与其他组分超过反应总体积，无法补水，请调整投入量或体系",
    );
  return {
    rna,
    water: Math.max(0, water),
    concentration,
    unit,
    mass,
    total,
    other,
  };
}
export function mixCalculation(recipe: Recipe, count: number, loss: string) {
  const extra = Number(loss);
  if (
    !loss.trim() ||
    !Number.isFinite(extra) ||
    extra < 0 ||
    extra > 100 ||
    count < 1
  )
    throw new Error("损耗需为 0–100%，反应数至少为 1");
  if (
    !recipe.total ||
    !Number.isFinite(Number(recipe.total)) ||
    Number(recipe.total) <= 0
  )
    throw new Error("请填写反应总体积");
  if (
    !recipe.components.length ||
    recipe.components.some(
      (c) =>
        !c.name.trim() ||
        !c.volume.trim() ||
        !Number.isFinite(Number(c.volume)) ||
        Number(c.volume) < 0,
    )
  )
    throw new Error("请补全组分名称与有效体积");
  const sum = recipe.components.reduce(
    (total, c) => total + Number(c.volume),
    0,
  );
  if (Math.abs(sum - Number(recipe.total)) > 0.001)
    throw new Error("各组分体积之和应等于反应总体积（包含模板）");
  return recipe.components.map((c) => ({
    ...c,
    count,
    loss: extra,
    amount: Number(c.volume) * count * (c.shared ? 1 + extra / 100 : 1),
  }));
}
export function completionErrors(
  experiment: Experiment,
  stage: number,
): string[] {
  const errors: string[] = [];
  if (
    stage === 0 &&
    (!experiment.name.trim() ||
      !experiment.operator.trim() ||
      !experiment.date.trim())
  )
    errors.push("请填写实验名称、操作者和实验日期（可填写未知）");
  if (stage === 1) {
    if (!experiment.samples.length) errors.push("请添加样本");
    if (
      experiment.samples.some(
        (s) =>
          !s.name ||
          !s.source ||
          !s.group ||
          !s.bio ||
          !s.extraction ||
          !s.elution,
      )
    )
      errors.push(
        "每个样本需填写名称、来源、分组、生物学重复、实际抽提步骤和洗脱体积",
      );
  }
  if (
    stage === 2 &&
    (!experiment.samples.length ||
      experiment.samples.some(
        (s) =>
          !s.concentration ||
          !Number.isFinite(Number(s.concentration)) ||
          Number(s.concentration) <= 0 ||
          !["ng/µL", "µg/µL", "µg/mL"].includes(s.unit) ||
          !s.qcDecision ||
          s.qcDecision === "未判定",
      ))
  )
    errors.push("每个 RNA 需填写有效浓度、单位及质检判断");
  if (
    stage === 3 &&
    !isOneStep(experiment) &&
    (!experiment.rt.length ||
      experiment.rt.some(
        (r) =>
          !r.name ||
          !r.sample ||
          !r.mass ||
          !r.rnaVolume ||
          !r.program ||
          !r.recipe ||
          !r.gdna ||
          !r.dilution,
      ))
  )
    errors.push(
      "逆转录需填写名称、RNA 来源、投入量、实际用量、体系、程序、去基因组 DNA 处理及稀释倍数",
    );
  if (stage === 4) {
    if (!Object.keys(experiment.wells).length) errors.push("请分配孔位");
    for (const [p, w] of Object.entries(experiment.wells)) {
      if (
        !w.gene ||
        !w.recipe ||
        !w.repeat ||
        (w.role !== "NTC" && !(isOneStep(experiment) ? w.rna : w.cdna))
      )
        errors.push(`${p} 缺少引物、体系、技术重复或模板来源`);
      if (
        !experiment.method.recipes.some(
          (r) => r.id === w.recipe && r.stage === "qpcr",
        )
      )
        errors.push(`${p} 请选择有效 qPCR 体系`);
      const source = experiment.rt.find((r) => r.id === w.cdna);
      if (w.role === "无逆转录" && source?.type !== "无逆转录")
        errors.push(`${p} 需关联无逆转录对照反应`);
    }
  }
  if ((stage === 3 && !isOneStep(experiment)) || stage === 4) {
    const recipeIds =
      stage === 3
        ? experiment.rt.map((reaction) => reaction.recipe)
        : Object.values(experiment.wells).map((well) => well.recipe);
    for (const recipeId of new Set(recipeIds)) {
      const recipe = experiment.method.recipes.find(
        (item) =>
          item.id === recipeId && item.stage === (stage === 3 ? "rt" : "qpcr"),
      );
      if (!recipe) {
        errors.push("请选择有效的反应体系");
        continue;
      }
      try {
        mixCalculation(recipe, 1, experiment.method.loss);
      } catch (error) {
        errors.push(`${recipe.name} · ${(error as Error).message}`);
      }
    }
  }
  if (stage === 3 && !isOneStep(experiment)) {
    for (const reaction of experiment.rt) {
      if (
        ![
          reaction.mass,
          reaction.total,
          reaction.rnaVolume,
          reaction.dilution,
        ].every(
          (value) => Number.isFinite(Number(value)) && Number(value) > 0,
        ) ||
        !reaction.waterVolume?.trim() ||
        !reaction.other?.trim()
      ) {
        errors.push(
          `${reaction.name || "逆转录反应"} 请补全有效投入量、总体积、实际 RNA / 水 / 其他组分体积和稀释倍数`,
        );
      } else if (
        Math.abs(
          Number(reaction.rnaVolume) +
            Number(reaction.waterVolume) +
            Number(reaction.other) -
            Number(reaction.total),
        ) > 0.001
      ) {
        errors.push(
          `${reaction.name} 实际 RNA、水与其他组分的体积之和需等于总体积`,
        );
      }
    }
  }
  if (stage === 5) {
    if (
      !experiment.run.instrument ||
      !experiment.run.program ||
      !experiment.run.time ||
      !experiment.run.detection
    )
      errors.push("请填写仪器、运行时间、检测方式与实际程序");
    if (
      !Object.keys(experiment.wells).length ||
      Object.values(experiment.wells).some((w) => !w.ct && !w.undetected)
    )
      errors.push("请为每个已分配孔填写 Ct 或标记未检出");
  }
  if (stage === 3 && isOneStep(experiment)) {
    if (!experiment.samples.length) errors.push("请先登记 RNA 样本");
    for (const sample of experiment.samples) {
      try {
        oneStepInput(sample);
      } catch (error) {
        errors.push(`${sample.name || "RNA"} · ${(error as Error).message}`);
      }
      if (!sample.gdna?.trim())
        errors.push(`${sample.name || "RNA"} 请记录去基因组 DNA 处理情况`);
    }
  }
  if (stage === 4 && isOneStep(experiment)) {
    for (const [position, well] of Object.entries(experiment.wells)) {
      if (well.role === "NTC") continue;
      const sample = experiment.samples.find((row) => row.id === well.rna);
      const recipe = experiment.method.recipes.find(
        (row) => row.id === well.recipe,
      );
      const template = recipe?.components.filter(
        (component) => !component.shared,
      );
      if (
        !sample ||
        !template?.length ||
        Math.abs(
          template.reduce(
            (sum, component) => sum + Number(component.volume),
            0,
          ) - Number(sample.templateVolume),
        ) > 0.001
      )
        errors.push(`${position} 体系中的逐孔模板体积须与 RNA 上样记录一致`);
    }
  }
  return [...new Set(errors)];
}

export function isOneStep(experiment: { method: { workflow?: string } }) {
  return experiment.method.workflow === "one-step";
}
export function stageNames(experiment: Experiment) {
  return stages.map((name, index) =>
    index === 3 && isOneStep(experiment) ? "RNA 上样准备" : name,
  );
}
export function templateName(experiment: Experiment, well: Well) {
  return (
    (isOneStep(experiment)
      ? experiment.samples.find((row) => row.id === well.rna)
      : experiment.rt.find((row) => row.id === well.cdna)
    )?.name || well.role
  );
}
export function oneStepInput(sample: Row) {
  const concentration =
    Number(sample.concentration) * (sample.unit === "µg/µL" ? 1000 : 1);
  const dilution = Number(sample.inputDilution);
  const volume = Number(sample.templateVolume);
  if (
    !["ng/µL", "µg/µL", "µg/mL"].includes(sample.unit) ||
    ![concentration, dilution, volume].every(
      (value) => Number.isFinite(value) && value > 0,
    ) ||
    dilution < 1
  )
    throw new Error("请填写有效 RNA 浓度、至少为 1 的稀释倍数及模板体积");
  return {
    concentration: concentration / dilution,
    mass: (concentration / dilution) * volume,
    volume,
    dilution,
  };
}
export function stageChanges(previous: Experiment, next: Experiment) {
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const sampleFields = (data: Experiment, quality: boolean) =>
    data.samples.map((s) =>
      Object.fromEntries(
        Object.entries(s).filter(
          ([key]) =>
            [
              "concentration",
              "unit",
              "ratio280",
              "ratio230",
              "rin",
              "qcDecision",
              "qcNote",
            ].includes(key) === quality &&
            !["inputDilution", "templateVolume", "gdna", "inputNote"].includes(
              key,
            ),
        ),
      ),
    );
  return [
    !same(
      [
        previous.name,
        previous.date,
        previous.operator,
        previous.project,
        previous.note,
        previous.method,
      ],
      [
        next.name,
        next.date,
        next.operator,
        next.project,
        next.note,
        next.method,
      ],
    ),
    !same(sampleFields(previous, false), sampleFields(next, false)),
    !same(sampleFields(previous, true), sampleFields(next, true)),
    !same(
      [
        previous.rt,
        previous.samples.map((row) => [
          row.id,
          row.inputDilution,
          row.templateVolume,
          row.gdna,
          row.inputNote,
        ]),
      ],
      [
        next.rt,
        next.samples.map((row) => [
          row.id,
          row.inputDilution,
          row.templateVolume,
          row.gdna,
          row.inputNote,
        ]),
      ],
    ),
    !same(
      [
        previous.primers,
        previous.plateId,
        Object.entries(previous.wells).map(([p, w]) => [
          p,
          w.cdna,
          w.rna,
          w.gene,
          w.role,
          w.repeat,
          w.recipe,
        ]),
      ],
      [
        next.primers,
        next.plateId,
        Object.entries(next.wells).map(([p, w]) => [
          p,
          w.cdna,
          w.rna,
          w.gene,
          w.role,
          w.repeat,
          w.recipe,
        ]),
      ],
    ),
    !same(
      [previous.run, previous.runId, previous.wells],
      [next.run, next.runId, next.wells],
    ),
  ];
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') {
        value += '"';
        i++;
      } else if (quoted || !value) quoted = !quoted;
      else throw new Error("CSV 引号格式错误");
    } else if (char === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(value);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      value = "";
    } else value += char;
  }
  if (quoted) throw new Error("CSV 引号未闭合");
  row.push(value);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
export const csvHeaders = [
  "well",
  "ct",
  "undetected",
  "excluded",
  "reason",
  "note",
];
export function importCt(text: string, wells: Record<string, Well>) {
  const rows = parseCsv(text);
  const headers = rows.shift();
  if (headers?.join(",") !== csvHeaders.join(","))
    throw new Error("CSV 表头应为 " + csvHeaders.join(","));
  const result = structuredClone(wells);
  const seen = new Set<string>();
  if (!rows.length) throw new Error("CSV 没有数据");
  for (const row of rows) {
    if (row.length !== 6) throw new Error("CSV 每行需有 6 列");
    const [position, ct, undetected, excluded, reason, note] = row;
    if (!result[position] || seen.has(position))
      throw new Error(`孔位 ${position} 未分配或重复`);
    if (
      !["true", "false"].includes(undetected) ||
      !["true", "false"].includes(excluded)
    )
      throw new Error("undetected 和 excluded 需填写 true 或 false");
    const updated = {
      ...result[position],
      ct,
      undetected: undetected === "true",
      excluded: excluded === "true",
      reason,
      note,
    };
    if (
      (ct && (!ct.trim() || !Number.isFinite(Number(ct)) || Number(ct) < 0)) ||
      (ct && updated.undetected) ||
      (!ct && !updated.undetected) ||
      (updated.excluded && !reason.trim())
    )
      throw new Error(`${position} 的 Ct、未检出状态或排除原因无效`);
    seen.add(position);
    result[position] = updated;
  }
  return { wells: result, count: seen.size };
}
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
