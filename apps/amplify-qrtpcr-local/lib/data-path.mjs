import os from "node:os";
import path from "node:path";

export function dataDirectory() {
  if (process.env.QRT_PCR_DATA_DIR) return path.resolve(process.env.QRT_PCR_DATA_DIR);
  if (process.platform === "win32") {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Amplify-qRT-PCR");
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "Amplify-qRT-PCR");
  }
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share"), "amplify-qrtpcr");
}
