"use client";
import { useState } from "react";
import {
  csvCell,
  templateName,
  csvHeaders,
  importCt,
  positions,
  type Experiment,
  type Well,
} from "./lab";
import { download } from "./download";
export default function Results({
  experiment,
  change,
}: {
  experiment: Experiment;
  change: (next: Experiment) => void;
}) {
  const [preview, setPreview] = useState<{
    wells: Record<string, Well>;
    count: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const update = (position: string, delta: Partial<Well>) =>
    change({
      ...experiment,
      wells: {
        ...experiment.wells,
        [position]: { ...experiment.wells[position], ...delta },
      },
    });
  const exportCsv = (template = false) => {
    const rows = positions
      .filter((p) => experiment.wells[p])
      .map((p) => {
        const w = experiment.wells[p];
        return [
          p,
          template ? "" : w.ct,
          template ? false : w.undetected,
          template ? false : w.excluded,
          template ? "" : w.reason,
          template ? "" : w.note,
        ]
          .map(csvCell)
          .join(",");
      });
    download(
      template ? "Ct-导入模板.csv" : "Ct-逐孔结果.csv",
      "\uFEFF" + csvHeaders.join(",") + "\r\n" + rows.join("\r\n"),
      "text/csv;charset=utf-8",
    );
  };
  return (
    <>
      <div className="section-heading">
        <h3>逐孔 Ct 记录</h3>
        <div className="actions">
          <button onClick={() => exportCsv(true)}>下载导入模板</button>
          <button onClick={() => exportCsv()}>导出 Ct</button>
          <label className="button">
            导入 CSV
            <input
              type="file"
              accept=".csv"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  setPreview(importCt(await file.text(), experiment.wells));
                  setMessage("");
                } catch (error) {
                  setMessage((error as Error).message);
                }
              }}
            />
          </label>
        </div>
      </div>
      <p className="muted">
        空白表示尚未登记。未检出请单独勾选，排除孔需填写原因。原始仪器文件请在下方附件区保存。
      </p>
      {message && (
        <p className="notice error" role="alert">
          {message}
        </p>
      )}
      {preview && (
        <div className="notice">
          <strong>导入预览 · {preview.count} 孔</strong>
          <p>将更新 CSV 中的孔位，其他孔保留当前数据。</p>
          <div className="preview-lines">
            {Object.entries(preview.wells).map(([p, w]) => (
              <span key={p}>
                {p} · {w.undetected ? "未检出" : w.ct || "待登记"}
                {w.excluded ? " · 排除" : ""}
              </span>
            ))}
          </div>
          <button
            className="primary"
            onClick={() => {
              change({ ...experiment, wells: preview.wells });
              setPreview(null);
            }}
          >
            确认导入
          </button>
          <button onClick={() => setPreview(null)}>取消</button>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>孔位</th>
              <th>模板 / 基因</th>
              <th>Ct</th>
              <th>未检出</th>
              <th>排除</th>
              <th>排除原因</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            {positions
              .filter((p) => experiment.wells[p])
              .map((position) => {
                const w = experiment.wells[position];
                return (
                  <tr key={position}>
                    <td>
                      <strong>{position}</strong>
                      <small>
                        {w.role} · 技术重复 {w.repeat}
                      </small>
                    </td>
                    <td>
                      {templateName(experiment, w)}
                      <small>
                        {experiment.primers.find((p) => p.id === w.gene)?.name}
                      </small>
                    </td>
                    <td>
                      <input
                        aria-label={`${position} Ct`}
                        type="number"
                        step="any"
                        min="0"
                        disabled={w.undetected}
                        value={w.ct}
                        onChange={(e) =>
                          update(position, { ct: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`${position} 未检出`}
                        type="checkbox"
                        checked={w.undetected}
                        onChange={(e) =>
                          update(position, {
                            undetected: e.target.checked,
                            ct: e.target.checked ? "" : w.ct,
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`${position} 排除`}
                        type="checkbox"
                        checked={w.excluded}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const reason = prompt("请填写排除原因", w.reason);
                            if (!reason?.trim()) return;
                            update(position, { excluded: true, reason });
                          } else update(position, { excluded: false });
                        }}
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`${position} 排除原因`}
                        value={w.reason}
                        onChange={(e) =>
                          update(position, { reason: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`${position} 备注`}
                        value={w.note}
                        onChange={(e) =>
                          update(position, { note: e.target.value })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {!Object.keys(experiment.wells).length && (
        <p className="empty">完成孔板分配后，在此登记 Ct。</p>
      )}
    </>
  );
}
