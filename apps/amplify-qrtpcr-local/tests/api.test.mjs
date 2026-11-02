import test from "node:test";
import assert from "node:assert/strict";
import { newExperiment, uid } from "../app/lab.ts";
const origin = process.env.TEST_ORIGIN;
if (!origin || !process.env.TEST_OTHER_ORIGIN) throw new Error("Run npm run test:api");
const identity = {
  "oai-authenticated-user-id": "test-owner",
  "oai-authenticated-user-email": "owner@example.test",
};
const other = {
  "oai-authenticated-user-id": "test-other",
  "oai-authenticated-user-email": "other@example.test",
};
async function request(path, options = {}, user = identity) {
  return fetch((user === other ? process.env.TEST_OTHER_ORIGIN : origin) + path, {
    ...options,
    headers: { ...user, ...options.headers },
  });
}
async function save(record, user = identity) {
  return request(
    "/api/records",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    },
    user,
  );
}

test("Independent local installations, optimistic writes, audit snapshots and attachments", async () => {
  assert.equal((await request("/api/records", {}, {})).status, 200);
  assert.equal(
    (await request("/api/files?experiment=missing", {}, {})).status,
    200,
  );
  assert.equal(
    (await request("/api/files", { method: "POST" }, {})).status,
    500,
  );
  const data = newExperiment();
  data.name = "TEST ONLY · API roundtrip";
  data.operator = "Test";
  data.demo = true;
  const draft = { id: uid("EXP"), kind: "experiment", version: 0, data };
  let response = await save(draft);
  assert.equal(response.status, 200, await response.clone().text());
  const created = await response.json();
  assert.equal(created.version, 1);
  assert.equal(created.data.history.length, 1);
  const list = await (await request("/api/records")).json();
  assert.ok(list.some((r) => r.id === created.id));
  assert.equal(
    (await (await request("/api/records", {}, other)).json()).some(
      (r) => r.id === created.id,
    ),
    false,
  );
  assert.equal((await save(created, other)).status, 409);
  assert.equal((await save(draft)).status, 409);
  const parallel = await Promise.all([
    save({ ...created, data: { ...created.data, note: "client one" } }),
    save({ ...created, data: { ...created.data, note: "client two" } }),
  ]);
  assert.deepEqual(parallel.map((r) => r.status).sort(), [200, 409]);
  const updated = await parallel.find((r) => r.status === 200).json();
  assert.equal(updated.version, 2);
  const versions = await (
    await request("/api/records?revisions=" + created.id)
  ).json();
  assert.equal(versions.length, 1);
  assert.equal(versions[0].data.note, "");
  assert.equal(
    (
      await (
        await request("/api/records?revisions=" + created.id, {}, other)
      ).json()
    ).length,
    0,
  );
  const completed = {
    ...updated,
    data: {
      ...updated.data,
      complete: [true, false, false, false, false, false],
    },
  };
  response = await save(completed);
  assert.equal(response.status, 200, await response.clone().text());
  const ready = await response.json();
  assert.equal(
    (await save({ ...ready, data: { ...ready.data, name: "edited" } })).status,
    400,
  );
  response = await save({
    ...ready,
    reason: "Correcting a test name",
    data: { ...ready.data, name: "TEST ONLY · corrected" },
  });
  assert.equal(response.status, 200, await response.clone().text());
  const corrected = await response.json();
  assert.equal(corrected.data.review[3], true);
  assert.equal(corrected.data.history.at(-1).reason, "Correcting a test name");
  const invalid = structuredClone(corrected);
  invalid.data.wells.Z99 = {};
  assert.equal((await save(invalid)).status, 400);
  const form = new FormData();
  form.set("experiment", created.id);
  form.set("stage", "2");
  form.set(
    "file",
    new File(["test attachment"], "质检测试.txt", { type: "text/plain" }),
  );
  response = await request("/api/files", { method: "POST", body: form }, other);
  assert.equal(response.status, 404);
  response = await request("/api/files", { method: "POST", body: form });
  assert.equal(response.status, 200, await response.clone().text());
  const file = await response.json();
  response = await request("/api/files?id=" + file.id);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "test attachment");
  assert.equal(
    (await request("/api/files?id=" + file.id, {}, other)).status,
    404,
  );
  assert.equal(
    (
      await (
        await request("/api/files?experiment=" + created.id, {}, other)
      ).json()
    ).length,
    0,
  );
  const empty = new FormData();
  empty.set("experiment", created.id);
  empty.set("stage", "2");
  empty.set("file", new File([], "empty.txt"));
  assert.equal(
    (await request("/api/files", { method: "POST", body: empty })).status,
    400,
  );
  const oversized = new FormData();
  oversized.set("experiment", created.id);
  oversized.set("stage", "2");
  oversized.set(
    "file",
    new File([new Uint8Array(26 * 1024 * 1024)], "large.bin"),
  );
  assert.equal(
    (await request("/api/files", { method: "POST", body: oversized })).status,
    413,
  );
  const method = {
    id: uid("METHOD"),
    kind: "method",
    version: 0,
    data: data.method,
  };
  response = await save(method);
  assert.equal(response.status, 200);
  const savedMethod = await response.json();
  assert.equal((await save(savedMethod)).status, 400);
  const forgedOrigin = await request("/api/records", {
    method: "POST",
    headers: {
      Origin: "https://other.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(draft),
  });
  assert.equal(forgedOrigin.status, 403);
});

test("A complete linked experimental record survives all six stage checks and JSON roundtrip", async () => {
  const data = newExperiment();
  data.demo = true;
  data.name = "TEST ONLY · full workflow";
  data.operator = "test";
  data.samples = [
    {
      id: uid("SAMPLE"),
      rnaId: uid("RNA"),
      name: "Sample",
      source: "Test cells",
      group: "Control",
      bio: "1",
      extraction: "Test steps",
      elution: "30",
      concentration: "100",
      unit: "ng/µL",
      qcDecision: "可继续",
    },
  ];
  data.method.recipes = [
    {
      id: uid("MIX"),
      name: "RT",
      stage: "rt",
      total: "20",
      components: [
        { id: uid("C"), name: "Test mix", volume: "20", shared: true },
      ],
    },
    {
      id: uid("MIX"),
      name: "qPCR",
      stage: "qpcr",
      total: "20",
      components: [
        { id: uid("C"), name: "Test mix", volume: "20", shared: true },
      ],
    },
  ];
  data.rt = [
    {
      id: uid("CDNA"),
      name: "cDNA",
      sample: data.samples[0].id,
      mass: "500",
      total: "20",
      other: "4",
      waterVolume: "11",
      rnaVolume: "5",
      program: "Test program",
      recipe: data.method.recipes[0].id,
      gdna: "Test treatment",
      dilution: "1",
    },
  ];
  data.primers = [{ id: uid("GENE"), name: "Target" }];
  data.wells = {
    A1: {
      cdna: data.rt[0].id,
      gene: data.primers[0].id,
      role: "样本",
      repeat: "1",
      recipe: data.method.recipes[1].id,
      ct: "22.3",
      undetected: false,
      excluded: false,
      reason: "",
      note: "",
    },
  };
  data.run = {
    instrument: "Test instrument",
    program: "Test program",
    time: "Test time",
    detection: "SYBR Green",
  };
  let response = await save({
    id: uid("EXP"),
    kind: "experiment",
    version: 0,
    data,
  });
  assert.equal(response.status, 200);
  let record = await response.json();
  for (let stage = 0; stage < 6; stage++) {
    record.data.complete[stage] = true;
    record.data.review[stage] = false;
    response = await save(record);
    assert.equal(response.status, 200, await response.clone().text());
    record = await response.json();
  }
  assert.equal(record.data.complete.every(Boolean), true);
  assert.equal(record.version, 7);
  const recovered = JSON.parse(JSON.stringify(record));
  const remote = (await (await request("/api/records")).json()).find(
    (r) => r.id === record.id,
  );
  assert.deepEqual(remote.data, recovered.data);
  assert.equal(remote.data.rt[0].sample, remote.data.samples[0].id);
  assert.equal(remote.data.wells.A1.cdna, remote.data.rt[0].id);
});

import { nhekMethod, nhekRecord } from "../app/protocols.ts";

test("Published NHEK method is available and the one-step workflow saves through all stages", async () => {
  const list = await (await request("/api/records")).json();
  assert.equal(
    list.find((row) => row.id === nhekRecord.id).data.workflow,
    "one-step",
  );
  assert.equal((await save(nhekRecord)).status, 400);
  const data = newExperiment(nhekMethod);
  data.demo = true;
  data.name = "TEST ONLY · NHEK one-step";
  data.operator = "test";
  data.samples = [
    {
      id: uid("SAMPLE"),
      rnaId: uid("RNA"),
      name: "NHEK-1",
      source: "NHEK",
      group: "Control",
      bio: "1",
      extraction: "TEST ONLY",
      elution: "40",
      concentration: "200",
      unit: "ng/µL",
      qcDecision: "可继续",
      inputDilution: "2",
      templateVolume: "2",
      gdna: "未处理",
    },
  ];
  data.primers = [{ id: uid("GENE"), name: "Target" }];
  data.wells = {
    A1: {
      rna: data.samples[0].id,
      cdna: "",
      gene: data.primers[0].id,
      role: "样本",
      repeat: "1",
      recipe: data.method.recipes[0].id,
      ct: "23",
      undetected: false,
      excluded: false,
      reason: "",
      note: "",
    },
  };
  data.run = {
    instrument: "QuantStudio 5",
    program: data.method.qpcrProgram,
    time: "TEST ONLY",
    detection: "SYBR Green",
    passiveReference: "ROX",
  };
  let response = await save({
    id: uid("EXP"),
    kind: "experiment",
    version: 0,
    data,
  });
  assert.equal(response.status, 200, await response.clone().text());
  let record = await response.json();
  for (let stage = 0; stage < 6; stage++) {
    record.data.complete[stage] = true;
    record.data.review[stage] = false;
    response = await save(record);
    assert.equal(response.status, 200, await response.clone().text());
    record = await response.json();
  }
  assert.equal(record.data.rt.length, 0);
  assert.equal(record.data.wells.A1.rna, data.samples[0].id);
  const changed = structuredClone(record);
  changed.data.samples[0].inputDilution = "3";
  changed.reason = "Test input correction";
  response = await save(changed);
  assert.equal(response.status, 200);
  const reviewed = await response.json();
  assert.equal(reviewed.data.review[4], true);
  assert.ok(reviewed.data.history.at(-1).changes.includes("RNA 上样准备"));
  const switchMode = structuredClone(reviewed);
  switchMode.data.method.workflow = "two-step";
  switchMode.reason = "Test rejected switch";
  assert.equal((await save(switchMode)).status, 400);
});
