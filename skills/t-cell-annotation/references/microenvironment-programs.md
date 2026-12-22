# T-cell 微环境辅助参考：TAM、CAF 与 DC

仅在任务涉及T细胞微环境或这些谱系的参考整理时阅读。此表不扩展T-cell身份命名空间，不替代各谱系完整注释审核；先确认谱系，再判定程序。类别可以重叠，不强制互斥。面板、细胞级共表达、竞争身份、样本支持及candidate/review规则与主技能一致。

## TAM / macrophage

结合LST1、TYROBP、FCER1G、CSF1R及C1Q等程序审核髓系/巨噬细胞身份，并与单核、DC区分。单个泛髓系基因不充分。仅在肿瘤组织情境及身份支持下称TAM；其他组织使用macrophage及相应状态。

| 参考程序 | 参考基因 | 潜在关系与判定边界 |
|---|---|---|
| C1QC-positive | C1QA, C1QB, C1QC | 补体、吞噬及组织免疫调节；不由C1Q直接推出有效抗原呈递或抗肿瘤功能 |
| SPP1-positive | SPP1；APOE, TREM2依情境 | 可能涉及脂质处理、基质重塑及免疫调节；三者不必同现，不默认免疫抑制或促肿瘤 |
| CXCL9/CXCL10-associated | CXCL9, CXCL10, STAT1 | 干扰素应答及潜在CXCR3相关募集；STAT1不特异，不能由表达直接证明T细胞募集 |
| IL1B-associated | IL1B, NLRP3, CXCL2 | 炎症相关；需排查单核/其他髓系身份；转录表达不证明炎症小体激活或成熟IL-1β释放 |
| MHC-II-high | HLA-DRA, HLA-DRB1, CD74 | 抗原呈递相关状态，可叠加其他TAM程序；需同数据内合理参照定义high，不能据此改标DC或证明T细胞激活 |

不将这些程序机械映射为M1/M2；潜在作用不能替代功能验证。

## CAF / fibroblast

结合COL1A1/COL1A2、DCN、LUM、PDGFRA等及组织情境审核成纤维细胞身份；这些标志并非全部必需或特异。只有肿瘤相关背景才使用CAF，不能将正常组织或骨髓所有fibroblast默认命名CAF。

| 参考程序 | 参考基因 | 潜在关系与判定边界 |
|---|---|---|
| myCAF-like | ACTA2, TAGLN, MYL9 | 收缩/重塑；排查RGS5、PDGFRB、CSPG4等周细胞及MYH11等平滑肌程序，不以ACTA2单独定CAF |
| iCAF-like | CXCL12, IL6, CCL2（情境依赖） | 炎症与趋化相关；不要求全部共阳性，CXCL12也常见于稳态基质细胞，不能据其单独判炎症CAF |
| ECM-associated CAF | COL1A1, COL1A2, COL3A1, FN1 | 基质生成程序；与其他CAF程序重叠，胶原高并非独立稳定亚型的充分证据 |
| FAP-positive CAF | FAP, PDPN, COL1A1 | 活化基质相关参考；PDPN非特异，FAP阳性不自动证明免疫抑制或促肿瘤 |
| CCL19-associated CAF | CCL19；CCL21依情境 | 潜在免疫募集/组织化；排查CCL21来自淋巴内皮等的竞争解释；不能据此确认TLS |

## DC

先审核DC身份并与单核/巨噬、B细胞及其他HLA-II高群体比较。MHC-II高不等于DC。下列人类参考需要物种及面板适配。

| 参考亚型/状态 | 参考基因 | 潜在关系与判定边界 |
|---|---|---|
| cDC1-like | CLEC9A, XCR1, BATF3, IRF8 | 支持交叉呈递相关谱系；IRF8/BATF3非独占，需协调程序；实际交叉呈递和CD8激活未由转录表达证明 |
| cDC2-like | CD1C, FCER1A, CLEC10A | CD4调控相关参考；CD1C单独不充分，需排查单核/DC3样竞争程序；不强制把模糊群体归为cDC2 |
| Mature/migratory DC | LAMP3, CCR7；CD274依情境 | 成熟/迁移状态，可源于不同DC谱系；来源不清时保留DC身份，不能从状态推断cDC1/cDC2来源；CD274不等于已验证抑制功能 |
| pDC-like | CLEC4C, TCF4, IRF7, GZMB；可参考IL3RA | 协调的pDC程序；IRF7为共享应答基因，GZMB不代表细胞毒T/NK身份或杀伤能力；pDC身份不等于正在分泌I型干扰素 |

## 与 T-cell 关系的证据分层

- 参考marker只产生关系假设，不能直接给出募集、抑制、激活或治疗响应结论。
- 空间共定位/邻接提供关联；若用户要求检验，使用适当空间零模型与生物学单位支持。不能把细胞数量当独立患者重复。
- 配体受体推断需独立请求范围、双方身份、实际配体/受体及复合体覆盖审核；表达配对不等于有效信号或因果关系。
- TLS判断需组织结构及多细胞组分证据；CCL19/CCL21、Tfh或CXCL13单一程序均不足。
- 不因加入本参考自动运行空间统计、通信分析或修改任何TAM/CAF/DC正式注释。

## 来源

TAM、CAF、DC候选列表由用户在本次对话提供；用户为TAM/CAF相邻材料注明 Evil Genius，知乎：https://zhuanlan.zhihu.com/p/2103769611753742385 。DC列表未单独提供来源，不假定已核验其网页出处。审核边界为本次整理补充。未独立核验网页或原始研究；正式结论需核验并记录相应原始文献。
