# T-cell 参考程序

此表中的基因是组合参考，不要求每个细胞表达全部基因，也不保证特异性。低检出时使用更宽标签。功能描述是解释方向，不是表达数据直接验证的功能。

## CD8⁺ T

先支持T与CD8身份（CD8A/CD8B等），再评价下列程序。

| 亚型/状态 | 参考基因 | 判定与解释边界 |
|---|---|---|
| Naive-like | CCR7, SELL, TCF7, LEF1 | 未分化程序；与中央记忆样不能可靠区分时合并Naive/memory-like |
| Cytotoxic | NKG7, PRF1, GZMB, CTSW | 杀伤潜能；与NK共享，需独立身份支持 |
| Effector-like | IFNG, CCL5, GZMB, PRF1, GNLY | 效应/炎症输出；与cytotoxic高度重叠，必要时合并Cytotoxic/effector-like |
| Memory-like | TCF7, IL7R, CCR7, GZMK | CCR7/TCF7与GZMK程序可反映不同记忆/过渡状态，不要求全部共阳性 |
| Progenitor-exhausted-like | TCF7, SLAMF6, PDCD1；结合TOX | 同细胞/群体协调的干性与慢性刺激证据；仅TCF7或PDCD1不成立；不能据此证明其后代关系 |
| Terminally exhausted-like | HAVCR2, ENTPD1, TOX, LAG3, TIGIT, PDCD1 | 多重耗竭样证据，通常干性减弱；低TCF7仅在可测且检测充分时有意义；仍可具细胞毒程序 |
| Resident-like | CD69, ITGAE, CXCR6；ZNF683 | CD69也提示活化；驻留可叠加于其他亚型，不能仅凭空间定位确认 |
| CXCL13-positive | CXCL13；结合PDCD1, TOX, GZMB | 先核验信号归属；不默认终末耗竭、肿瘤特异或治疗敏感 |

## CD4⁺ T

CD4支持身份，但单独表达或CD8缺失不足；结合T程序和竞争谱系。

| 亚型/状态 | 参考基因 | 判定与解释边界 |
|---|---|---|
| Naive-like | CCR7, SELL, TCF7, LEF1 | 初始/未分化，可能与中央记忆样难分 |
| Memory-like | IL7R, TCF7, CCR7, LTB；部分GZMK | 证据不足时Naive/memory-like；这些基因不专属于CD4 |
| Th1-like | TBX21, IFNG, CXCR3 | 协调的辅助性1型程序；IFNG单独不定类 |
| Th2-like | GATA3, IL4, IL13；CCR4 | GATA3非特异；Ⅱ型免疫功能不等于统一促肿瘤 |
| Th17-like | RORC, IL17A, IL17F, CCR6 | 转录调控与效应证据；CCR6单独不定类；亦需排查γδ/其他IL17来源 |
| Treg | FOXP3, IL2RA, CTLA4, TIGIT | 多基因调节程序；活化常规T也可表达部分标志，不由检查点表达推出耗竭 |
| Tfh-like | CXCR5, PDCD1, ICOS, BCL6；IL21 | 滤泡辅助程序；PDCD1/ICOS单独不足；不能据此确认TLS结构 |
| Tph-like（补充候选） | PDCD1, ICOS, CXCL13；IL21, MAF | B细胞辅助相关证据且滤泡程序不充分；CXCR5未检出不等于Tph |
| Cytotoxic | GZMB, NKG7, PRF1, CTSW | 独立确认CD4身份并排查CD8/NK混合；作为功能状态 |
| Exhausted-like | PDCD1, TOX, TIGIT, LAG3；HAVCR2 | 与Treg、Tfh及近期活化竞争解释；不直接认定功能衰竭 |

## γδ T

不强制归入CD4/CD8分支。TRDC及TRGC1/TRGC2结合T程序支持γδ身份；共享细胞毒基因不提供受体谱系证据。常规表达数据中的受体可变区需核验注释、比对唯一性和面板覆盖。

| 亚型/状态 | 参考基因 | 判定与解释边界 |
|---|---|---|
| Vδ1-like γδ T | TRDV1, TRDC；TRGC1/TRGC2 | TRDV1支持Vδ1候选；TRGC1不专属于Vδ1。驻留/杀伤需另查功能程序 |
| Vγ9Vδ2-like γδ T | TRGV9, TRDV2, TRDC | 表达共现仅支持候选；不能证明γ/δ链配对。确认配对需要支持γδ链的配对VDJ或相应实验，不默认常规αβ VDJ可用 |
| Cytotoxic γδ T | NKG7, GZMB, PRF1；γδ身份程序 | 细胞毒状态可同时出现在不同受体亚型，不由此推断Vδ1/Vδ2 |
| Regulatory-like γδ T（候选） | IL10, TGFB1；γδ身份程序 | 两者广泛且非特异，不能作为充分的调节性分类器；需要协调证据及情境/功能支持，否则仅描述IL10/TGFB1相关信号并保留review |

Vγ9Vδ2与磷酸抗原应答的已知关联不能代替本数据的抗原识别证据。γδ细胞的抗肿瘤/促肿瘤方向不能由受体亚型自动赋予。若出现IL17程序，可记录IL17-associated候选状态并另行查证，不能自动标为CD4 Th17或促肿瘤。

## 交叉状态与误判示例

- MKI67/TOP2A等支持cycling状态，不是独立T身份。
- TCF7与PDCD1分别来自簇内两群细胞：不能直接认定progenitor-exhausted。
- FOXP3/IL2RA/CTLA4协调且TIGIT高：优先审核Treg，不能因TIGIT自动标耗竭。
- NKG7/GNLY高而T/受体程序证据不足：保留NK竞争解释，不强标CD8或γδ。
- 面板没有TRDV1/TRDV2：可保留γδ T身份，不强分受体亚型。
- TRGV9与TRDV2只在簇均值共现：不足以证明同一细胞共现，更不能证明配对。

## 来源

用户提供：Evil Genius，知乎，https://zhuanlan.zhihu.com/p/2103769611753742385 。保留作者与链接；本技能未独立核验该网页。表格及审核边界基于用户提供的CD4/CD8/γδ参考与对话整理，补充项不是原文逐字引述。正式结论需补充核验原始文献；此列表不作为已验证参考图谱或自动分类器。
