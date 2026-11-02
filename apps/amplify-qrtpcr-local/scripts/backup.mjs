import { mkdir, open, readFile, copyFile, readdir, rm, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { dataDirectory } from "../lib/data-path.mjs";

const source = dataDirectory();
const stamp = new Date().toISOString().replaceAll(":", "-");
const destination = path.resolve(process.argv[2] || path.join(path.dirname(source), "Amplify-qRT-PCR-backups", stamp));
if (destination === source || destination.startsWith(source + path.sep)) {
  throw new Error("备份目标必须在数据目录之外。");
}
// Fail closed if another process owns this directory. Server startup recovers stale locks.
const lockPath = path.join(source, "server.lock");
let lock;
try {
  lock = await open(lockPath, "wx");
} catch (error) {
  if (error.code === "EEXIST") throw new Error("请先关闭本地工作台，再运行备份。若程序曾异常退出，先启动并正常关闭一次。");
  throw error;
}
try {
  await lock.writeFile(String(process.pid));
  await lock.close();
  const db = new DatabaseSync(path.join(source, "notebook.sqlite"), { open: true });
  try {
    if (db.prepare("PRAGMA quick_check").get().quick_check !== "ok") throw new Error("数据库校验失败，请保留原始数据目录。");
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  } finally {
    db.close();
  }
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(destination);
  await copyFile(path.join(source, "notebook.sqlite"), path.join(destination, "notebook.sqlite"));
  await mkdir(path.join(destination, "attachments"));
  let entries = [];
  try { entries = await readdir(path.join(source, "attachments"), { withFileTypes: true }); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  let count = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !/^[a-f0-9-]{36}$/.test(entry.name)) continue;
    await copyFile(path.join(source, "attachments", entry.name), path.join(destination, "attachments", entry.name));
    count++;
  }
  await writeFile(path.join(destination, "backup-info.json"), JSON.stringify({ format: "amplify-local-full", version: 1, created: new Date().toISOString(), attachments: count }, null, 2));
  console.log(`完整备份已保存 ${destination}`);
  console.log(`含实验、方法版本、修改历史和 ${count} 个附件。恢复方法见 README。`);
} finally {
  await rm(lockPath, { force: true });
}
