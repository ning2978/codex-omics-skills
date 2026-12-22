# 分析矩阵与双来源解释

## 矩阵和阶段

分别记录原始 counts、masked counts、由两者各自完整文库大小归一化的未整合 log 表达，以及仅供 PCA 的 HVG/scale 工作矩阵。记录路径/层、细胞和 feature 键、指纹、normalization 参数、阶段输入输出及软件版本。不能用 PCA 工作矩阵计算 markers/检测率，不能默用 raw 文库分母归一化 masked counts。

重新归一化会改变未屏蔽基因的相对表达，即使其绝对 counts 不变。屏蔽基因零值来自操作，不证明污染消失或谱系纯化。

## 可选的不整合模板

任务明确不整合或选择该方案时，可采用已验证的参数模板：CP10K/log1p；masked counts 上 pooled seurat_v3、最多 3,000 HVG（不设 batch_key）；PCA 30；neighbors 15；Leiden resolution 1、seed 0。显式记录 PCA 是否 scale、UMAP 参数和各阶段随机种子，不继承旧对象参数。按细胞数、特征数与矩阵秩降低不可行维数/邻居数并说明原因。

这是可选模板，不替代其他任务默认参数或用户选择；明确不整合时不能加入 Harmony。若选择整合，保留未整合基线并评估生物程序是否受损。

固定细胞集和同一邻居图可检查 resolution/Leiden seed 稳定性，记录实际候选参数、标签一致性、marker/患者支持；无需为每个 Leiden seed 重建图，也不能称其验证了全流程随机性。改变细胞集或图须完整重算，同图检查遵守项目 resolution_only 登记要求。

## 双来源证据

从本轮实际分析的 masked-derived 未整合 log 表达产生全可用基因 markers 和主要候选标签；在相同分析细胞/分组上另存 raw-derived 竞争程序证据。分开记录矩阵来源、检测率、目标/竞争程序、患者支持和屏蔽造成的缺失。raw 敏感性证据不悄悄替代当前标签，也不能丢弃以宣称纯谱系。

身份、亚型、状态与证据等级独立；T/NK 判读见 [注释证据合同](../../single-cell/python/sc-marker-annotation/references/annotation-evidence-review.md)。残留信号只形成审核建议，不自动扩大清单或启动删除循环。无法区分技术混合与真实状态时保留 candidate/review/unresolved。
