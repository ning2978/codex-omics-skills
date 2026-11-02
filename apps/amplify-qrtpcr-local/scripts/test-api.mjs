import { spawn } from "node:child_process";
import { mkdtemp, cp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const temporary = await mkdtemp(path.join(os.tmpdir(), "amplify-qa-"));
const children = new Set();
async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}
async function start(directory) {
  const port = await freePort();
  const child = spawn(process.execPath, ["scripts/server.mjs"], {
    env: { ...process.env, PORT: String(port), QRT_PCR_DATA_DIR: directory },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.add(child);
  const closed = new Promise((resolve) => child.once("exit", resolve));
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk; });
  child.stderr.on("data", (chunk) => { logs += chunk; });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 180; attempt++) {
    if (child.exitCode !== null) throw new Error(logs);
    try {
      if ((await fetch(url + "/api/records")).ok) return { child, closed, url, directory };
    } catch { /* Wait for the local listener to become ready. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Local server failed to start\n${logs}`);
}
async function stop(instance) {
  instance.child.kill("SIGTERM");
  await instance.closed;
  children.delete(instance.child);
  // Windows terminates children without a graceful signal handler.
  await rm(path.join(instance.directory, "server.lock"), { force: true });
}
async function run(args, env) {
  const child = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: "inherit" });
  const status = await new Promise((resolve) => child.once("exit", resolve));
  assert.equal(status, 0);
}
try {
  const first = await start(path.join(temporary, "first"));
  const second = await start(path.join(temporary, "second"));
  await run(["--test", "tests/api.test.mjs"], { TEST_ORIGIN: first.url, TEST_OTHER_ORIGIN: second.url });
  assert.equal((await fetch(first.url + "/api/records", { headers: { Origin: "https://foreign.test" } })).status, 403);
  const records = await (await fetch(first.url + "/api/records")).json();
  const experiment = records.find((record) => record.kind === "experiment");
  assert.ok(experiment);
  await stop(first);
  await stop(second);
  const restarted = await start(first.directory);
  assert.deepEqual(await (await fetch(restarted.url + "/api/records")).json(), records);
  await stop(restarted);
  const backup = path.join(temporary, "backup");
  await run(["scripts/backup.mjs", backup], { QRT_PCR_DATA_DIR: first.directory });
  const restoredPath = path.join(temporary, "restored");
  await cp(backup, restoredPath, { recursive: true });
  const restored = await start(restoredPath);
  assert.deepEqual(await (await fetch(restored.url + "/api/records")).json(), records);
  const allFiles = [];
  for (const record of records.filter((record) => record.kind === "experiment")) {
    allFiles.push(...await (await fetch(restored.url + "/api/files?experiment=" + record.id)).json());
  }
  assert.equal(allFiles.length, 1);
  assert.equal(await (await fetch(restored.url + "/api/files?id=" + allFiles[0].id)).text(), "test attachment");
  await stop(restored);
  console.log("Restart persistence, full backup and restored attachments passed.");
} finally {
  for (const child of children) child.kill("SIGTERM");
  // Keep failed-run evidence in the OS temp directory, separate from real data.
  console.log(`Temporary test directory ${temporary}`);
}
