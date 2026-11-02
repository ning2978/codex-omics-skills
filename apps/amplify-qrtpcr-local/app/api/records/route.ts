import { db } from "../../../lib/database";
import { getLocalUser } from "../../local-user";
import {
  experimentSchema,
  methodSchema,
  stageChanges,
  stageNames,
  isOneStep,
  completionErrors,
  type Experiment,
} from "../../lab";
import { nhekRecord } from "../../protocols";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
type Stored = {
  id: string;
  kind: string;
  data: string;
  version: number;
  updated: string;
};

export async function GET(request: Request) {
  const user = await getLocalUser();
  if (!user) return json({ error: "请通过本地启动程序访问" }, 401);
  const revision = new URL(request.url).searchParams.get("revisions");
  const query = revision
    ? db.prepare(
          "SELECT id, kind, data, version, updated FROM records WHERE owner = ? AND kind = ? AND id LIKE ? ORDER BY version DESC",
        )
        .bind(user.userId, "revision", `${revision}:v%`)
    : db.prepare(
          "SELECT id, kind, data, version, updated FROM records WHERE owner = ? AND kind IN ('experiment','method') ORDER BY updated DESC",
        )
        .bind(user.userId);
  const rows = await query.all<Stored>();
  const records = rows.results.map((row) => ({
    ...row,
    data: JSON.parse(row.data),
  }));
  return json(
    revision
      ? records
      : [nhekRecord, ...records.filter((row) => row.id !== nhekRecord.id)],
  );
}

export async function POST(request: Request) {
  const user = await getLocalUser();
  if (!user) return json({ error: "请通过本地启动程序访问" }, 401);
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return json({ error: "请求来源不匹配" }, 403);
  try {
    const text = await request.text();
    if (text.length > 1500000)
      return json({ error: "单条记录过大，请将原始文件作为附件上传" }, 413);
    const body = JSON.parse(text);
    if (body.id === nhekRecord.id)
      return json({ error: "预置方法版本已固定，请另存新版本" }, 400);
    if (
      !/^(EXP|METHOD)-[a-zA-Z0-9-]{1,80}$/.test(body.id) ||
      !["experiment", "method"].includes(body.kind) ||
      !Number.isInteger(body.version) ||
      body.version < 0
    )
      return json({ error: "记录编号或版本无效" }, 400);
    const parsed = (
      body.kind === "experiment" ? experimentSchema : methodSchema
    ).safeParse(body.data);
    if (!parsed.success)
      return json(
        { error: parsed.error.issues.map((issue) => issue.message).join("；") },
        400,
      );
    const previous = await db.prepare(
        "SELECT id, kind, data, version, updated FROM records WHERE id = ? AND owner = ?",
      )
      .bind(body.id, user.userId)
      .first<Stored>();
    if (
      (!previous && body.version !== 0) ||
      (previous && previous.version !== body.version)
    )
      return json(
        { error: "其他窗口已更新这条记录。请导出当前草稿，再载入本地已保存版本。" },
        409,
      );
    if (previous && (body.kind === "method" || previous.kind !== body.kind))
      return json({ error: "方法版本不可覆盖，请另存新版本" }, 400);
    const now = new Date().toISOString();
    const data = parsed.data;
    if (body.kind === "experiment") {
      const next = data as Experiment;
      const old = previous ? (JSON.parse(previous.data) as Experiment) : null;
      if (
        old &&
        isOneStep(old) !== isOneStep(next) &&
        (old.rt.length || Object.keys(old.wells).length)
      )
        return json(
          { error: "已有反应或孔位的实验需沿用原流程，请为另一流程新建实验" },
          400,
        );
      const labels = stageNames(next);
      const changed = old ? stageChanges(old, next) : labels.map(() => true);
      const reason =
        typeof body.reason === "string"
          ? body.reason.trim().slice(0, 2000)
          : "";
      if (
        old?.complete.some(Boolean) &&
        !reason &&
        (changed.some(Boolean) ||
          old.complete.some((value, index) => value && !next.complete[index]))
      )
        return json({ error: "已有完成阶段，请填写本次修改原因" }, 400);
      for (let stage = 0; stage < 6; stage++) {
        if (old && changed.slice(0, stage).some(Boolean))
          next.review[stage] = true;
        if (next.complete[stage] && !next.review[stage]) {
          const errors = completionErrors(next, stage);
          if (errors.length) return json({ error: errors.join("；") }, 400);
        }
      }
      next.history = [
        ...(old?.history || []),
        {
          at: now,
          actor: user.displayName,
          reason: reason || (old ? "草稿自动保存" : "建立记录"),
          changes: changed.flatMap((yes, i) => (yes ? [labels[i]] : [])),
        },
      ];
      if (old) next.created = old.created;
    }
    const serialized = JSON.stringify(data);
    if (!previous) {
      const inserted = await db.prepare(
          "INSERT OR IGNORE INTO records (id, owner, kind, version, data, updated) VALUES (?, ?, ?, 1, ?, ?)",
        )
        .bind(body.id, user.userId, body.kind, serialized, now)
        .run();
      if (!inserted.meta.changes)
        return json({ error: "编号已存在，请刷新后重试" }, 409);
    } else {
      // Snapshot and optimistic update execute as one SQLite transaction.
      const result = await db.batch([
        db.prepare(
            "INSERT OR IGNORE INTO records (id, owner, kind, version, data, updated) SELECT id || ':v' || version, owner, 'revision', version, data, updated FROM records WHERE id = ? AND owner = ? AND version = ?",
          )
          .bind(body.id, user.userId, body.version),
        db.prepare(
            "UPDATE records SET data = ?, version = version + 1, updated = ? WHERE id = ? AND owner = ? AND version = ?",
          )
          .bind(serialized, now, body.id, user.userId, body.version),
      ]);
      if (!result[1].meta.changes)
        return json({ error: "发生版本冲突，请先备份草稿再载入本地已保存记录" }, 409);
    }
    return json({
      id: body.id,
      kind: body.kind,
      version: body.version + 1,
      updated: now,
      data,
    });
  } catch (error) {
    console.error("Record save failed", error);
    return json(
      { error: "保存失败，请检查格式后重试；当前草稿仍保留在页面中" },
      400,
    );
  }
}
