/// <reference types="vite/client" />
import portalMetricsJson from './portalMetrics.json';

export type Lang = 'zh' | 'en';
export type Theme = 'light' | 'dark';
export type HeroMode = 'breathe' | 'float';
export type FormationId = 'grid' | 'ring' | 'helix' | 'sphere' | 'cylinder' | 'stack';
export type ChapterId = 'offline' | 'engines' | 'ima' | 'delivery';

export function assetUrl(path: string): string {
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

export interface MediaItem {
  id: string;
  src: string;
  title: string;
  tag: string;
}

export const LINKS = {
  github: 'https://github.com/fleekelon/dsh-fintax',
  npm: 'https://www.npmjs.com/package/dsh-fintax',
  cliInstall: 'dsh plugin --profile desktop add dsh-fintax',
  wechat: 'emjj6666',
  email: '381101869@qq.com',
  author: 'Frank (fleekelon)',
};

/**
 * 官网公开指标单一真相源（由 src/config/portalMetrics.json 统一驱动并自动同步 index.html / manifest.json）。
 * - pluginChannels / pluginEngines：当前已正式发版上线通道数（17 通道 + Stage 3 银行回单核销）与确定性算税引擎数（14 引擎）
 * - imaTotalDocs / imaFreePublicGuides / imaFormulas：腾讯 IMA 跨境财税知识库实盘公开计数
 */
export const PORTAL_METRICS = portalMetricsJson;

export const CHANNELS_DATA = {
  platforms: [
    'Amazon',
    'TikTok Shop',
    'Temu (半/全托管)',
    'AliExpress (POP/Choice)',
    'Shopee',
    'Shopify 独立站',
    'SHEIN',
    'Walmart',
    'Lazada',
    'PayPal 资金池',
    'Stripe',
  ],
  enPlatforms: [
    'Amazon',
    'TikTok Shop',
    'Temu (Semi/Full)',
    'AliExpress (POP/Choice)',
    'Shopee',
    'Shopify DTC',
    'SHEIN',
    'Walmart',
    'Lazada',
    'PayPal Balance',
    'Stripe',
  ],
  wallets: [
    'WorldFirst 万里汇',
    'Payoneer 派安盈',
    'Airwallex 空中云汇',
    'LianLian 连连国际',
    'PingPong',
    'SUNRATE 寻汇',
  ],
  enWallets: ['WorldFirst', 'Payoneer', 'Airwallex', 'LianLian Global', 'PingPong', 'SUNRATE'],
};

export interface EngineScenario {
  id: string;
  formation: FormationId;
  label: string;
  enLabel: string;
  metric: string;
  enMetric: string;
  summary: string;
  enSummary: string;
}

export const ENGINE_SCENARIOS: EngineScenario[] = [
  {
    id: 'vat500',
    formation: 'ring',
    label: '500万登记雷达',
    enLabel: '5M VAT Radar',
    metric: '≤12月 / 4季滚动',
    enMetric: '≤12M / 4Q Rolling',
    summary: '连续 12 月/4 季超过 500 万一般纳税人登记阈值动态预警，自动分离缺档月与确认零收入月。',
    enSummary: 'Rolling 12-month >5M CNY general VAT taxpayer threshold monitor.',
  },
  {
    id: 'cliff7500',
    formation: 'sphere',
    label: '7500万小微崖',
    enLabel: '75M CIT Cliff',
    metric: '15万 → 80万 (8000万)',
    enMetric: '150k → 800k (at 80M)',
    summary: '4% 核定下对应 300 万所得额崖：7,500 万缴 15 万，超崖全额按 25% 计税（8,000 万时达 80 万）。',
    enSummary: 'At 4% deemed profit rate, 75M owes 150k; crossing triggers flat 25% CIT (800k at 80M).',
  },
  {
    id: 'return16',
    formation: 'helix',
    label: '2026#16 退运',
    enLabel: '2026#16 Returns',
    metric: 'cbec_return_duty_exempt',
    enMetric: 'cbec_return_duty_exempt',
    summary: '跨境电商出口退运商品免征进口关税、增值税及消费税精准判定。',
    enSummary: 'Deterministic duty & VAT exemption check for cross-border return goods.',
  },
  {
    id: 'rebate9810',
    formation: 'cylinder',
    label: '9810 退税校准',
    enLabel: '9810 Rebate',
    metric: '次年 4 月汇算校准',
    enMetric: 'Apr Year+1 True-Up',
    summary: '海外仓预退税与实际实现销售口径次年 4 月底差额校准引擎。',
    enSummary: '9810 overseas warehouse pre-rebate vs actual sales reconciliation.',
  },
  {
    id: 'fiveStep',
    formation: 'grid',
    label: '五步免抵退',
    enLabel: '5-Step Rebate',
    metric: 'BigInt 0.01 分精度',
    enMetric: 'BigInt 0.0001 CNY',
    summary: '生产企业免抵退税五步定点数核算，0 浮点误差、0 大模型幻觉。',
    enSummary: 'Manufacturer exempt-credit-refund 5-step BigInt fixed-point engine.',
  },
  {
    id: 'fourLayer',
    formation: 'stack',
    label: '四层口径桥接',
    enLabel: '4-Layer Bridge',
    metric: '报送→到账→账务→申报',
    enMetric: 'Report→Payout→Books→Tax',
    summary: '把平台报送、订单扣费、在途余额与银行实收分层拆平，定位每一分差额。',
    enSummary: 'Bridges platform report, deductions, in-transit balance, and bank receipts.',
  },
];

export interface PolicyMilestone {
  id: string;
  date: string;
  workbook: string;
  enWorkbook: string;
  title: string;
  enTitle: string;
  impact: string;
  enImpact: string;
  detail: string;
  enDetail: string;
}

export const POLICY_MILESTONES: PolicyMilestone[] = [
  {
    id: 'm1',
    date: '2026-04–2027-04',
    workbook: '60A · 362项零差异字典',
    enWorkbook: '60A · 362-Code Zero-Diff Dict',
    title: '295 项出口退税分期取消 + 67 项新能源车 2027-04-01 降 9%',
    enTitle: '295 HS Rebates Phased Out + 67 NEV Cut to 9% (2027-04-01)',
    impact: '2026#2 & #29 财政部原件逐码核验 362/362 · 三批生效日分期落地',
    enImpact: '362/362 verified vs MOF 2026#2 & #29 PDFs · 3 staged effective dates',
    detail: '2026-04-01 起光伏及 8543400090 电子烟等 249 项取消退税；22 项电池按报关单出口日 2026-04-01 至 2026-12-31 锁 6%、2027-01-01 归零（原则适用 2026#11 视同内销征税，配合 2027-01-01 施行的税总 2026#24 统一启用新版《增值税及附加税费申报表》［合并一般/小规模表］规范填报征税出口与进料加工复出口数据）；2027-04-01 起 67 项新能源汽车降至 9%，竹木与 8543400010 电子烟设备等 24 项同步取消。',
    enDetail: '2026-04-01: 249 items (solar, 8543400090 e-cigarettes, etc.) cancelled; 2027-01-01: 22 battery codes drop from 6% (locked through 2026-12-31 by export date) to 0% (deemed domestic VAT under 2026#11, reported on the unified new VAT & surtax return under STA Notice 2026#24 effective 2027-01-01 merging general/small-scale forms and standardizing taxable export & processing-trade re-export reporting); 2027-04-01: 67 NEV codes cut to 9% and 24 items (8543400010 e-cigarette devices, bamboo/wood, etc.) cancelled.',
  },
  {
    id: 'm2',
    date: '2026-07 / 11',
    workbook: '18A · 欧盟低值包裹测算表',
    enWorkbook: '18A · EU Low-Value Parcel Model',
    title: '欧盟 ≤€150 低值包裹每项多掏 €3 + €2',
    enTitle: 'EU Low-Value Parcels: +€3 Duty & +€2 Handling Fee',
    impact: '7 月起 €3 临时关税 + 11 月起 €2 处理费 + PID',
    enImpact: '€3 interim duty (Jul) + €2 handling fee (Nov) + PID filing',
    detail: '按税则归类项与计费项叠加计费（按 Reg (EU) 2026/2108 & 2026/2152，超 €150 B2C 远程销售不适用 €3 临时关税而改走常规从价关税，但 €2 处理费仍照常适用），直邮小包毛利直接承压，需重算直邮 vs 欧盟本地仓成本。',
    enDetail: 'Per-tariff-line charges compress direct parcel margins (under Reg (EU) 2026/2108 & 2026/2152, B2C distance sales over €150 switch from the €3 duty to regular ad valorem duty, while the €2 handling fee still applies); compare direct mail vs EU warehouse.',
  },
  {
    id: 'm3',
    date: '2026-09-01',
    workbook: '83A · 消费税与出口退免测算',
    enWorkbook: '83A · Battery Excise & Refund Model',
    title: '应税电池 2%→4% 消费税与 CMA 报告门禁',
    enTitle: 'Taxable Batteries 2%→4% Excise & CMA Gate',
    impact: '2026#20 公告 · 符合条件出口消费税可享退免 · 成品充电宝/成套储能除外',
    enImpact: 'Notice 2026#20 · Qualifying export excise refunds stay · Power banks/ESS excluded',
    detail: '锂原电池、锂离子电芯/电池组等应税电池 2026-09-01 起 2%、2027-09-01 起 4%，一般光伏电池 2027-04-01 起 2%、2028-04-01 起 4%；享 2% 减征与新技术免征均须符合国标并在首次申报前备齐有效 CMA 附表覆盖报告；成品充电宝、成套储能系统不在 2026#20 征税范围。',
    enDetail: 'Taxable lithium primary/ion cells & packs: 2% from 2026-09-01, 4% from 2027-09-01; standard PV cells: 2% from 2027-04-01, 4% from 2028-04-01. Both the 2% reduction and new-tech exemptions require meeting applicable national standards and holding a valid CMA report (with accredited scope covering the tested item) before initial declaration; finished power banks & integrated ESS are outside Notice 2026#20 scope, and qualifying export excise refunds remain eligible.',
  },
  {
    id: 'm4',
    date: '2027-01 / 07',
    workbook: '62A · 美线清关与 IEEPA 退税',
    enWorkbook: '62A · US Customs & IEEPA Refund',
    title: '美线 FIOR+CTPAT 强监管 / T86 暂停 & IEEPA 退税',
    enTitle: 'US FIOR+CTPAT Mandate, T86 Suspension & IEEPA Refund',
    impact: '2027-01-05 FIOR 生效（01-05~05-05 缓冲 / 05-06 拒单）· CIT Slip Op. 26-156',
    enImpact: 'FIOR effective 2027-01-05 (01-05–05-05 grace / 05-06+ reject) · CIT Slip Op. 26-156',
    detail: '2027-01-05 起 91 FR 69977（19 CFR §110.2(b)）生效且首日起须申报 US/Foreign IOR 身份（空壳美司 LLC 失效；本土 IOR 须在美依法设立且位于美国，持续满足 ≥51% 美籍/绿卡实益所有与控制，或由本申报主体自身持续直接持有重大金额无负担美国不动产——法条原文为 significant amount of unencumbered real property，未写死固定金额，由 CBP 个案核验）。依 CBP CSMS #70652318（2026-12-11），2027-01-05 至 2027-05-05 过渡缓冲期内 ACE 对不合规报关单仅下发 warning 警告暂不硬性拒单，且临时兼容 CTPAT-certified 或 CTPAT-validated 持牌报关行；2027-05-06 起转入 ACE 硬性拒单及终态 CTPAT-validated 严格核验（§111.29 延期须申请获准、最晚 2027-05-06）。同步留意 USTR Section 301 178 项豁免（9903.88.69 / 9903.88.70）延至 2027-01-09 23:59 EST（到期无自动续延承诺）；IEEPA 退税按 CIT 26-01088（Slip Op. 26-156，2026-12-18）推进——法院授权向未单独起诉集体成员之已最终清算条目（CAPE Phase 3）重清算发退税并责令 CBP 至 2027-02-16 适配，保留 DOJ 上诉风险提示。',
    enDetail: '91 FR 69977 (19 CFR §110.2(b)) takes effect 2027-01-05 with day-one US/Foreign IOR declaration (shell US LLCs fail; domestic IOR requires US establishment & location plus ≥51% US citizen/green-card beneficial ownership & control, or the filing entity continuously and directly holding a significant amount of unencumbered US real property assessed case-by-case by CBP with no fixed statutory dollar cap). Per CBP CSMS #70652318 (2026-12-11), during the 2027-01-05 to 2027-05-05 grace period ACE issues warnings only without outright rejection and temporarily allows CTPAT-certified or CTPAT-validated brokers, shifting on 2027-05-06 to hard rejection and final CTPAT-validated enforcement (§111.29 extensions require approval, max 2027-05-06). Also track USTR Section 301 178 exclusions (9903.88.69 / 9903.88.70) through 2027-01-09 23:59 EST (no automatic renewal) and IEEPA refunds under CIT 26-01088 (Slip Op. 26-156, 2026-12-18), which authorizes CAPE Phase 3 reliquidation refunds for liquidated entries of non-suing class members and orders CBP system readiness by 2027-02-16 (DOJ appeal risk noted).',
  },
];

export const SITE_COPY = {
  zh: {
    heroModeBreathe: '呼吸矩阵',
    heroModeFloat: '悬浮景深',
    heroPrefix: '从每个维度，穿透你的',
    heroWords: ['平台账单', '四层口径', '退税风险', '月结底稿'],
    heroSuffix: '。',
    heroDesc: `开源离线插件 dsh-fintax × 腾讯 IMA 跨境财税知识库。原始账单 100% 留在本机，0.55 秒核完 5 万行对账，串联 ${PORTAL_METRICS.imaWorkbooks} 本零误差联动 Excel 底稿。`,
    heroCta: '安装插件 / 获取知识库',
    chapters: [
      {
        id: 'offline' as ChapterId,
        label: '离线初筛',
        enLabel: 'dsh-fintax Offline',
        title: '离线初筛',
        subtitle: `${PORTAL_METRICS.pluginChannels} 通道 + 银行回单离线核对，0.55 秒跑完 50,000 行账单。`,
        expandedSub: '纯 ESM 零第三方依赖，原账不出电脑；支持 Stage 3 对公银行回单 5 键核销（未导回单仍诚实标定待核）。',
      },
      {
        id: 'engines' as ChapterId,
        label: '算税引擎',
        enLabel: `BigInt × ${PORTAL_METRICS.pluginEngines} Engines`,
        title: '算税引擎',
        subtitle: '告别大模型算账幻觉，BigInt 定点数 × 双指针合规雷达。',
        expandedSub: '点击下方 6 大高频财税场景，实时驱动背景 WebGL2 阵型变形并查看精确口径。',
      },
      {
        id: 'ima' as ChapterId,
        label: 'IMA 知识库',
        enLabel: 'IMA Knowledge Base',
        title: 'IMA 知识库',
        subtitle: `${PORTAL_METRICS.imaModules} 模块 · ${PORTAL_METRICS.imaTotalDocs} 条内容 · ${PORTAL_METRICS.imaWorkbooks} 本零漂移联动 Excel 底稿。`,
        expandedSub: '拖动下方「2026–2027 影响利润的 4 笔钱」时间轴，直击对应官方税号与底稿编号。',
      },
      {
        id: 'delivery' as ChapterId,
        label: '双轨闭环',
        enLabel: 'Open-Source × Moat',
        title: '双轨闭环',
        subtitle: '开源插件做工具外壳与排雷，IMA 与私域母表构筑专业护城河。',
        expandedSub: `免费导出零推广《月结核对单》，再按需进阶 IMA ${PORTAL_METRICS.imaFreePublicGuides} 篇免费橱窗与完整版 ${PORTAL_METRICS.imaWorkbooks} 本母表。`,
      },
    ],
    wbBadge: '实时双引擎体验台 · 切换实机截图 / IMA 3200px 架构图 / 拖动沙盘滑块算税',
    ctaTitle: '原始账单留在本机。\n专业底稿与风控，交给我们。',
    ctaDesc: `免费直装开源插件或打开免安装浏览器离线工作台跑通本月核对单，扫码先逛 IMA ${PORTAL_METRICS.imaFreePublicGuides} 篇免费公开问答；同步开放小众平台与城商行回单离线解析器免费定制共建。`,
    btnInstall: '复制安装命令',
    btnImaQr: '扫码看 IMA 公开橱窗',
    btnWechat: '复制微信 emjj6666',
    footerLeft: 'Frank (fleekelon) · dsh-fintax × 腾讯 IMA 跨境财税知识库',
    footerRight: '合规边界与离线隐私声明',
    disclaimerTitle: '合规边界与本机离线隐私声明',
    disclaimerBody: `1. 数据隐私：dsh-fintax 为纯 ESM 开源插件（零第三方运行时依赖），CSV/TSV/XLSX/ZIP 原始账单 100% 留在本机内存处理，不上传服务器。\n2. 合规边界：插件输出与页面沙盘测算仅用于原始账单本机离线初筛、差额定位与待补凭证跟进，不构成正式会计凭证、税务申报依据或鉴证意见。\n3. 双轨隔离：开源插件仅包含离线排雷与确定性算税引擎；完整政策解读、${PORTAL_METRICS.imaWorkbooks} 本联动 Excel 底稿与私域母表托管于腾讯 IMA 知识库。`,
  },
  en: {
    heroModeBreathe: 'Breathe',
    heroModeFloat: 'Float',
    heroPrefix: 'Audit every angle of your ',
    heroWords: ['settlements', '4-layer bridge', 'export rebates', 'month-end ledger'],
    heroSuffix: '.',
    heroDesc: `Open-source offline plugin dsh-fintax × Tencent IMA FinTax KB. Raw statements stay 100% local, reconciling 50k rows in 0.55s alongside ${PORTAL_METRICS.imaWorkbooks} verified Excel workbooks.`,
    heroCta: 'Install / Explore KB',
    chapters: [
      {
        id: 'offline' as ChapterId,
        label: 'Offline Audit',
        enLabel: 'dsh-fintax Offline',
        title: 'Offline Audit',
        subtitle: `${PORTAL_METRICS.pluginChannels} channels + Stage 3 bank receipt audit: 50,000 rows in ~0.55s.`,
        expandedSub: 'Zero runtime dependencies. Raw statements stay local with Stage 3 corporate bank receipt 5-key reconciliation.',
      },
      {
        id: 'engines' as ChapterId,
        label: 'Tax Engines',
        enLabel: `BigInt × ${PORTAL_METRICS.pluginEngines} Engines`,
        title: 'Tax Engines',
        subtitle: 'Zero LLM hallucination: BigInt fixed-point × dual compliance radar.',
        expandedSub: 'Pick any tax scenario below to morph the live 3D WebGL stage and inspect exact rules.',
      },
      {
        id: 'ima' as ChapterId,
        label: 'IMA KB',
        enLabel: 'IMA Knowledge Base',
        title: 'IMA Knowledge Base',
        subtitle: `${PORTAL_METRICS.imaModules} modules · ${PORTAL_METRICS.imaTotalDocs} docs · ${PORTAL_METRICS.imaWorkbooks} zero-drift linked Excel workbooks.`,
        expandedSub: 'Scrub the 2026–2027 4 profit-impacting policy milestones & matching workbooks.',
      },
      {
        id: 'delivery' as ChapterId,
        label: 'Dual Track',
        enLabel: 'Open-Source × Moat',
        title: 'Dual Track',
        subtitle: 'Open-source local engine + IMA professional knowledge moat.',
        expandedSub: `Export ad-free month-end sheets locally, then unlock ${PORTAL_METRICS.imaFreePublicGuides} free IMA guides or full ${PORTAL_METRICS.imaWorkbooks} workbooks.`,
      },
    ],
    wbBadge: 'Live FinTax Workbench · Inspect real UI captures, 3200px IMA diagrams & interactive tax sandbox',
    ctaTitle: 'Raw statements stay local.\nCompliance & workbooks, solved.',
    ctaDesc: `Launch the zero-install browser offline workbench or MIT plugin free, scan the IMA QR for ${PORTAL_METRICS.imaFreePublicGuides} public guides, or request custom offline parsers for niche platforms & bank receipts.`,
    btnInstall: 'Copy CLI Install',
    btnImaQr: 'IMA Public Showcase QR',
    btnWechat: 'Copy WeChat emjj6666',
    footerLeft: 'Frank (fleekelon) · dsh-fintax × Tencent IMA FinTax KB',
    footerRight: 'Compliance & Privacy Boundary',
    disclaimerTitle: 'Compliance Boundary & Local-Only Privacy Notice',
    disclaimerBody: `1. Local-Only Privacy: dsh-fintax is pure ESM with zero third-party runtime dependencies. All CSV/XLSX/ZIP statements are parsed strictly in local memory.\n2. Compliance Scope: Plugin outputs and interactive sandboxes are for preliminary offline screening, variance tracing, and evidence tracking only—not formal accounting vouchers or tax filings.\n3. Dual-Track Isolation: Open-source code ships deterministic engines only; full policy SOPs and ${PORTAL_METRICS.imaWorkbooks} linked Excel workbooks live inside Tencent IMA Knowledge Base.`,
  },
};
