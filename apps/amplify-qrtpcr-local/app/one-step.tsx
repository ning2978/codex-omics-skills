"use client";
import { Fields } from "./components";
import { oneStepInput, type Experiment } from "./lab";
import { oneStepFields } from "./fields";

export default function OneStep({
  experiment,
  change,
}: {
  experiment: Experiment;
  change: (next: Experiment) => void;
}) {
  return (
    <>
      <p className="notice">
        一步法直接使用
        RNA，在同一反应孔连续完成逆转录和qPCR。请依据方法中的起始设定准备模板，并填写实际浓度、稀释倍数和体积。
      </p>
      {!experiment.samples.length && (
        <p className="empty">请先在“样本与抽提”登记样本。</p>
      )}
      {experiment.samples.map((sample) => {
        let summary = "填写浓度、实际稀释倍数和模板体积后显示投入量";
        try {
          const input = oneStepInput(sample);
          summary = `工作RNA浓度 ${input.concentration.toFixed(3)} ng/µL · 实际投入 ${input.mass.toFixed(3)} ng/孔`;
        } catch {
          /* Drafts may be incomplete. */
        }
        return (
          <section className="subcard" key={sample.id}>
            <h3>{sample.name || "未命名RNA"}</h3>
            <p className="identifier">{sample.rnaId || sample.id}</p>
            <p className="muted">
              原液 {sample.concentration || "未检测"} {sample.unit || ""}
            </p>
            <Fields
              fields={oneStepFields}
              value={sample}
              onChange={(key, value) =>
                change({
                  ...experiment,
                  samples: experiment.samples.map((row) =>
                    row.id === sample.id ? { ...row, [key]: value } : row,
                  ),
                })
              }
            />
            <p>{summary}</p>
          </section>
        );
      })}
      <details>
        <summary>参考逆转录阶段</summary>
        <p className="prewrap">{experiment.method.rtProgram}</p>
      </details>
    </>
  );
}
