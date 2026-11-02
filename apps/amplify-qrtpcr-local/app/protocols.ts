import type { Method, RecordItem } from "./lab";

export const nhekMethod: Method = {
  name: "NHEK · R0026 + D7268S · QuantStudio 5",
  version: "1.0",
  workflow: "one-step",
  runDefaults: {
    instrument: "Applied Biosystems QuantStudio 5",
    detection: "SYBR Green",
    passiveReference: "ROX",
    kit: "碧云天 D7268S（批号请补充）",
    volume: "20",
    melt: "Melt Curve，95℃ 15 s → 60℃ 15 s → 升温至95℃并保持15 s；采集升温过程，实际升温参数请补充",
  },
  extraction: `NHEK 贴壁细胞，按每份约50万–100万个细胞起步，记录实际细胞数。全部抽提和离心步骤在室温进行。
1. 吸净培养液，加入300 µL裂解液，轻柔吹打5–10次至澄清，转入RNase-free离心管。
2. 加入300 µL结合液，颠倒3–5次；出现的沉淀一并上柱。
3. 全量上RNA纯化柱，12,000 × g离心30 s，弃流出液。
4. 加600 µL洗涤液Ⅰ，12,000 × g离心30 s，弃流出液。
5. 可选柱上DNase处理。在步骤4后加80 µL含10 U RNase-free DNase I的配套反应液，室温15 min，随后直接进入洗涤Ⅱ。DNase另备，记录是否处理及酶批号。
6. 加600 µL洗涤液Ⅱ，12,000 × g离心30 s，弃流出液。再重复一次。
7. 14,000–16,000 × g空柱离心2 min，去残留洗液。
8. 换洗脱管，在柱膜中央加40 µL洗脱液，室温2–3 min，最高速离心30 s，保留RNA洗脱液。
40 µL是本方案在说明书30–50 µL范围内的起始选择。超过100万个细胞时使用600 µL裂解液并加等体积结合液，分两次上同一柱。说明书操作部分建议一般不超过500万个细胞。启动较慢的离心机可将30 s调整为60 s并记录实际值。结合液、洗涤液已含乙醇，使用后及时盖紧瓶盖。`,
  rtProgram:
    "一步法在同一孔内以RNA为模板，目标基因反向引物引导逆转录。上机程序首段为50℃ 15 min；说明书允许15–30 min，需按实际引物验证。",
  qpcrProgram:
    "50℃ 15 min → 95℃ 2 min → [95℃ 15 s → 60℃ 30 s并采集荧光] × 40循环。另设Melt Curve阶段，95℃ 15 s → 60℃ 15 s → 升温至95℃并保持15 s，采集升温过程的熔解信号，记录实际升温参数。",
  ratio280Min: "1.9",
  ratio280Max: "",
  ratio230Min: "1.9",
  loss: "10",
  recipes: [
    {
      id: "MIX-NHEK-D7268S-20UL-V1",
      name: "D7268S · 20 µL · Low ROX · RNA 2 µL",
      stage: "qpcr",
      total: "20",
      components: [
        {
          id: "NHEK-BUFFER",
          name: "SYBR Green One-Step Reaction Buffer (2×)",
          volume: "10",
          shared: true,
        },
        {
          id: "NHEK-ENZYME",
          name: "SYBR Green One-Step Enzyme Mix (10×)",
          volume: "2",
          shared: true,
        },
        {
          id: "NHEK-PRIMERS",
          name: "本基因正反向引物混合液（各3 µM）",
          volume: "2",
          shared: true,
        },
        { id: "NHEK-ROX", name: "Low ROX (50×)", volume: "0.4", shared: true },
        {
          id: "NHEK-WATER",
          name: "RNase-free Water",
          volume: "3.6",
          shared: true,
        },
        {
          id: "NHEK-RNA",
          name: "RNA模板 / NTC等体积水",
          volume: "2",
          shared: false,
        },
      ],
    },
  ],
  protocol: `NHEK RNA抽提及一步法qRT-PCR · v1.0
依据碧云天R0026和D7268官方说明书Version 2024.03.12；仪器由用户照片确认是Applied Biosystems QuantStudio 5。按96孔板、20 µL/孔编写，0.1 mL或0.2 mL模块及耗材需在仪器上核对。

一、方法与实际记录
流程为NHEK → RNA抽提 → RNA质检 → RNA上样准备 → 配板 → 一步法逆转录及qPCR。逆转录和PCR在同一反应孔连续进行。40 µL洗脱、200 ng RNA/孔、技术三复孔、10%配液余量为本方案起始设定，后续按实际结果验证。新实验的实际步骤、浓度、处理和运行信息由操作者填写。

二、准备
登记细胞供者/批次、传代数、培养容器、处理组、处理时间、汇合度及生物学重复编号。准备RNase-free枪头、离心管、纯化柱和洗脱管。R0026抽提全程及离心均在室温。D7268S于−20℃避光保存；缓冲液充分融化后混匀，黏稠酶液轻轻混匀、短暂离心，配反应时置冰盒内。

三、RNA抽提
每份以50万–100万个NHEK细胞起步。吸净培养液，加300 µL裂解液，轻柔吹打5–10次至澄清并转管；加入等体积结合液，颠倒3–5次。混合液及沉淀一并上柱，12,000 × g、30 s，弃流出液。加600 µL洗涤液Ⅰ，按相同条件离心并弃流出液。加600 µL洗涤液Ⅱ，同样离心后再洗涤一次。14,000–16,000 × g空柱离心2 min。换洗脱管，柱膜中央加40 µL洗脱液，室温2–3 min，最高速30 s，收集RNA。
超过100万个细胞，按说明书改用600 µL裂解液和等体积结合液并分两次过同一柱。操作部分建议细胞一般不超过500万。离心机启动较慢时30 s可调整至60 s。洗脱允许30–50 µL，本方案选择40 µL。结合液、洗涤液已经含乙醇。
可选DNase处理位于洗涤Ⅰ之后。每柱80 µL反应液含10 U RNase-free DNase I，室温15 min，随后直接洗涤Ⅱ。DNase需另备，依据所用酶和配套缓冲液配制，保留实际处理记录。

四、质检及RNA准备
以同一洗脱液作空白测RNA浓度、A260/A280和A260/A230。说明书报告常见范围分别为2.0–2.2和1.9–2.2。系统低于1.9提示复核，需结合吸收光谱、完整性及扩增情况判断。
首轮起始目标为200 ng总RNA/孔，可配至100 ng/µL后加2 µL。原液浓度低于目标工作浓度时，应调整共同投入量或模板体积。厂家常用总RNA投入范围100 ng–1 µg/孔，模板体积可在2–5 µL调整。RNA体积=目标质量/浓度。保持可比较样本投入量一致。

五、20 µL体系
2× Reaction Buffer 10 µL；10× Enzyme Mix 2 µL；正反向引物混合液（每条各3 µM）2 µL；50× Low ROX 0.4 µL；RNA 2 µL；水3.6 µL。每条引物终浓度300 nM。
如改用分开的10 µM正向和反向引物，每条各加0.6 µL，RNA仍为2 µL时水改为4.4 µL。采用原3 µM各条引物混合液时，RNA体积V µL对应水量为5.6−V µL。更改后需同步修改反应体系并核对20 µL总量。
每个基因分别配共用混合液。按实际孔数×1.10计算共用组分，先分装18 µL，再加入2 µL RNA；NTC加入2 µL无RNA酶水。混匀、封板、短暂离心后上机。

六、对照与重复
建议每个生物学样本×基因设置3个技术复孔，各引物设NTC。生物学重复来自独立培养/处理。内参需验证在本次处理条件下稳定。Enzyme Mix同时含逆转录酶和Taq酶，无逆转录验证需另行配置保留PCR活性而缺少逆转录活性的体系，并另建实验记录。

七、QuantStudio 5
反应体积20 µL，检测染料SYBR Green，被动参比ROX，配液选择Low ROX。程序为50℃15 min，95℃2 min，再运行40循环的95℃15 s与60℃30 s，在60℃阶段采集荧光。建立Melt Curve阶段，按95℃15 s、60℃15 s、升至95℃15 s，并启用升温过程采集及记录实际升温参数。
本版从厂家允许的逆转录15–30 min、退火/延伸15–30 s中选用15 min和30 s，需对实际引物验证。长片段、高GC或退火温度低于60℃的引物按说明书优化。

八、记录与归档
保存RNA原液浓度、稀释倍数、实际模板体积及投入量、试剂批号、DNase处理、孔位、引物、生物学/技术重复、实际温控程序、扩增与熔解曲线、逐孔Ct和NTC结果。未检出与尚未登记分别标记，排除孔保留原因。上传仪器原始文件和结果导出文件。

官方来源
R0026说明书 https://www.beyotime.com/Manual/R0026%20RNAeasy动物RNA抽提试剂盒(离心柱式).pdf
D7268说明书 https://www.beyotime.com/Manual/D7268%20BeyoFast%20SYBR%20Green%20One-Step%20qRT-PCR%20Kit.pdf
QuantStudio 5的Low ROX建议 https://www.thermofisher.com/order/catalog/product/A28139/faqs`,
};

export const nhekRecord: RecordItem = {
  id: "METHOD-NHEK-R0026-D7268S-QS5-V1",
  kind: "method",
  version: 1,
  updated: "2026-11-02T08:00:00+08:00",
  data: nhekMethod,
};
