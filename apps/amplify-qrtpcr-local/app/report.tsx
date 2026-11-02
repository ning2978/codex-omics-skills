import {
  type Experiment,
  stageNames,
  positions,
  templateName,
  isOneStep,
} from "./lab";
import {
  infoFields,
  oneStepFields,
  sampleFields,
  qcFields,
  rtFields,
  primerFields,
  runFields,
  methodFields,
  type Field,
} from "./fields";
function Values({
  fields,
  value,
}: {
  fields: Field[];
  value: Record<string, unknown>;
}) {
  return (
    <dl>
      {fields.map((field) => (
        <div key={field.key}>
          <dt>{field.label}</dt>
          <dd>{String(value[field.key] || "未记录")}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function Report({
  experiment,
  id,
  files,
}: {
  experiment: Experiment;
  id: string;
  files: { name: string; stage: string; created: string }[];
}) {
  return (
    <article className="print-report">
      <h1>{experiment.name}</h1>
      <p>
        {id} · {experiment.demo ? "演示数据" : "实验记录"}
      </p>
      <Values fields={infoFields} value={experiment} />
      <h2>阶段状态</h2>
      <p>
        {stageNames(experiment)
          .map(
            (stage, i) =>
              `${stage} ${experiment.review[i] ? "待复核" : experiment.complete[i] ? "完成" : "草稿"}`,
          )
          .join(" / ")}
      </p>
      <h2>方法快照</h2>
      <Values fields={methodFields} value={experiment.method} />
      {experiment.method.protocol && (
        <section>
          <h3>完整 Protocol 参考</h3>
          <p className="prewrap">{experiment.method.protocol}</p>
        </section>
      )}
      {experiment.method.recipes.map((r) => (
        <div key={r.id}>
          <h3>
            {r.name} · {r.total} µL
          </h3>
          {r.components.map((c) => (
            <p key={c.id}>
              {c.name} · {c.volume} µL · {c.shared ? "共用" : "逐孔"}
            </p>
          ))}
        </div>
      ))}
      <h2>样本 / RNA</h2>
      {experiment.samples.map((s) => (
        <section key={s.id}>
          <h3>{s.name}</h3>
          <p>
            {s.id} / {s.rnaId}
          </p>
          <Values fields={[...sampleFields, ...qcFields]} value={s} />
        </section>
      ))}
      <h2>
        {isOneStep(experiment) ? "RNA 上样准备 · 逆转录于上机完成" : "逆转录"}
      </h2>
      {isOneStep(experiment) &&
        experiment.samples.map((sample) => (
          <section key={sample.id}>
            <h3>{sample.name}</h3>
            <Values fields={oneStepFields} value={sample} />
          </section>
        ))}
      {experiment.rt.map((r) => (
        <section key={r.id}>
          <h3>{r.name}</h3>
          <p>
            {r.id} · 来源{" "}
            {experiment.samples.find((s) => s.id === r.sample)?.name} /{" "}
            {r.sample}
          </p>
          <Values fields={rtFields} value={r} />
          {r.calculation && <pre>{r.calculation}</pre>}
        </section>
      ))}
      <h2>引物</h2>
      {experiment.primers.map((p) => (
        <Values key={p.id} fields={primerFields} value={p} />
      ))}
      <h2>配板与结果</h2>
      <p>
        {experiment.plateId} / {experiment.runId}
      </p>
      <table>
        <thead>
          <tr>
            <th>孔</th>
            <th>{isOneStep(experiment) ? "RNA / 类型" : "cDNA / 类型"}</th>
            <th>基因</th>
            <th>重复</th>
            <th>Ct</th>
            <th>排除 / 备注</th>
          </tr>
        </thead>
        <tbody>
          {positions
            .filter((p) => experiment.wells[p])
            .map((p) => {
              const w = experiment.wells[p];
              return (
                <tr key={p}>
                  <td>{p}</td>
                  <td>
                    {templateName(experiment, w)} / {w.role}
                  </td>
                  <td>
                    {experiment.primers.find((g) => g.id === w.gene)?.name}
                  </td>
                  <td>{w.repeat}</td>
                  <td>{w.undetected ? "未检出" : w.ct || "未记录"}</td>
                  <td>
                    {w.excluded ? "排除 " + w.reason : ""} {w.note}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
      <Values fields={runFields} value={experiment.run} />
      {["rtMix", "qpcrMix"].map(
        (key) =>
          experiment.run[key] && (
            <section key={key}>
              <h3>{key === "rtMix" ? "逆转录" : "qPCR"} 配液快照</h3>
              <pre>{experiment.run[key]}</pre>
            </section>
          ),
      )}
      <h2>附件清单</h2>
      {files.map((f, i) => (
        <p key={i}>
          {f.name} · {stageNames(experiment)[Number(f.stage)]} · {f.created}
        </p>
      ))}
      <h2>修改历史</h2>
      {experiment.history.map((h, i) => (
        <p key={i}>
          {h.at} · {h.actor} · {h.reason} · {h.changes.join(" / ")}
        </p>
      ))}
    </article>
  );
}
