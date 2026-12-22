---
name: xenium-foreign-gene-mask
description: Use when single-cell or cell-resolved spatial omics analysis encounters extensive suspected foreign-lineage contamination and gene-signal masking is requested. Extract cells by clustering keys, audit candidate genes, and after gene-list confirmation zero them in a separate count layer before fresh QC and clustering. Not for spot mixtures, cell-exclusion cleanup, or inferred ambient-RNA correction.
---

# Xenium 外源基因屏蔽与重分析

**适用场景：当处理单细胞／空间组学分析时遇到大量疑似外源谱系污染，可使用本 skill 审核外源程序及基因，并在确认清单后进行基因信号屏蔽与重分析。** 空间组学输入须为单细胞分割后的表达矩阵；spot/bin 混合表达不直接套用本策略。大量竞争谱系信号是启动审核的线索，不自动证明污染，也不自动授权置零。

本 skill 的实现示例以 Xenium 为主。用于 scRNA/snRNA 时，按对应注册表声明的唯一键连接细胞，使用真实患者/样本/捕获批次及该平台 QC；不用 Xenium cell_id、分割规则或 sample_roi 默认值替代。目标谱系不限于 T/NK，程序按本轮目标选择。

流程：**回溯原始 counts → 全可用基因审核 → 精确清单与联合影响 → 确认 → 独立层置零 → QC → 完整重算 → 双来源证据审查 → 交付**。

这是用户指定的 gene-signal masking。仅凭表达矩阵不能证明转录本来源，不能把置零宣称为已验证的污染校正。调用本 skill 不自行授权修改真实数据；以当前会话的范围、方式和已确认清单为准。

## 1. 回溯细胞和原始表达

- 读取项目 AGENTS.md、注释指南和注册表，解析实际消费的语义角色。不要将某一项目的语义角色设为通用默认；本轮候选和历史正式标签保持独立。
- 从用户指定的本轮 cluster/sidecar 提取唯一 `obs_name`，核对图、sidecar、H5AD 细胞集合一致。保留原始 `cell_id`、sample_role、ROI、患者信息；禁止用非唯一 cell_id 或行顺序跨 ROI 连接。
- 回溯原始 ROI counts 或具有已验证来源的全基因 `layers["counts"]`，核对精确细胞集合、feature ID/名称映射、全基因及 counts。不能从 scaled X、Harmony 或只含 HVG 的对象恢复 counts。
- 路径、细胞数、cluster 编号和基因清单来自当前数据，不固定任何案例的细胞数或 cluster 编号。原始 H5AD、历史结果和注册表保持原样。

## 2. 审核并确认基因清单

审核时读取 [基因审核与联合影响](references/gene-audit-and-approval.md)，结合 [注释证据原则](../single-cell/python/sc-marker-annotation/SKILL.md) 审核全部可用基因，而非仅 top-N/HVG。区分此前已确认、新增建议、目标/共享保护和待定保留。来源、范围、清单不变的确认继续有效，仅新增或变化部分需确认；残留信号不授权扩大屏蔽。

## 3. 另存屏蔽层并重新 QC

- 新建全基因对象：`layers["counts"]` 永久保存未改动原始 counts；`layers["counts_gene_masked"]` 保存确认基因在所有目标细胞中统一置零的矩阵。保留基因列/顺序，不删列、不扣推测比例、不处理非目标细胞、不自动扩大清单。
- 保存精确清单、源/目标键与矩阵指纹、绑定实际清单及来源的确认记录、变换方式、时间及每基因/细胞修改总量。该层声明为 masked counts，不能叫 raw counts 或 validated decontamination。
- 验证仅确认列改变、未屏蔽列逐值等于原始 counts；数值非负、有限、整数，细胞和基因键不变；核对预计与实际每基因/细胞修改、总量及零 counts 键一致，不一致先排查来源与映射。
- 分别计算 raw/masked counts 和检测基因数，形态学、核及分割指标保持原始来源。屏蔽后重新 QC 默认仅要求每个细胞在 `layers["counts_gene_masked"]` 中表达值 >0 的基因数严格 >30：至少 31 个通过，30 个及以下不通过。不叠加 total counts、线粒体比例、形态学或其他 QC 过滤门槛；这些指标仅记录。该规则只适用于屏蔽后 QC，不修改初始 QC；用户后续明确指定的屏蔽后 QC 规则优先，不自动继承初始 QC 门槛。
- 已授权执行屏蔽及重分析时，按上述规则重新 QC，无需再次询问同一 QC 规则；仅审核清单时只预测影响，不执行过滤。masked 总 counts 为零的细胞不进入归一化、降维和聚类，但在完整 ledger 中保留为 zero_counts_not_analyzed，不冒充已授权的生物学删除。账本区分预计失败、实际 QC 过滤、零 counts 不可分析和实际保留，记录过滤原因并单列新增失败；零 counts 单列，不与其他 QC 失败重复计数。不额外进行外源细胞删除或清理循环。

## 4. 显式指定分析层后完整重算

阅读 [整合与聚类技能](../single-cell/python/sc-integration-clustering/SKILL.md)、项目 counts-first 入口合同及 [矩阵与双来源审查](references/reanalysis-and-interpretation.md)。

- 记录 `analysis_counts_layer="counts_gene_masked"`，从该层重算 normalization、HVG、PCA、任务选择的整合（或不整合）、neighbors、UMAP、Leiden。最终对象保留原始 counts 和 masked 层。
- 入口若只读 `layers["counts"]`，使用隔离运行对象并明确其 counts 是 masked 派生矩阵，记录源层和指纹；最终恢复原始 counts、保存 masked 层并验证对齐。不得覆盖主对象、伪称 raw 输入或伪造 provenance；guard 若不支持此合同，先适配并验证合同。
- 清除旧主分析 embedding、图及 cluster。历史 cluster 只作明确命名的对照字段。保存每阶段实际输入指纹，不能仅设置 recomputed=true。
- 整合方式服从任务，不强制 Harmony。参考文件提供不整合的可选参数模板，不替代用户参数。方法失败时报告，不静默换方法。
- 同图 resolution/seed 检查保持细胞集和图不变；改变细胞集或图时完整重算。保存实际参数及稳定性证据。
- 主要候选标签依据本轮实际分析表达；raw-derived 和 masked-derived 未整合 log 表达证据分开保存。原始竞争程序用于敏感性审查，人工零值不能证明污染消失或谱系纯化。

## 5. 验收与交付

- 重开 H5AD 验证原始 counts 不变、屏蔽范围准确、QC ledger 闭合、全基因/sidecar 匹配、新图和有限二维 UMAP、cluster 和实际分析层 provenance；按项目要求运行 recluster guard。
- 内部保留全基因 H5AD、逐细胞 sidecar、基因审核/确认/修改记录、raw/masked 证据、基线、palette、日志和验证结果。
- 完整重分析 `delivery/` 只包含最终 cluster/候选注释 UMAP PNG、marker DotPlot PNG、逐 cluster 审核 CSV 和 README。遵守 [共享交付合同](../single-cell/workflow/workflow-sc-analysis/references/delivery-contract.md)。README 写清屏蔽清单、QC 损失及零 counts 不可分析细胞、解释限制及内部路径。仅审核清单时交付审核结果，不虚构重分析已完成。
- 类别颜色唯一且图例一致；核对图/CSV/sidecar 的细胞数和标签、PNG 解码，目视检查裁切、重叠和边距。默认不在图下添加解释脚注，方法/provenance 放文档。

展示合并遵守 [注释展示合同](../single-cell/python/sc-marker-annotation/SKILL.md)；候选 DotPlot 读取 [候选适配合同](../render-xenium-dotplot/references/candidate-grouping-adapter.md)，不伪装注册标签。
