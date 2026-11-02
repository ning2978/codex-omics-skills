import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
if (Number(process.versions.node.split(".")[0]) !== 24) {
  console.error("请先安装 Node.js 24 LTS，然后重新启动。");
  process.exit(1);
}
function runNode(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const dependencyHash = createHash("sha256").update(readFileSync("package-lock.json")).digest("hex");
const installStamp = "node_modules/.amplify-install-lock";
if (!existsSync("node_modules/next/package.json") || !existsSync(installStamp) || readFileSync(installStamp, "utf8") !== dependencyHash) {
  console.log("首次使用，正在安装程序依赖，需要联网。完成后可离线使用。");
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npm, ["ci", "--no-audit", "--no-fund"], {
    stdio: "inherit", shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
  writeFileSync(installStamp, dependencyHash);
}
const hash = createHash("sha256");
function addSource(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) addSource(filename);
    else hash.update(filename).update(readFileSync(filename));
  }
}
addSource("app");
addSource("lib");
for (const filename of ["package-lock.json", "next.config.ts", "tsconfig.json"]) hash.update(readFileSync(filename));
const fingerprint = hash.digest("hex");
if (!existsSync(".next/BUILD_ID") || !existsSync(".next/local-source-hash") || readFileSync(".next/local-source-hash", "utf8") !== fingerprint) {
  console.log("正在准备本地工作台…");
  runNode(["scripts/build.mjs"]);
  writeFileSync(".next/local-source-hash", fingerprint);
}
const server = spawn(process.execPath, ["scripts/server.mjs"], { stdio: ["inherit", "pipe", "inherit"] });
let opened = false;
server.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  if (!opened && chunk.toString().includes("Amplify 本地工作台")) {
    opened = true;
    const url = `http://127.0.0.1:${process.env.PORT || 3210}`;
    const command = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
    spawn(command, [url], { stdio: "ignore" }).on("error", () => console.log(`请在浏览器打开 ${url}`));
  }
});
process.on("SIGINT", () => server.kill("SIGINT"));
process.on("SIGTERM", () => server.kill("SIGTERM"));
server.on("exit", (code) => process.exit(code ?? 0));
