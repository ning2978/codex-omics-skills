"use client";
import { useState, useEffect } from "react";
import { mixCalculation, isOneStep, type Experiment } from "./lab";
type MixResult = { name: string; rows: ReturnType<typeof mixCalculation> };
export default function Mixes({
  experiment,
  stage,
  change,
}: {
  experiment: Experiment;
  stage: "rt" | "qpcr";
  change: (next: Experiment) => void;
}) {
  const [results, setResults] = useState<MixResult[]>([]);
  const [error, setError] = useState("");
  useEffect(
    () => setResults([]),
    [experiment.method, experiment.rt, experiment.wells],
  );
  const calculate = () => {
    try {
      const groups = new Map<
        string,
        { recipe: string; gene: string; count: number }
      >();
      const assignments =
        stage === "rt"
          ? experiment.rt.map((r) => ({ recipe: r.recipe, gene: "" }))
          : Object.values(experiment.wells);
      if (!assignments.length) throw new Error("请先登记反应或分配孔位");
      for (const item of assignments) {
        const key = `${item.recipe}/${item.gene}`;
        const old = groups.get(key);
        groups.set(key, {
          recipe: item.recipe,
          gene: item.gene,
          count: (old?.count || 0) + 1,
        });
      }
      const next = [...groups.values()].map((group) => {
        const recipe = experiment.method.recipes.find(
          (r) => r.id === group.recipe && r.stage === stage,
        );
        if (!recipe) throw new Error("存在未选择有效体系的反应 / 孔位");
        return {
          name:
            recipe.name +
            (group.gene
              ? " · " +
                experiment.primers.find((p) => p.id === group.gene)?.name
              : ""),
          rows: mixCalculation(recipe, group.count, experiment.method.loss),
        };
      });
      setResults(next);
      setError("");
    } catch (error) {
      setError((error as Error).message);
      setResults([]);
    }
  };
  return (
    <div className="subcard">
      <div className="section-heading">
        <div>
          <h3>混合液计算</h3>
          <p className="muted">
            额外损耗 {experiment.method.loss}% ·
            共用组分计入损耗，逐孔组分单独列出
          </p>
        </div>
        <button onClick={calculate}>计算配液量</button>
      </div>
      <p className="muted">
        {isOneStep(experiment)
          ? "共用混合液按基因和体系分别计算。逐孔加入RNA，NTC用等体积水。改变模板体积时同步修改水量及体系，并核对20 µL总量。"
          : "RNA和补水量不同的逆转录反应，请配置不同体系；逐孔组分需取消共用混合液。计算前核对方法中的体积与实际投入量。"}
      </p>
      {error && <p className="error">{error}</p>}
      {results.map((result, i) => (
        <div key={i}>
          <h4>
            {result.name} · {result.rows[0]?.count} 反应
          </h4>
          <table>
            <thead>
              <tr>
                <th>组分</th>
                <th>单反应 µL</th>
                <th>加入方式</th>
                <th>合计 µL</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.volume}</td>
                  <td>{row.shared ? "共用混合液" : "逐孔加入"}</td>
                  <td>{row.amount.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {!!results.length && (
        <button
          className="primary"
          onClick={() => {
            change({
              ...experiment,
              run: {
                ...experiment.run,
                [stage + "Mix"]: JSON.stringify({
                  at: new Date().toISOString(),
                  method: experiment.method,
                  results,
                }),
              },
            });
            setResults([]);
          }}
        >
          确认配液记录
        </button>
      )}
      {experiment.run[stage + "Mix"] && (
        <details>
          <summary>查看已确认配液快照</summary>
          <pre>
            {JSON.stringify(JSON.parse(experiment.run[stage + "Mix"]), null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
