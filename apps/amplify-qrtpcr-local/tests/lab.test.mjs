import test from "node:test";
import assert from "node:assert/strict";
import {
  rnaCalculation,
  mixCalculation,
  blankWell,
  newExperiment,
  positions,
  importCt,
  parseCsv,
  assignWells,
  experimentSchema,
  completionErrors,
  stageChanges,
  cloneExperiment,
  csvCell,
} from "../app/lab.ts";

test("RNA units ng/µL, µg/µL and µg/mL agree", () => {
  for (const [concentration, unit] of [
    ["100", "ng/µL"],
    ["0.1", "µg/µL"],
    ["100", "µg/mL"],
  ]) {
    const result = rnaCalculation(concentration, unit, "500", "20", 4);
    assert.equal(result.rna, 5);
    assert.equal(result.water, 11);
  }
});
test("RNA invalid inputs and negative water are rejected", () => {
  assert.throws(() => rnaCalculation("0", "ng/µL", "500", "20", 4));
  assert.throws(() => rnaCalculation("10", "ng/µL", "500", "20", 4));
  assert.throws(() => rnaCalculation("NaN", "ng/µL", "500", "20", 4));
  assert.throws(() => rnaCalculation("100", "mg/mL", "500", "20", 4));
});
const recipe = {
  id: "r",
  name: "mix",
  stage: "qpcr",
  total: "20",
  components: [
    { id: "a", name: "mix", volume: "18", shared: true },
    { id: "b", name: "template", volume: "2", shared: false },
  ],
};
test("Mix losses only apply to shared components", () => {
  const result = mixCalculation(recipe, 10, "10");
  assert.ok(Math.abs(result[0].amount - 198) < 1e-9);
  assert.equal(result[1].amount, 20);
});
test("Mix totals, finite numbers and losses are checked", () => {
  assert.throws(() => mixCalculation({ ...recipe, total: "19" }, 10, "10"));
  assert.throws(() => mixCalculation({ ...recipe, total: "NaN" }, 10, "10"));
  assert.throws(() => mixCalculation(recipe, 10, "-1"));
  assert.throws(() => mixCalculation(recipe, 0, "10"));
  assert.throws(() => mixCalculation(recipe, 10, ""));
});
test("96-well positions cover only A1-H12", () => {
  assert.equal(positions.length, 96);
  assert.equal(new Set(positions).size, 96);
  assert.equal(positions[0], "A1");
  assert.equal(positions.at(-1), "H12");
});
test("Assignments continue technical repeat numbering and clear results", () => {
  const draft = {
    ...blankWell(),
    gene: "gene",
    recipe: "r",
    cdna: "cdna",
    ct: "25",
  };
  const wells = {
    A1: { ...draft, repeat: "1" },
    A2: { ...draft, repeat: "2" },
  };
  const result = assignWells(wells, ["A4", "A3"], draft);
  assert.equal(result.A3.repeat, "3");
  assert.equal(result.A4.repeat, "4");
  assert.equal(result.A3.ct, "");
  assert.equal(wells.A1.ct, "25");
});
test("NTC assignment has no template", () => {
  assert.equal(
    assignWells({}, ["H12"], { ...blankWell(), role: "NTC", cdna: "ignored" })
      .H12.cdna,
    "",
  );
});
const headers = "well,ct,undetected,excluded,reason,note\r\n";
const wells = { A1: blankWell(), H12: blankWell() };
test("CSV handles BOM, quotes, multiline notes and undetected results", () => {
  const result = importCt(
    "\uFEFF" +
      headers +
      'A1,22.3,false,false,,"comma, and\nline"\r\nH12,,true,false,,NTC',
    wells,
  );
  assert.equal(result.count, 2);
  assert.equal(result.wells.A1.ct, "22.3");
  assert.equal(result.wells.H12.undetected, true);
  assert.equal(result.wells.A1.note, "comma, and\nline");
  assert.equal(wells.A1.ct, "");
});
test("CSV rejects duplicates, unassigned wells, conflicting Ct and missing reasons", () => {
  for (const data of [
    "A1,20,false,false,,\nA1,21,false,false,,",
    "B1,20,false,false,,",
    "A1,20,true,false,,",
    "A1,20,false,true,,",
    "A1,,false,false,,",
    "A1, ,false,false,,",
    "A1,NaN,false,false,,",
  ])
    assert.throws(() => importCt(headers + data, wells));
  assert.throws(() => parseCsv('a,"unfinished'));
  assert.throws(() => importCt("wrong,header\n1,2", wells));
});
test("Schema validates duplicates and dangling references", () => {
  const data = newExperiment();
  data.rt = [{ id: "r", sample: "missing" }];
  assert.equal(experimentSchema.safeParse(data).success, false);
  data.rt = [];
  data.samples = [{ id: "s", concentration: "-1" }];
  assert.equal(experimentSchema.safeParse(data).success, false);
  data.samples = [{ id: "s" }, { id: "s" }];
  assert.equal(experimentSchema.safeParse(data).success, false);
});
test("Draft permits blanks; completion rejects missing actual fields", () => {
  const data = newExperiment();
  assert.equal(experimentSchema.safeParse(data).success, true);
  for (let i = 0; i < 6; i++) assert.ok(completionErrors(data, i).length > 0);
});
test("RNA changes identify QC stage for downstream review", () => {
  const old = newExperiment();
  old.samples = [{ id: "s", name: "s", concentration: "100" }];
  const next = structuredClone(old);
  next.samples[0].concentration = "90";
  assert.equal(stageChanges(old, next)[2], true);
  assert.equal(stageChanges(old, next)[1], false);
});
test("Copy remaps relationships, clears Ct and generates new sample IDs", () => {
  const old = newExperiment();
  old.samples = [{ id: "SAMPLE-old", rnaId: "RNA-old" }];
  old.rt = [{ id: "CDNA-old", sample: "SAMPLE-old" }];
  old.primers = [{ id: "GENE-old" }];
  old.wells = {
    A1: { ...blankWell(), cdna: "CDNA-old", gene: "GENE-old", ct: "22" },
  };
  const next = cloneExperiment(old);
  assert.notEqual(next.samples[0].id, old.samples[0].id);
  assert.equal(next.rt[0].sample, next.samples[0].id);
  assert.equal(next.wells.A1.cdna, next.rt[0].id);
  assert.equal(next.wells.A1.ct, "");
});
test("CSV export escapes spreadsheet formulas and quotations", () => {
  assert.equal(csvCell("=SUM(A1)"), '"\'=SUM(A1)"');
  assert.equal(csvCell('a"b'), '"a""b"');
});

test("Malformed calculation snapshots are rejected before import or rendering", () => {
  const data = newExperiment();
  data.run.rtMix = "not JSON";
  assert.equal(experimentSchema.safeParse(data).success, false);
});

// The kit is a one-step workflow and must never require a standalone cDNA record.
import { nhekMethod } from "../app/protocols.ts";
import { oneStepInput, stageNames, templateName } from "../app/lab.ts";

test("NHEK preset is a source-linked 20 µL Low ROX one-step method", () => {
  const experiment = newExperiment(nhekMethod);
  assert.equal(experiment.method.workflow, "one-step");
  assert.equal(stageNames(experiment)[3], "RNA 上样准备");
  assert.equal(experiment.rt.length, 0);
  assert.ok(experiment.method.protocol.includes("2024.03.12"));
  assert.ok(experiment.method.protocol.includes("起始设定"));
  const recipe = experiment.method.recipes[0];
  assert.equal(
    recipe.components.reduce((sum, c) => sum + Number(c.volume), 0),
    20,
  );
  assert.equal(
    recipe.components.find((c) => c.name.includes("Low ROX")).volume,
    "0.4",
  );
  assert.equal(
    mixCalculation(recipe, 3, "10").find((c) => !c.shared).amount,
    6,
  );
});
test("One-step input mass supports RNA dilution and validates incomplete data", () => {
  const sample = {
    id: "sample",
    concentration: "0.2",
    unit: "µg/µL",
    inputDilution: "2",
    templateVolume: "2",
  };
  assert.equal(oneStepInput(sample).mass, 200);
  assert.throws(() => oneStepInput({ ...sample, inputDilution: "0.5" }));
  assert.throws(() => oneStepInput({ ...sample, templateVolume: "" }));
});
function oneStepFixture() {
  const experiment = newExperiment(nhekMethod);
  experiment.samples = [
    {
      id: "SAMPLE-1",
      rnaId: "RNA-1",
      name: "NHEK-1",
      concentration: "200",
      unit: "ng/µL",
      inputDilution: "2",
      templateVolume: "2",
      gdna: "未处理",
    },
  ];
  experiment.primers = [{ id: "GENE-1", name: "Target" }];
  experiment.wells = {
    A1: {
      ...blankWell(),
      rna: "SAMPLE-1",
      gene: "GENE-1",
      recipe: experiment.method.recipes[0].id,
    },
  };
  return experiment;
}
test("One-step records validate and complete RNA preparation and plate without cDNA", () => {
  const experiment = oneStepFixture();
  assert.equal(experimentSchema.safeParse(experiment).success, true);
  assert.deepEqual(completionErrors(experiment, 3), []);
  assert.deepEqual(completionErrors(experiment, 4), []);
  assert.equal(templateName(experiment, experiment.wells.A1), "NHEK-1");
  const copy = cloneExperiment(experiment);
  assert.equal(copy.wells.A1.rna, copy.samples[0].id);
  assert.notEqual(copy.wells.A1.rna, experiment.wells.A1.rna);
});
test("One-step rejects dangling RNA, wrong workflow, no-RT and template volume mismatch", () => {
  const experiment = oneStepFixture();
  const bad = structuredClone(experiment);
  bad.wells.A1.rna = "missing";
  assert.equal(experimentSchema.safeParse(bad).success, false);
  bad.wells.A1 = structuredClone(experiment.wells.A1);
  bad.wells.A1.role = "无逆转录";
  assert.equal(experimentSchema.safeParse(bad).success, false);
  bad.wells.A1 = structuredClone(experiment.wells.A1);
  bad.method.workflow = "two-step";
  assert.equal(experimentSchema.safeParse(bad).success, false);
  experiment.samples[0].templateVolume = "3";
  assert.ok(completionErrors(experiment, 4).length);
});
test("Changing RNA input or assigned RNA marks the correct downstream stages", () => {
  const previous = oneStepFixture();
  const next = structuredClone(previous);
  next.samples[0].inputDilution = "3";
  assert.equal(stageChanges(previous, next)[3], true);
  assert.equal(stageChanges(previous, next)[1], false);
  const reassigned = structuredClone(previous);
  reassigned.wells.A1.rna = "different";
  assert.equal(stageChanges(previous, reassigned)[4], true);
});
