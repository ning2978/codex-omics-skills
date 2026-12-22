---
name: xenium-tumor-boundary
description: Build, compare, validate, lock or reuse Xenium tumor-region boundaries, signed distances and exterior/interface zones from annotated segmented cells. Use for tumor boundary/depth/zone analysis; not cell identity annotation, cell resegmentation or expression reclustering.
---

# Xenium 肿瘤区域边界

主线：已有细胞注释 → 明确种子及分析前提 → 定义区域 → 区分外环与内部孔洞 → 距离和分区 → 验证稳定性 → 锁定并复用。

## 选择工作模式

- **复用已有边界**：读取项目当前边界契约及队列入口，仅取所需几何或筛选子集；不重新拟合。读 [复用与锁定](references/reuse-and-lock.md)。
- **建立或比较候选**：固定队列、保留细胞、种子、坐标单位和分析假设，写入独立目录；读 [建界与验证](references/construction-and-validation.md)。候选比较不更新公共入口。
- **锁定选定方案**：核验指定候选及已有用户授权，冻结其实际几何、距离和分区，按项目契约更新入口；读 [复用与锁定](references/reuse-and-lock.md)。已有明确授权不重复询问。缺少授权时先完成可审阅方案及验证，最后请求选择/锁定授权。

## 共同约束

1. 区分三个概念：原始细胞身份及证据等级、种子恶性依据或用户分析假设、几何区域标记。EPI 身份本身不等于恶性；新队列不继承其他队列“全部 EPI 为恶性”的前提。没有恶性依据时可以明确称为 EPI 聚集区候选；肿瘤解释依赖所声明的证据或假设。
2. 确认唯一细胞键、ROI 隔离、坐标单位/方向、保留细胞范围、种子来源/字段/状态/筛选、真实生物学单位和 ROI 嵌套。只需已有注释及坐标的几何任务不要求读取表达矩阵、不触发表达重聚类或重分割。
3. 有项目注册表时先解析对应队列的当前边界契约；使用注释/RCN 时分别解析其语义角色，按唯一键连接。没有注册表的项目使用明确来源清单，不虚构 current 状态。
4. 绘图和距离来自同一套已保存轮廓，外环与内部界面分开。保留内部背景候选、低支持、不确定、薄区域及不可评价状态；孔洞不自动命名为腔隙或坏死。隐藏孔洞展示不删除细胞或改变统计。
5. 输出按任务范围组织：可重开几何、唯一键逐细胞距离/状态、参数及种子/覆盖清单、验证记录和必要 PNG；不要套用表达分析 delivery 模板。图下默认不放解释性说明，方法和来源写文档/机器记录；交付前检查 PNG 解码、重叠、裁切及留白。
6. 保留原始细胞、注释和历史版本。记录输入/输出哈希、环境、参数、实际边界 track、队列、验证范围；RCN 另记完整 assignment/namespace。几何验收不等于恶性或病理验证。
