"use client";
import { useState } from "react";
import {
  blankWell,
  positions,
  assignWells,
  isOneStep,
  templateName,
  type Experiment,
  type Well,
} from "./lab";
import { Picker, Fields } from "./components";
import { rectangularWells } from "./plate-selection";

export default function Plate({
  experiment,
  change,
}: {
  experiment: Experiment;
  change: (next: Experiment) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<Well>(blankWell());
  const [message, setMessage] = useState("");
  const [anchor, setAnchor] = useState<string | null>(null);
  const [rangeStart, setRangeStart] = useState("A1");
  const [rangeEnd, setRangeEnd] = useState("A3");
  const clearSelection = () => {
    setSelected([]);
    setAnchor(null);
  };
  const addSelection = (batch: string[]) => {
    setSelected((current) =>
      positions.filter((p) => current.includes(p) || batch.includes(p)),
    );
    setMessage("");
  };
  const toggleGroup = (batch: string[]) => {
    setSelected((current) => {
      const remove = batch.every((p) => current.includes(p));
      return positions.filter((p) =>
        remove
          ? current.includes(p) && !batch.includes(p)
          : current.includes(p) || batch.includes(p),
      );
    });
    setAnchor(null);
    setMessage("");
  };
  const select = (position: string, extend: boolean) => {
    if (extend && anchor) {
      addSelection(rectangularWells(anchor, position));
      return;
    }
    if (!selected.length && experiment.wells[position])
      setDraft({ ...experiment.wells[position] });
    setAnchor(position);
    setMessage("");
    setSelected((current) =>
      current.includes(position)
        ? current.filter((p) => p !== position)
        : positions.filter((p) => current.includes(p) || p === position),
    );
  };
  const assign = () => {
    if (!selected.length) return setMessage("请先选择孔位");
    if (
      selected.some((p) => experiment.wells[p]) &&
      !confirm(
        "选中孔包含已有分配。确认替换模板、基因、对照和体系？对应 Ct 将清空。",
      )
    )
      return;
    if (
      !draft.gene ||
      !draft.recipe ||
      (draft.role !== "NTC" &&
        !(isOneStep(experiment) ? draft.rna : draft.cdna))
    )
      return setMessage("请选择模板、靶基因和 qPCR 体系");
    const wells = assignWells(experiment.wells, selected, draft);
    change({ ...experiment, wells });
    clearSelection();
    setMessage("已分配，技术重复按孔位顺序编号");
  };
  return (
    <>
      <div className="plate-tools">
        <span className="tag">96 WELL</span>
        <span>{Object.keys(experiment.wells).length} / 96 孔已分配</span>
        <span className="tag" role="status">已选 {selected.length} 孔</span>
        <button onClick={() => { setSelected([...positions]); setAnchor(null); }}>
          全选 96 孔
        </button>
        <button
          onClick={() => {
            setSelected(positions.filter((p) => !experiment.wells[p]));
            setAnchor(null);
          }}
        >
          选择空孔
        </button>
        <button onClick={clearSelection}>清除选择</button>
      </div>
      <div className="plate-range">
        <label>起始孔
          <select value={rangeStart} onChange={(event) => setRangeStart(event.target.value)}>
            {positions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>结束孔
          <select value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)}>
            {positions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <button onClick={() => { addSelection(rectangularWells(rangeStart, rangeEnd)); setAnchor(null); }}>
          加选区域（{rectangularWells(rangeStart, rangeEnd).length} 孔）
        </button>
      </div>
      <p className="muted plate-help">
        点击孔位可多选或取消。点击行标 / 列标可整行 / 整列切换选择；按住 Shift 点击另一孔可加选矩形区域。也可用上方起止孔加选区域，例如 A1 到 C3 共 9 孔。
      </p>
      <div className="plate-scroll">
        <div className="plate">
          <span />
          {Array.from({ length: 12 }, (_, i) => (
            <button
              className="axis" key={i}
              aria-label={`选择第 ${i + 1} 列`}
              aria-pressed={positions.filter((p) => Number(p.slice(1)) === i + 1).every((p) => selected.includes(p))}
              onClick={() => toggleGroup(positions.filter((p) => Number(p.slice(1)) === i + 1))}
            >
              {i + 1}
            </button>
          ))}
          {"ABCDEFGH".split("").map((letter) => (
            <div className="plate-row" key={letter}>
              <button
                className="axis"
                aria-label={`选择 ${letter} 行`}
                aria-pressed={positions.filter((p) => p.startsWith(letter)).every((p) => selected.includes(p))}
                onClick={() =>
                  toggleGroup(positions.filter((p) => p.startsWith(letter)))
                }
              >
                {letter}
              </button>
              {positions
                .filter((p) => p.startsWith(letter))
                .map((position) => {
                  const well = experiment.wells[position];
                  const primer = experiment.primers.find(
                    (p) => p.id === well?.gene,
                  );
                  return (
                    <button
                      key={position}
                      aria-label={`${position} ${well ? primer?.name || well.role : "空孔"}`}
                      title={`${position} · ${well ? templateName(experiment, well) + " / " + primer?.name : "空孔"}`}
                      aria-pressed={selected.includes(position)}
                      onClick={(event) => select(position, event.shiftKey)}
                      className={`well ${well ? (well.role === "NTC" ? "control" : well.role === "无逆转录" ? "nort" : primer?.type === "内参" ? "reference" : "filled") : ""} ${selected.includes(position) ? "selected" : ""}`}
                    >
                      <strong>{position}</strong>
                      <small>{well ? primer?.name || well.role : "—"}</small>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
      <div className="legend">
        <span>● 样本</span>
        <span>● 内参</span>
        <span>● NTC</span>
        <span>● 无逆转录</span>
      </div>
      <div className="subcard">
        <div className="section-heading">
          <h3>孔位分配</h3>
          <span className="tag">已选 {selected.length} 孔</span>
        </div>
        <p className="muted">
          {selected.join(" · ") ||
            "同一批分配对应一个模板与一个基因，自动编号技术重复。"}
        </p>
        <div className="fields">
          <Picker
            label={isOneStep(experiment) ? "模板 / RNA" : "模板 / cDNA"}
            value={(isOneStep(experiment) ? draft.rna : draft.cdna) || ""}
            options={(isOneStep(experiment)
              ? experiment.samples
              : experiment.rt
            ).map((r) => ({
              id: r.id,
              name: r.name || r.id,
            }))}
            onChange={(template) =>
              setDraft({
                ...draft,
                cdna: isOneStep(experiment) ? "" : template,
                rna: isOneStep(experiment) ? template : "",
              })
            }
          />
          <Picker
            label="靶基因 / 内参"
            value={draft.gene}
            options={experiment.primers.map((p) => ({
              id: p.id,
              name: p.name || p.id,
            }))}
            onChange={(gene) => setDraft({ ...draft, gene })}
          />
          <Picker
            label="qPCR 体系"
            value={draft.recipe}
            options={experiment.method.recipes.filter(
              (r) => r.stage === "qpcr",
            )}
            onChange={(recipe) => setDraft({ ...draft, recipe })}
          />
        </div>
        <Fields
          fields={[
            {
              key: "role",
              label: "孔类型",
              options: isOneStep(experiment)
                ? ["样本", "NTC"]
                : ["样本", "NTC", "无逆转录"],
            },
            { key: "note", label: "孔位备注" },
          ]}
          value={draft}
          onChange={(key, value) => setDraft({ ...draft, [key]: value })}
        />
        <div className="actions">
          <button className="primary" onClick={assign}>
            应用到选中孔
          </button>
          <button
            onClick={() => {
              if (!selected.length || !confirm("清空所选孔的分配和 Ct 结果？"))
                return;
              const wells = { ...experiment.wells };
              selected.forEach((p) => delete wells[p]);
              change({ ...experiment, wells });
              clearSelection();
            }}
          >
            清空选中孔
          </button>
        </div>
        {message && <p role="status">{message}</p>}
      </div>
    </>
  );
}
