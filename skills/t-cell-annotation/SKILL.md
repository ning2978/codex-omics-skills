---
name: t-cell-annotation
description: 为 scRNA/snRNA 或细胞分辨率空间转录组审核 CD4、CD8 与 γδ T-cell 注释，按实际面板区分身份、分化亚型和功能状态。用于 T 细胞参考注释、已有簇复核与证据表；不自动启动重聚类、细胞删除或正式注释迁移。
---

# T-cell 参考注释

将多基因参考程序转为可审计的候选注释。类别是需要检查的生物学假设，不是必须分出的簇数；允许宽标签、重叠状态与 unresolved。

## 范围与输入

- 参考整理可直接使用本技能；实际数据注释先读项目 AGENTS.md，解析其要求的当前注释角色、数据入口、队列范围与唯一键。项目具体路径和版本归项目管理，不写成跨项目默认值。
- 实际 marker/身份决策同时读取 [sc-marker-annotation](../single-cell/python/sc-marker-annotation/SKILL.md) 及其要求的证据参考。使用未整合表达评估 marker；整合嵌入、UMAP位置和模块分数不独立决定身份。
- 明确物种、细胞/spot分辨率、面板、表达矩阵、已有簇及生物学重复。以下符号为人类基因；其他物种先核验映射。spot或未确认单细胞的bin仅报告混合程序，不输出确定的单细胞亚型。
- 默认审核已有簇，不重新聚类或删细胞。明确要求重聚类时转交对应流程，遵守 counts-first 和重新计算 UMAP 合同。参考注释请求不授权修改当前注册表。

## 判定流程

1. 阅读 [参考程序](references/t-cell-programs.md)，审计实际可测基因：存在、未纳入面板、映射不明、已测未检出分别记录。不用缺失面板基因作阴性证据，不设置跨平台通用阳性基因数或分数阈值。
2. 先确认T身份（CD3D/CD3E/TRAC等）与竞争身份，再区分CD4、CD8、γδ；TRAC只支持αβ背景，不能要求γδ细胞表达TRAC。CD8A/NKG7/GNLY单独阳性不能排除NK；CD8未检出不能推出CD4。身份不足时保留T unresolved或T/NK unresolved。疑似MAIT、NKT等不强塞入本参考类，另行收集特异证据。
3. 综合全可用基因排名、经典与竞争程序、细胞级共表达和分布、样本支持及平台QC。簇均值不能证明同一细胞共同表达两个程序；少数阳性细胞不能外推整个簇。
4. 分开记录 identity、subtype、state。细胞毒、活化、驻留、CXCL13阳性、增殖及耗竭样状态可重叠。CD8分化标签可以包含 progenitor/terminally exhausted-like，但仍另存其耗竭证据；γδ受体亚型与功能状态尤其不能相互替代。
5. 检查竞争解释：近期活化 vs 慢性刺激；Tfh/Treg的检查点表达 vs 耗竭；邻近转录本、分割混合、错误初始身份 vs 真实混合状态。空间邻接只能支持解释，不能替代表达身份。未解决者保留review，不自动删除或称为ambient contamination。
6. 依据证据给出 supported、candidate、review、unresolved，并解释降级原因。supported只是本次证据等级，不自动成为项目正式注释。不能从转录程序直接宣称实际杀伤、免疫抑制、肿瘤特异性、治疗响应或谱系关系。

## 交付

按请求提供参考表或逐簇审核CSV；真实数据审核最少记录：namespace、cluster、n_cells、identity、subtype、state、annotation_grade、positive_programs、competing_programs、panel_coverage、cell_level_support、sample_support、doubts、final_judgment。逐细胞结果另存项目约定唯一键的sidecar，禁止按行序连接。

原标签与新建议分列；状态可多值，不用状态填补身份。结果记录输入路径、唯一键、表达层、实际marker可用性及证据来源。已有项目交付约定优先；完整表达流程才使用完整delivery合同，单次审核不额外生成分析包。绘图仅在请求范围内进行，遵守项目PNG、颜色与视觉检查要求。

## 微环境辅助参考

当请求同时涉及TAM、CAF或DC与T细胞的关系时，阅读 [微环境参考程序](references/microenvironment-programs.md)。保留这些谱系的独立身份和证据等级；本参考不自动启动其他谱系重注释、空间统计或配体受体分析。

## 来源边界

参考列表源于用户提供的 Evil Genius 知乎整理及本次讨论，见参考文件。它是候选程序目录，不是经验证分类器。用于正式研究结论时核验相关原始研究与组织/物种情境，记录可追溯引文；不得虚构已经阅读或验证文献。

Evaluate intrinsic identity first using intensity, detection, same-cell coexpression and biological replicate support. Record subtype, functional state and mixed signals separately. Preserve candidate, review, exploratory and pending grades. Dual positivity alone never justifies exclusion.
