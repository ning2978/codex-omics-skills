"use client";
import type { Field } from "./fields";
import { type Method, type Recipe, uid } from "./lab";
import { methodFields } from "./fields";

export function Fields({
  fields,
  value,
  onChange,
}: {
  fields: Field[];
  value: Record<string, unknown>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="fields">
      {fields.map((field) => (
        <label className={field.type === "area" ? "wide" : ""} key={field.key}>
          <span>{field.label}</span>
          {field.options ? (
            <select
              value={String(value[field.key] || "")}
              onChange={(e) => onChange(field.key, e.target.value)}
            >
              <option value="">请选择</option>
              {field.options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          ) : field.type === "area" ? (
            <textarea
              value={String(value[field.key] || "")}
              onChange={(e) => onChange(field.key, e.target.value)}
              rows={3}
            />
          ) : (
            <input
              type={field.type === "number" ? "number" : "text"}
              step="any"
              value={String(value[field.key] ?? "")}
              onChange={(e) => onChange(field.key, e.target.value)}
            />
          )}
        </label>
      ))}
    </div>
  );
}
export function Picker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">请选择</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function MethodEditor({
  method,
  onChange,
}: {
  method: Method;
  onChange: (method: Method) => void;
}) {
  const recipeChange = (id: string, change: Partial<Recipe>) =>
    onChange({
      ...method,
      recipes: method.recipes.map((recipe) =>
        recipe.id === id ? { ...recipe, ...change } : recipe,
      ),
    });
  return (
    <>
      <label>
        <span>实验流程</span>
        <select
          value={method.workflow || "two-step"}
          onChange={(event) =>
            onChange({
              ...method,
              workflow: event.target.value as Method["workflow"],
            })
          }
        >
          <option value="two-step">两步法 · RNA → 独立cDNA → qPCR</option>
          <option value="one-step">
            一步法 · RNA直接入孔，连续逆转录与qPCR
          </option>
        </select>
      </label>
      {method.protocol && (
        <details className="method-details" open>
          <summary>完整 Protocol · 方法参考</summary>
          <p className="prewrap">{method.protocol}</p>
        </details>
      )}
      <Fields
        fields={methodFields}
        value={method}
        onChange={(key, value) => onChange({ ...method, [key]: value })}
      />
      <div className="section-heading">
        <h3>反应体系</h3>
        <button
          onClick={() =>
            onChange({
              ...method,
              recipes: [
                ...method.recipes,
                {
                  id: uid("MIX"),
                  name: "新体系",
                  stage: method.workflow === "one-step" ? "qpcr" : "rt",
                  total: "",
                  components: [],
                },
              ],
            })
          }
        >
          ＋ 添加体系
        </button>
      </div>
      <p className="muted">
        同一体系中的引物等共用组分必须一致。不同引物组合请建立不同体系，模板体积也需列入总量。
      </p>
      {method.recipes.map((recipe) => (
        <div className="subcard" key={recipe.id}>
          <div className="fields">
            <label>
              <span>体系名称</span>
              <input
                value={recipe.name}
                onChange={(e) =>
                  recipeChange(recipe.id, { name: e.target.value })
                }
              />
            </label>
            <label>
              <span>用途</span>
              <select
                value={recipe.stage}
                onChange={(e) =>
                  recipeChange(recipe.id, {
                    stage: e.target.value as Recipe["stage"],
                  })
                }
              >
                <option value="rt">逆转录</option>
                <option value="qpcr">qPCR</option>
              </select>
            </label>
            <label>
              <span>总体积 µL</span>
              <input
                type="number"
                step="any"
                value={recipe.total}
                onChange={(e) =>
                  recipeChange(recipe.id, { total: e.target.value })
                }
              />
            </label>
          </div>
          {recipe.components.map((component) => (
            <div className="component" key={component.id}>
              <input
                aria-label="组分名称"
                placeholder="组分名称"
                value={component.name}
                onChange={(e) =>
                  recipeChange(recipe.id, {
                    components: recipe.components.map((c) =>
                      c.id === component.id
                        ? { ...c, name: e.target.value }
                        : c,
                    ),
                  })
                }
              />
              <input
                aria-label="每反应体积 µL"
                type="number"
                step="any"
                placeholder="µL / 反应"
                value={component.volume}
                onChange={(e) =>
                  recipeChange(recipe.id, {
                    components: recipe.components.map((c) =>
                      c.id === component.id
                        ? { ...c, volume: e.target.value }
                        : c,
                    ),
                  })
                }
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={component.shared}
                  onChange={(e) =>
                    recipeChange(recipe.id, {
                      components: recipe.components.map((c) =>
                        c.id === component.id
                          ? { ...c, shared: e.target.checked }
                          : c,
                      ),
                    })
                  }
                />
                共用混合液
              </label>
              <button
                aria-label="删除组分"
                onClick={() =>
                  recipeChange(recipe.id, {
                    components: recipe.components.filter(
                      (c) => c.id !== component.id,
                    ),
                  })
                }
              >
                ×
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              recipeChange(recipe.id, {
                components: [
                  ...recipe.components,
                  { id: uid("C"), name: "", volume: "", shared: true },
                ],
              })
            }
          >
            ＋ 添加组分
          </button>
        </div>
      ))}
    </>
  );
}
