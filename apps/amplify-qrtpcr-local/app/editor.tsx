"use client";
import { useState, useEffect } from "react";
import {
  type Experiment,
  type Method,
  type RecordItem,
  type Row,
  rnaCalculation,
  uid,
  completionErrors,
  stageNames,
  isOneStep,
} from "./lab";
import { Fields, Picker, MethodEditor } from "./components";
import {
  infoFields,
  sampleFields,
  qcFields,
  rtFields,
  primerFields,
  runFields,
} from "./fields";
import OneStep from "./one-step";
import Plate from "./plate";
import Results from "./results";
import Mixes from "./mixes";
import { download } from "./download";

export default function Editor({
  experiment,
  stage,
  change,
  methods,
  saveMethod,
}: {
  experiment: Experiment;
  stage: number;
  change: (next: Experiment) => void;
  methods: RecordItem[];
  saveMethod: (method: Method) => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const [calculation, setCalculation] = useState<{
    id: string;
    result: ReturnType<typeof rnaCalculation>;
  } | null>(null);
  useEffect(() => setCalculation(null), [experiment.samples, experiment.rt]);
  const rowChange = (
    list: "samples" | "rt" | "primers",
    id: string,
    key: string,
    value: string,
  ) =>
    change({
      ...experiment,
      [list]: experiment[list].map((row) =>
        row.id === id ? { ...row, [key]: value } : row,
      ),
    });
  const remove = (list: "samples" | "rt" | "primers", id: string) => {
    if (
      (list === "samples" &&
        (experiment.rt.some((r) => r.sample === id) ||
          Object.values(experiment.wells).some((w) => w.rna === id))) ||
      (list === "rt" &&
        Object.values(experiment.wells).some((w) => w.cdna === id)) ||
      (list === "primers" &&
        Object.values(experiment.wells).some((w) => w.gene === id))
    )
      return setMessage("此记录已被下游引用，请先解除引用");
    if (confirm("删除这条草稿记录？"))
      change({
        ...experiment,
        [list]: experiment[list].filter((row) => row.id !== id),
      });
  };
  const calculate = (reaction: Row) => {
    try {
      const sample = experiment.samples.find((s) => s.id === reaction.sample);
      if (!sample) throw new Error("请先选择 RNA 来源");
      if (!reaction.other?.trim())
        throw new Error("请填写其他组分合计体积，若为零请填 0");
      setCalculation({
        id: reaction.id,
        result: rnaCalculation(
          sample.concentration,
          sample.unit,
          reaction.mass,
          reaction.total,
          Number(reaction.other),
        ),
      });
      setMessage("");
    } catch (error) {
      setMessage((error as Error).message);
    }
  };
  const qcNotice = (sample: Row) => {
    const m = experiment.method;
    const notices: string[] = [];
    if (
      sample.ratio280 &&
      m.ratio280Min &&
      Number(sample.ratio280) < Number(m.ratio280Min)
    )
      notices.push("A260/A280 低于方法下限");
    if (
      sample.ratio280 &&
      m.ratio280Max &&
      Number(sample.ratio280) > Number(m.ratio280Max)
    )
      notices.push("A260/A280 高于方法上限");
    if (
      sample.ratio230 &&
      m.ratio230Min &&
      Number(sample.ratio230) < Number(m.ratio230Min)
    )
      notices.push("A260/A230 低于方法下限");
    return notices.join(" · ") || "请结合检测结果与方法要求记录质检判断";
  };
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">STEP {String(stage + 1).padStart(2, "0")}</p>
          <h2>{stageNames(experiment)[stage]}</h2>
        </div>
        <span className={`tag ${experiment.review[stage] ? "warning" : ""}`}>
          {experiment.review[stage]
            ? "需要复核"
            : experiment.complete[stage]
              ? "已完成"
              : "草稿"}
        </span>
      </div>
      {message && (
        <div className="notice" role="alert">
          {message}
          <button onClick={() => setMessage("")}>关闭</button>
        </div>
      )}
      {stage === 0 && (
        <>
          <Fields
            fields={infoFields}
            value={experiment}
            onChange={(key, value) => change({ ...experiment, [key]: value })}
          />
          <p className="muted">
            录入时间{" "}
            {new Date(experiment.created).toLocaleString("zh-CN", {
              timeZone: "Asia/Shanghai",
            })}{" "}
            · 实验日期可与录入日期不同
          </p>
          <details className="method-details">
            <summary>
              方法快照与反应体系 · {experiment.method.name} / v
              {experiment.method.version}
            </summary>
            <div className="fields">
              <Picker
                label="载入已保存方法版本"
                value=""
                options={methods.map((m) => ({
                  id: m.id,
                  name: `${m.data.name} · v${(m.data as Method).version}`,
                }))}
                onChange={(id) => {
                  const method = methods.find((m) => m.id === id);
                  if (
                    method &&
                    confirm(
                      "载入该版本作为实验方法快照？已有下游记录将标记复核。",
                    )
                  )
                    change({
                      ...experiment,
                      method: structuredClone(method.data as Method),
                    });
                }}
              />
            </div>
            <MethodEditor
              method={experiment.method}
              onChange={(method) => change({ ...experiment, method })}
            />
            <button
              className="primary"
              onClick={() => saveMethod(experiment.method)}
            >
              保存为方法库新版本
            </button>
          </details>
        </>
      )}
      {(stage === 1 || stage === 2) && (
        <>
          {stage === 1 && (
            <div className="actions">
              <button
                className="primary"
                onClick={() =>
                  change({
                    ...experiment,
                    samples: [
                      ...experiment.samples,
                      {
                        id: uid("SAMPLE"),
                        rnaId: uid("RNA"),
                        name: "",
                        unit: "ng/µL",
                      },
                    ],
                  })
                }
              >
                ＋ 添加样本
              </button>
            </div>
          )}
          {!experiment.samples.length && (
            <div className="empty">
              先在“样本与抽提”建立样本，后续检测结果会关联到同一份 RNA。
            </div>
          )}
          {experiment.samples.map((sample, index) => (
            <details className="record-card" key={sample.id} open={index === 0}>
              <summary>
                <span className="number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{sample.name || "待命名样本"}</strong>
                <span className="muted">
                  {sample.group || "未分组"} · 生物学重复 {sample.bio || "—"}
                </span>
              </summary>
              <div className="record-body">
                <p className="identifier">
                  {sample.id}
                  <br />
                  {sample.rnaId}
                </p>
                <Fields
                  fields={stage === 1 ? sampleFields : qcFields}
                  value={sample}
                  onChange={(key, value) =>
                    rowChange("samples", sample.id, key, value)
                  }
                />
                {stage === 2 && <p className="notice">{qcNotice(sample)}</p>}
                {stage === 1 && (
                  <>
                    <details>
                      <summary>查看参考抽提方法</summary>
                      <p className="prewrap">
                        {experiment.method.extraction || "尚未配置参考方法"}
                      </p>
                    </details>
                    <button
                      className="danger"
                      onClick={() => remove("samples", sample.id)}
                    >
                      删除样本
                    </button>
                  </>
                )}
              </div>
            </details>
          ))}
        </>
      )}
      {stage === 3 && isOneStep(experiment) && (
        <OneStep experiment={experiment} change={change} />
      )}
      {stage === 3 && !isOneStep(experiment) && (
        <>
          <button
            className="primary"
            onClick={() =>
              change({
                ...experiment,
                rt: [
                  ...experiment.rt,
                  {
                    id: uid("CDNA"),
                    name: "",
                    sample: "",
                    type: "逆转录",
                    dilution: "1",
                  },
                ],
              })
            }
          >
            ＋ 添加逆转录 / 无逆转录反应
          </button>
          {experiment.rt.map((reaction, index) => (
            <details
              className="record-card"
              key={reaction.id}
              open={index === 0}
            >
              <summary>
                <span className="number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{reaction.name || "待命名反应"}</strong>
                <span className="muted">{reaction.type}</span>
              </summary>
              <div className="record-body">
                <p className="identifier">{reaction.id}</p>
                <div className="fields">
                  <Picker
                    label="RNA 来源"
                    value={reaction.sample || ""}
                    options={experiment.samples.map((s) => ({
                      id: s.id,
                      name: `${s.name || s.id} · ${s.concentration || "未检测"} ${s.unit || ""}`,
                    }))}
                    onChange={(value) =>
                      rowChange("rt", reaction.id, "sample", value)
                    }
                  />
                  <Picker
                    label="逆转录体系"
                    value={reaction.recipe || ""}
                    options={experiment.method.recipes.filter(
                      (r) => r.stage === "rt",
                    )}
                    onChange={(value) =>
                      rowChange("rt", reaction.id, "recipe", value)
                    }
                  />
                </div>
                <Fields
                  fields={rtFields}
                  value={reaction}
                  onChange={(key, value) =>
                    rowChange("rt", reaction.id, key, value)
                  }
                />
                <div className="actions">
                  <button onClick={() => calculate(reaction)}>
                    计算 RNA 与补水量
                  </button>
                  <button
                    className="danger"
                    onClick={() => remove("rt", reaction.id)}
                  >
                    删除反应
                  </button>
                </div>
                {calculation?.id === reaction.id && (
                  <div className="notice">
                    <strong>
                      建议 RNA {calculation.result.rna.toFixed(3)} µL · 补水{" "}
                      {calculation.result.water.toFixed(3)} µL
                    </strong>
                    <p>
                      投入 {calculation.result.mass} ng · 总体积{" "}
                      {calculation.result.total} µL
                    </p>
                    <button
                      className="primary"
                      onClick={() => {
                        const result = calculation.result;
                        change({
                          ...experiment,
                          rt: experiment.rt.map((r) =>
                            r.id === reaction.id
                              ? {
                                  ...r,
                                  rnaVolume: String(result.rna),
                                  waterVolume: String(result.water),
                                  calculation: JSON.stringify({
                                    at: new Date().toISOString(),
                                    ...result,
                                  }),
                                }
                              : r,
                          ),
                        });
                        setCalculation(null);
                      }}
                    >
                      确认写入实际记录
                    </button>
                  </div>
                )}
                {reaction.calculation && (
                  <details>
                    <summary>已确认的 RNA 计算快照</summary>
                    <pre>
                      {JSON.stringify(
                        JSON.parse(reaction.calculation),
                        null,
                        2,
                      )}
                    </pre>
                  </details>
                )}
                <details>
                  <summary>参考逆转录程序</summary>
                  <p className="prewrap">
                    {experiment.method.rtProgram || "尚未配置"}
                  </p>
                </details>
              </div>
            </details>
          ))}
          <Mixes experiment={experiment} stage="rt" change={change} />
        </>
      )}
      {stage === 4 && (
        <>
          <details className="method-details">
            <summary>引物与内参库 · {experiment.primers.length} 组</summary>
            <button
              onClick={() =>
                change({
                  ...experiment,
                  primers: [
                    ...experiment.primers,
                    { id: uid("GENE"), name: "", type: "靶基因" },
                  ],
                })
              }
            >
              ＋ 添加引物
            </button>
            {experiment.primers.map((primer) => (
              <div className="subcard" key={primer.id}>
                <Fields
                  fields={primerFields}
                  value={primer}
                  onChange={(key, value) =>
                    rowChange("primers", primer.id, key, value)
                  }
                />
                <button
                  className="danger"
                  onClick={() => remove("primers", primer.id)}
                >
                  删除引物
                </button>
              </div>
            ))}
          </details>
          <p className="identifier">板编号 {experiment.plateId}</p>
          <Plate experiment={experiment} change={change} />
          <Mixes experiment={experiment} stage="qpcr" change={change} />
        </>
      )}
      {stage === 5 && (
        <>
          {isOneStep(experiment) && experiment.method.runDefaults && (
            <div className="notice">
              <p>
                {experiment.method.runDefaults.instrument} ·{" "}
                {experiment.method.runDefaults.volume} µL ·{" "}
                {experiment.method.runDefaults.detection}
                。核对本次实际设置后，可采用方法中的参考程序。
              </p>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "将当前方法参考程序写入本次上机设置？请确认仪器与实际操作一致。",
                    )
                  )
                    change({
                      ...experiment,
                      run: {
                        ...experiment.run,
                        ...experiment.method.runDefaults,
                        program: experiment.method.qpcrProgram,
                      },
                    });
                }}
              >
                确认采用参考上机设置
              </button>
            </div>
          )}
          <p className="identifier">运行编号 {experiment.runId}</p>
          <Fields
            fields={runFields}
            value={experiment.run}
            onChange={(key, value) =>
              change({
                ...experiment,
                run: { ...experiment.run, [key]: value },
              })
            }
          />
          <details>
            <summary>参考 qPCR 程序</summary>
            <p className="prewrap">
              {experiment.method.qpcrProgram || "尚未配置"}
            </p>
          </details>
          <Results experiment={experiment} change={change} />
        </>
      )}
      <div className="stage-footer">
        <p className="muted">草稿可以暂留空项，完成阶段时核对必要信息。</p>
        <button
          className="primary"
          onClick={() => {
            const errors = completionErrors(experiment, stage);
            if (errors.length) {
              setMessage(errors.join("；"));
              return;
            }
            const complete = [...experiment.complete];
            const review = [...experiment.review];
            complete[stage] = true;
            review[stage] = false;
            change({ ...experiment, complete, review });
            setMessage("本阶段已核对完成");
          }}
        >
          核对并完成本阶段
        </button>
      </div>
    </>
  );
}
