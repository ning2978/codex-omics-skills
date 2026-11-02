"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlaskConical,
  LayoutDashboard,
  BookOpen,
  Archive,
  Plus,
  Search,
  ChevronRight,
  HardDrive,
  Dna,
  ArrowUpRight,
} from "lucide-react";
import {
  stageNames,
  isOneStep,
  newExperiment,
  cloneExperiment,
  uid,
  stageChanges,
  experimentSchema,
  defaultMethod,
  type Experiment,
  type Method,
  type RecordItem,
} from "./lab";
import { nhekMethod } from "./protocols";
import { demoExperiment } from "./demo";
import { download } from "./download";
import Editor from "./editor";
import { MethodEditor } from "./components";
import Report from "./report";

type FileInfo = {
  id: string;
  name: string;
  size: number;
  stage: string;
  created: string;
};
async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...options,
    signal: AbortSignal.timeout(path === "/api/files" ? 120000 : 30000),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      (result as { error?: string }).error || "网络请求失败，请重试",
    );
  return result as T;
}
export default function Workbench({ name }: { name: string }) {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [item, setItem] = useState<RecordItem | null>(null);
  const [view, setView] = useState("dashboard");
  const [stage, setStage] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("正在连接本地数据库");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [method, setMethod] = useState<Method>(structuredClone(nhekMethod));
  const [imported, setImported] = useState<Experiment | null>(null);
  const [revisions, setRevisions] = useState<RecordItem[]>([]);
  const current = useRef<RecordItem | null>(null);
  const dirty = useRef(false);
  const saving = useRef<Promise<boolean> | null>(null);
  const generation = useRef(0);
  const halted = useRef(false);
  const reason = useRef("");
  const experiments = records.filter((r) => r.kind === "experiment");
  const methods = records.filter((r) => r.kind === "method");
  const experiment = item?.data as Experiment | undefined;
  const install = (next: RecordItem | null) => {
    current.current = next;
    setItem(next);
  };
  const refresh = useCallback(async () => {
    try {
      setRecords(await api<RecordItem[]>("/api/records"));
      setStatus("本地数据库已连接");
    } catch (error) {
      setNotice((error as Error).message);
      setStatus("连接失败");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    if (saving.current) {
      await saving.current;
      if (dirty.current && !halted.current) return save();
      return !dirty.current;
    }
    const snapshot = current.current;
    if (!snapshot || !dirty.current) return true;
    const captured = generation.current;
    setStatus("正在保存…");
    halted.current = false;
    const operation = (async () => {
      try {
        const result: RecordItem = await api<RecordItem>("/api/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...snapshot, reason: reason.current }),
        });
        setRecords((rows) => [
          result,
          ...rows.filter((row) => row.id !== result.id),
        ]);
        if (current.current?.id === snapshot.id) {
          if (generation.current === captured) {
            dirty.current = false;
            install(result);
          } else {
            const local = current.current.data as Experiment;
            const server = result.data as Experiment;
            install({
              ...result,
              data: {
                ...local,
                history: server.history,
                review: local.review.map(
                  (value, index) => value || server.review[index],
                ),
              },
            });
          }
        }
        setStatus(dirty.current ? "有新修改待保存" : "已保存到本机");
        return true;
      } catch (error) {
        halted.current = true;
        setStatus("保存未完成");
        setNotice((error as Error).message);
        return false;
      } finally {
        saving.current = null;
      }
    })();
    saving.current = operation;
    return operation;
  }, []);
  useEffect(() => {
    if (!dirty.current || halted.current) return;
    const timer = setTimeout(() => void save(), 1000);
    return () => clearTimeout(timer);
  }, [item, save]);
  const edit = (next: Experiment) => {
    const old = current.current?.data as Experiment | undefined;
    if (!old || !current.current) return;
    if (
      isOneStep(old) !== isOneStep(next) &&
      (old.rt.length || Object.keys(old.wells).length)
    ) {
      setNotice("已有反应或孔位的实验需沿用原流程，请为另一流程新建实验");
      return;
    }
    const changed = stageChanges(old, next);
    if (
      old.complete.some(Boolean) &&
      changed.some(Boolean) &&
      !reason.current
    ) {
      const value = prompt("这条记录已有完成阶段，请填写本次修改原因");
      if (!value?.trim()) return;
      reason.current = value.trim();
    }
    next.review = next.review.map(
      (value, index) => value || changed.slice(0, index).some(Boolean),
    );
    dirty.current = true;
    generation.current++;
    halted.current = false;
    setStatus("等待保存");
    install({ ...current.current, data: next });
  };
  const navigate = async (next: string) => {
    if (!(await save()) || dirty.current) return;
    setView(next);
    setNotice("");
  };
  const open = async (record: RecordItem) => {
    if (!(await save()) || dirty.current) return;
    dirty.current = false;
    halted.current = false;
    reason.current = "";
    install(record);
    setView("editor");
    setStage(0);
    setRevisions([]);
    setFiles([]);
    setNotice("");
    setStatus("已保存到本机");
    try {
      const loadedFiles = await api<FileInfo[]>(
        "/api/files?experiment=" + encodeURIComponent(record.id),
      );
      if (current.current?.id === record.id) setFiles(loadedFiles);
    } catch (error) {
      setNotice((error as Error).message);
    }
  };
  const create = async (data = newExperiment(nhekMethod)) => {
    if (!(await save()) || dirty.current) return;
    const record: RecordItem = {
      id: uid("EXP"),
      kind: "experiment",
      version: 0,
      updated: new Date().toISOString(),
      data,
    };
    reason.current = "";
    install(record);
    dirty.current = true;
    generation.current++;
    halted.current = false;
    setView("editor");
    setStage(0);
    setFiles([]);
    setRevisions([]);
    setNotice("");
    await save();
  };
  const saveMethod = async (data: Method) => {
    try {
      const version = String(
        Math.max(
          0,
          ...methods
            .filter((m) => m.data.name === data.name)
            .map((m) => Number((m.data as Method).version) || 0),
        ) + 1,
      );
      const result = await api<RecordItem>("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: uid("METHOD"),
          kind: "method",
          version: 0,
          data: { ...data, version },
        }),
      });
      setRecords((rows) => [result, ...rows]);
      setNotice(`方法已保存为 v${version}，历史版本保留`);
    } catch (error) {
      setNotice((error as Error).message);
    }
  };
  const backup = () => {
    if (item)
      download(
        item.id + ".json",
        JSON.stringify(
          {
            format: "qrtpcr-notebook",
            version: 1,
            record: item,
            attachments: files,
          },
          null,
          2,
        ),
      );
  };
  const importFile = async (file: File) => {
    try {
      if (file.size > 1500000)
        throw new Error("备份超过单条记录的 1.5 MB 上限");
      const envelope = JSON.parse(await file.text());
      if (envelope.format !== "qrtpcr-notebook" || envelope.version !== 1)
        throw new Error("不支持此备份格式");
      const parsed = experimentSchema.safeParse(envelope.record?.data);
      if (!parsed.success)
        throw new Error(
          "备份校验失败 · " +
            parsed.error.issues.map((i) => i.message).join("；"),
        );
      setImported(parsed.data as Experiment);
      setNotice("");
    } catch (error) {
      setNotice((error as Error).message);
    }
  };
  const restore = async () => {
    if (!imported) return;
    const restored = structuredClone(imported);
    restored.name += " · 恢复副本";
    restored.complete = Array(6).fill(false);
    restored.review = Array(6).fill(true);
    restored.sourceHistory = [
      ...(restored.sourceHistory || []),
      ...restored.history,
    ];
    restored.note +=
      "\n从 JSON 备份恢复，来源录入时间 " +
      restored.created +
      "。附件需单独重新上传。";
    await create(restored);
    setImported(null);
  };
  const upload = async (file: File) => {
    if (!(await save()) || dirty.current || !current.current) return;
    if (file.size > 25 * 1024 * 1024) {
      setNotice("单个附件上限 25 MB");
      return;
    }
    const experimentId = current.current.id;
    const form = new FormData();
    form.set("file", file);
    form.set("experiment", experimentId);
    form.set("stage", String(stage));
    setNotice("正在上传附件…");
    try {
      const added = await api<FileInfo>("/api/files", {
        method: "POST",
        body: form,
      });
      if (current.current?.id === experimentId)
        setFiles((rows) => [added, ...rows]);
      setNotice("附件已保存");
    } catch (error) {
      setNotice((error as Error).message);
    }
  };
  const activeCount = experiments.filter(
    (r) =>
      !(r.data as Experiment).complete.every(Boolean) ||
      (r.data as Experiment).review.some(Boolean),
  ).length;
  const shown = experiments.filter((r) =>
    [
      r.id,
      r.data.name,
      (r.data as Experiment).project,
      ...(r.data as Experiment).samples.map((s) => s.group),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="app-shell">
        <aside className="sidebar">
          <a
            className="brand"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              void navigate("dashboard");
            }}
          >
            <span className="brand-icon">
              <Dna size={25} />
            </span>
            <span>
              Amplify<small>qRT-PCR 实验工作台</small>
            </span>
          </a>
          <div className="workspace-label">
            个人实验空间 <span>LOCAL</span>
          </div>
          <nav>
            <button
              className={view === "dashboard" ? "active" : ""}
              onClick={() => navigate("dashboard")}
            >
              <LayoutDashboard size={18} />
              实验概览
            </button>
            <button
              className={view === "archive" ? "active" : ""}
              onClick={() => navigate("archive")}
            >
              <Archive size={18} />
              实验档案<span className="nav-count">{experiments.length}</span>
            </button>
            <button
              className={view === "methods" ? "active" : ""}
              onClick={() => navigate("methods")}
            >
              <BookOpen size={18} />
              方法库
            </button>
          </nav>
          <div className="sidebar-note">
            <FlaskConical size={23} />
            <strong>让每一步都有迹可循</strong>
            <p>从一份 RNA 到每一个孔位，完整保留你的实验过程。</p>
            <span>RNA → 一步法 qRT-PCR</span>
          </div>
          <div className="profile">
            <span>{name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{name}</strong>
              <small>本机独立存储 · 无需登录</small>
            </div>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumb">
              实验工作台 <ChevronRight size={14} />
              <strong>
                {view === "editor"
                  ? experiment?.name
                  : view === "methods"
                    ? "方法库"
                    : view === "archive"
                      ? "实验档案"
                      : "实验概览"}
              </strong>
            </div>
            <div className="cloud-status" role="status">
              <HardDrive size={16} />
              {status}
            </div>
          </header>
          <main>
            {notice && (
              <div className="notice global-notice" role="alert">
                <span>{notice}</span>
                <button onClick={() => setNotice("")}>关闭</button>
              </div>
            )}
            {imported && (
              <div className="card import-preview">
                <p className="eyebrow">IMPORT PREVIEW</p>
                <h2>{imported.name}</h2>
                <p>
                  {imported.samples.length} 个样本 · {imported.rt.length} 个反应
                  · {Object.keys(imported.wells).length} 个孔位
                </p>
                <p>
                  恢复为独立副本，保留内部来源编号与数据。完成状态将重新核对，附件从原始备份单独上传。
                </p>
                <button className="primary" onClick={restore}>
                  确认恢复副本
                </button>
                <button onClick={() => setImported(null)}>取消</button>
              </div>
            )}
            {(view === "dashboard" || view === "archive") && (
              <>
                <section className="page-heading">
                  <div>
                    <p className="eyebrow">YOUR MOLECULAR NOTEBOOK</p>
                    <h1>
                      {view === "dashboard"
                        ? "每一次扩增，都有完整记录。"
                        : "实验档案"}
                    </h1>
                    <p className="muted">
                      把样本、操作与结果连在一起，让实验过程清晰可追溯。
                    </p>
                  </div>
                  <button className="primary large" onClick={() => create()}>
                    <Plus size={18} />
                    新建实验
                  </button>
                </section>
                {view === "dashboard" && (
                  <>
                    <div className="stats">
                      <div>
                        <span>全部实验</span>
                        <strong>
                          {experiments.length.toString().padStart(2, "0")}
                        </strong>
                        <small>你的实验记录</small>
                      </div>
                      <div>
                        <span>进行中 / 待复核</span>
                        <strong>
                          {activeCount.toString().padStart(2, "0")}
                        </strong>
                        <small>接着上次的进度继续</small>
                      </div>
                      <div>
                        <span>已归档完成</span>
                        <strong>
                          {(experiments.length - activeCount)
                            .toString()
                            .padStart(2, "0")}
                        </strong>
                        <small>每个阶段均已核对</small>
                      </div>
                      <div>
                        <span>方法版本</span>
                        <strong>
                          {methods.length.toString().padStart(2, "0")}
                        </strong>
                        <small>可复用、可追溯</small>
                      </div>
                    </div>
                    <section className="workflow-banner">
                      <div>
                        <span className="eyebrow">ONE CONNECTED WORKFLOW</span>
                        <h2>从样本开始，走完每一步。</h2>
                        <p>六个阶段，一份连续的实验记录。</p>
                      </div>
                      <div className="workflow-mini">
                        {["样本", "RNA", "配板", "qRT-PCR"].map((label, i) => (
                          <div key={label}>
                            <span>{String(i + 1).padStart(2, "0")}</span>
                            <strong>{label}</strong>
                            {i < 3 && <ChevronRight size={16} />}
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                )}
                <section className="card records">
                  <div className="section-heading">
                    <div>
                      <h2>{view === "dashboard" ? "最近实验" : "所有实验"}</h2>
                      <p className="muted">按最近更新时间排序</p>
                    </div>
                    <div className="actions">
                      <label className="search">
                        <Search size={16} />
                        <input
                          aria-label="搜索实验"
                          placeholder="搜索名称、分组或编号"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </label>
                      <label className="button">
                        恢复备份
                        <input
                          hidden
                          type="file"
                          accept=".json"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void importFile(file);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  {loading ? (
                    <div className="empty">正在读取本机实验记录…</div>
                  ) : !shown.length ? (
                    <div className="empty">
                      <div className="empty-icon">
                        <FlaskConical size={32} />
                      </div>
                      <h3>
                        {search ? "没有匹配的实验" : "开始你的第一份实验记录"}
                      </h3>
                      <p>
                        新建实验后，从样本登记开始；也可以加载演示数据熟悉流程。
                      </p>
                      <div className="actions">
                        <button className="primary" onClick={() => create()}>
                          新建实验
                        </button>
                        <button onClick={() => create(demoExperiment())}>
                          体验演示数据
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="experiment-list">
                      {shown.map((record) => {
                        const data = record.data as Experiment;
                        return (
                          <button
                            className="experiment-row"
                            key={record.id}
                            onClick={() => open(record)}
                          >
                            <span className="experiment-icon">
                              <FlaskConical size={22} />
                            </span>
                            <div className="experiment-main">
                              <strong>
                                {data.name}
                                {data.demo && <span className="tag">演示</span>}
                              </strong>
                              <small>
                                {data.date || "日期未记录"} ·{" "}
                                {data.project || "未设项目"} ·{" "}
                                {data.samples.length} 个样本
                              </small>
                              <span className="identifier">{record.id}</span>
                            </div>
                            <div className="progress-block">
                              <div className="progress-bars">
                                {stageNames(data).map((s, i) => (
                                  <span
                                    key={s}
                                    title={`${s} ${data.review[i] ? "待复核" : data.complete[i] ? "完成" : "草稿"}`}
                                    className={
                                      data.review[i]
                                        ? "review"
                                        : data.complete[i]
                                          ? "done"
                                          : ""
                                    }
                                  />
                                ))}
                              </div>
                              <small>
                                {
                                  data.complete.filter(
                                    (value, i) => value && !data.review[i],
                                  ).length
                                }{" "}
                                / 6 阶段完成
                              </small>
                            </div>
                            <ArrowUpRight size={18} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
                <p className="footer-note">
                  个人本地空间 · 记录与附件保存在本机 · 所有时间按上海时区显示
                </p>
              </>
            )}
            {view === "methods" && (
              <>
                <section className="page-heading">
                  <div>
                    <p className="eyebrow">PROTOCOL LIBRARY</p>
                    <h1>常用方法，逐版留存。</h1>
                    <p className="muted">
                      保存后形成独立版本，实验引用当时的快照。
                    </p>
                  </div>
                </section>
                <div className="method-layout">
                  <section className="card">
                    <h2>已保存版本</h2>
                    {!methods.length && (
                      <p className="empty">配置第一份常用方法。</p>
                    )}
                    {methods.map((m) => (
                      <button
                        className="method-item"
                        key={m.id}
                        onClick={() =>
                          setMethod(structuredClone(m.data as Method))
                        }
                      >
                        <BookOpen size={18} />
                        <span>
                          {m.data.name}
                          <small>
                            v{(m.data as Method).version} ·{" "}
                            {new Date(m.updated).toLocaleDateString("zh-CN", {
                              timeZone: "Asia/Shanghai",
                            })}
                          </small>
                        </span>
                      </button>
                    ))}
                    <button onClick={() => setMethod(defaultMethod())}>
                      ＋ 新方法
                    </button>
                  </section>
                  <section className="card">
                    <h2>方法编辑</h2>
                    <button
                      className="primary"
                      onClick={() => {
                        const data = newExperiment(method);
                        data.name = method.name + " · 新实验";
                        void create(data);
                      }}
                    >
                      按此方法新建实验
                    </button>
                    <MethodEditor method={method} onChange={setMethod} />
                    <button
                      className="primary"
                      onClick={() => saveMethod(method)}
                    >
                      另存新版本
                    </button>
                  </section>
                </div>
              </>
            )}
            {view === "editor" && experiment && item && (
              <>
                <section className="page-heading editor-heading">
                  <div>
                    <p className="eyebrow">
                      EXPERIMENT NOTEBOOK {experiment.demo ? "· 演示数据" : ""}
                    </p>
                    <h1>{experiment.name}</h1>
                    <p className="identifier">
                      {item.id} · 已保存版本 {item.version}
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      onClick={() => {
                        halted.current = false;
                        void save();
                      }}
                    >
                      立即保存 / 重试
                    </button>
                    <button onClick={backup}>导出 JSON</button>
                    <button
                      onClick={async () => {
                        if (
                          !confirm(
                            "重新载入已保存版本前，将自动下载当前草稿备份。继续？",
                          )
                        )
                          return;
                        backup();
                        try {
                          const rows = await api<RecordItem[]>("/api/records");
                          const remote = rows.find((row) => row.id === item.id);
                          if (!remote) throw new Error("本地尚无此记录");
                          dirty.current = false;
                          halted.current = false;
                          reason.current = "";
                          install(remote);
                          setRecords(rows);
                          setNotice("已载入已保存版本");
                        } catch (error) {
                          setNotice((error as Error).message);
                        }
                      }}
                    >
                      载入已保存版本
                    </button>
                    <button onClick={() => window.print()}>打印报告</button>
                    <button onClick={() => create(cloneExperiment(experiment))}>
                      复制实验
                    </button>
                  </div>
                </section>
                <div className="stepper">
                  {stageNames(experiment).map((label, index) => (
                    <button
                      key={label}
                      className={`${stage === index ? "current" : ""} ${experiment.complete[index] && !experiment.review[index] ? "completed" : ""}`}
                      onClick={() => setStage(index)}
                    >
                      <span>
                        {experiment.review[index]
                          ? "!"
                          : experiment.complete[index]
                            ? "✓"
                            : index + 1}
                      </span>
                      <strong>{label}</strong>
                    </button>
                  ))}
                </div>
                {experiment.review.some(Boolean) && (
                  <div className="notice warning">
                    上游内容有变更，请按流程复核标记“!”的阶段。
                  </div>
                )}
                <section className="card editor-card">
                  <Editor
                    key={stage}
                    experiment={experiment}
                    stage={stage}
                    change={edit}
                    methods={methods}
                    saveMethod={saveMethod}
                  />
                </section>
                <section className="card">
                  <div className="section-heading">
                    <div>
                      <h2>原始文件与附件</h2>
                      <p className="muted">
                        上传到当前阶段 · 每个文件最多 25 MB · 附件单独下载备份
                      </p>
                    </div>
                    <label className="button">
                      ＋ 上传附件
                      <input
                        hidden
                        type="file"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void upload(file);
                        }}
                      />
                    </label>
                  </div>
                  {!files.length ? (
                    <p className="muted">
                      检测截图、仪器原始文件和实验照片会保存在这里。
                    </p>
                  ) : (
                    files.map((file) => (
                      <a
                        className="file-row"
                        key={file.id}
                        href={"/api/files?id=" + encodeURIComponent(file.id)}
                        download
                      >
                        <span>
                          {file.name}
                          <small>
                            {stageNames(experiment)[Number(file.stage)]} ·{" "}
                            {(file.size / 1024).toFixed(1)} KB
                          </small>
                        </span>
                        <span>下载 ↗</span>
                      </a>
                    ))
                  )}
                </section>
                <section className="card">
                  {experiment.sourceHistory?.length ? (
                    <details>
                      <summary>
                        备份来源历史 · {experiment.sourceHistory.length} 条
                      </summary>
                      <pre>
                        {JSON.stringify(experiment.sourceHistory, null, 2)}
                      </pre>
                    </details>
                  ) : null}
                  <details>
                    <summary>
                      修改历史 · {experiment.history.length} 次保存
                    </summary>
                    {experiment.history
                      .slice()
                      .reverse()
                      .map((entry, index) => (
                        <div className="history-row" key={index}>
                          <strong>{entry.reason}</strong>
                          <small>
                            {new Date(entry.at).toLocaleString("zh-CN", {
                              timeZone: "Asia/Shanghai",
                            })}{" "}
                            · {entry.actor}
                          </small>
                          <p>{entry.changes.join(" / ") || "阶段核对"}</p>
                        </div>
                      ))}
                    <button
                      onClick={async () => {
                        try {
                          setRevisions(
                            await api<RecordItem[]>(
                              "/api/records?revisions=" +
                                encodeURIComponent(item.id),
                            ),
                          );
                        } catch (error) {
                          setNotice((error as Error).message);
                        }
                      }}
                    >
                      载入历史版本快照
                    </button>
                    {revisions.map((revision) => (
                      <button
                        key={revision.id}
                        onClick={() =>
                          download(
                            revision.id + ".json",
                            JSON.stringify(
                              {
                                format: "qrtpcr-notebook",
                                version: 1,
                                record: { ...revision, kind: "experiment" },
                                attachments: [],
                              },
                              null,
                              2,
                            ),
                          )
                        }
                      >
                        导出 v{revision.version}
                      </button>
                    ))}
                  </details>
                </section>
                <Report experiment={experiment} id={item.id} files={files} />
              </>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
