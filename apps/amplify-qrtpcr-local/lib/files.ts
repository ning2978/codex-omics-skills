import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

function filePath(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("Invalid attachment identifier");
  const directory = process.env.QRT_PCR_DATA_DIR;
  if (!directory) throw new Error("Start the app using scripts/server.mjs");
  return path.join(directory, "attachments", id);
}

export const files = {
  async get(id: string) {
    try {
      return { body: new Uint8Array(await readFile(filePath(id))) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
  async put(id: string, stream: ReadableStream<Uint8Array>) {
    const destination = filePath(id);
    await mkdir(path.dirname(destination), { recursive: true });
    const temporary = `${destination}.tmp-${crypto.randomUUID()}`;
    try {
      const content = new Uint8Array(await new Response(stream).arrayBuffer());
      await writeFile(temporary, content, { flag: "wx" });
      await rename(temporary, destination);
    } finally {
      await rm(temporary, { force: true });
    }
  },
  async delete(id: string) {
    await rm(filePath(id), { force: true });
  },
};
