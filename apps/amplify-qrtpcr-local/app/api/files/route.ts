import { db } from "../../../lib/database";
import { files } from "../../../lib/files";
import { getLocalUser } from "../../local-user";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  const user = await getLocalUser();
  if (!user) return json({ error: "请通过本地启动程序访问" }, 401);
  const params = new URL(request.url).searchParams;
  if (params.has("id")) {
    const file = await db.prepare("SELECT * FROM attachments WHERE id = ? AND owner = ?")
      .bind(params.get("id"), user.userId)
      .first<{ id: string; name: string }>();
    if (!file) return json({ error: "附件不存在" }, 404);
    const object = await files.get(file.id);
    if (!object) return json({ error: "附件内容未找到" }, 404);
    return new Response(object.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const result = await db.prepare(
      "SELECT id, name, size, stage, created FROM attachments WHERE experiment = ? AND owner = ? ORDER BY created DESC",
    )
    .bind(params.get("experiment"), user.userId)
    .all();
  return json(result.results);
}

export async function POST(request: Request) {
  const user = await getLocalUser();
  if (!user) return json({ error: "请通过本地启动程序访问" }, 401);
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return json({ error: "请求来源不匹配" }, 403);
  if (Number(request.headers.get("content-length")) > 26 * 1024 * 1024)
    return json({ error: "单个附件上限 25 MB" }, 413);
  let objectId: string | null = null;
  try {
    const form = await request.formData();
    const file = form.get("file");
    const experiment = String(form.get("experiment") || "");
    const stage = String(form.get("stage") || "");
    if (
      !(file instanceof File) ||
      file.size > 25 * 1024 * 1024 ||
      file.size === 0 ||
      !/^[0-5]$/.test(stage)
    )
      return json({ error: "请选择非空文件，单个附件上限 25 MB" }, 400);
    const parent = await db.prepare(
        "SELECT id FROM records WHERE id = ? AND owner = ? AND kind = 'experiment'",
      )
      .bind(experiment, user.userId)
      .first();
    if (!parent) return json({ error: "请先保存实验记录" }, 404);
    objectId = crypto.randomUUID();
    const now = new Date().toISOString();
    await files.put(objectId, file.stream());
    await db.prepare(
        "INSERT INTO attachments (id, owner, experiment, name, size, stage, created) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        objectId,
        user.userId,
        experiment,
        file.name.slice(0, 250),
        file.size,
        stage,
        now,
      )
      .run();
    return json({
      id: objectId,
      name: file.name,
      size: file.size,
      stage,
      created: now,
    });
  } catch {
    if (objectId) await files.delete(objectId);
    return json({ error: "上传失败，未登记附件，请重新选择文件重试" }, 500);
  }
}
