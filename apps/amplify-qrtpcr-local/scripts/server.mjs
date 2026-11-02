import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { mkdir, open, readFile, rm } from "node:fs/promises";
import { dataDirectory } from "../lib/data-path.mjs";
import { allowedRequest } from "../lib/local-access.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
process.env.QRT_PCR_DATA_DIR = dataDirectory();
process.env.NEXT_TELEMETRY_DISABLED = "1";
process.env.QRT_PCR_SERVER_SECRET = randomBytes(32).toString("hex");
const dev = process.argv.includes("--dev");
const port = Number(process.env.PORT || 3210);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error("PORT must be an integer between 1024 and 65535");
}

// One server owns a data directory. Atomic lock creation also serializes backups.
await mkdir(dataDirectory(), { recursive: true });
const lockPath = path.join(dataDirectory(), "server.lock");
async function acquireLock() {
  try {
    const handle = await open(lockPath, "wx");
    await handle.writeFile(String(process.pid));
    await handle.close();
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const pid = Number(await readFile(lockPath, "utf8"));
    if (!Number.isInteger(pid) || pid <= 0) throw new Error("数据目录存在无效锁文件，请确认服务已关闭后移除 server.lock。");
    try {
      process.kill(pid, 0);
    } catch (checkError) {
      if (checkError.code !== "ESRCH") throw checkError;
      await rm(lockPath);
      return acquireLock();
    }
    throw new Error("该数据目录正在使用中，请打开已有窗口或先停止另一实例。");
  }
}
await acquireLock();

let server;
let app;
async function close() {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (app) await app.close();
  await rm(lockPath, { force: true });
}
process.once("SIGINT", () => void close().then(() => process.exit(0)));
process.once("SIGTERM", () => void close().then(() => process.exit(0)));

try {
  const { default: next } = await import("next");
  app = next({ dev, dir: root, hostname: "127.0.0.1", port });
  await app.prepare();
  const handle = app.getRequestHandler();
  server = createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    if (!allowedRequest(request, port)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("仅允许从本机工作台访问。");
      return;
    }
    // Never accept identity supplied by a browser or reverse proxy.
    for (const key of Object.keys(request.headers)) {
      if (key.startsWith("oai-authenticated-") || key.startsWith("x-forwarded-")) delete request.headers[key];
    }
    request.headers["x-qrtpcr-local-server"] = process.env.QRT_PCR_SERVER_SECRET;
    handle(request, response).catch((error) => {
      console.error("Request failed", error);
      if (!response.headersSent) response.writeHead(500);
      response.end("本地服务处理失败，请重试。");
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  console.log(`Amplify 本地工作台 http://127.0.0.1:${port}`);
  console.log(`实验数据目录 ${dataDirectory()}`);
  console.log("按 Ctrl+C 停止。每个系统账户默认使用独立的数据目录。");
} catch (error) {
  await close();
  console.error(error.message);
  process.exitCode = 1;
}
