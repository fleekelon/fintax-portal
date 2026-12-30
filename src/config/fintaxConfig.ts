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
  author: 'Frank (fleekelon)',
};

/**
 * 官网公开指标单一真相源（由 src/config/portalMetrics.json 统一驱动并自动同步 plugin.html / manifest.json）。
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
    label: '500 万登记线',
    enLabel: '5M VAT Line',
    metric: '看近 12 个月销售额',
    enMetric: 'Last 12 months',
    summary: '按连续 12 个月（按季申报的看 4 个季度）累计销售额，看离 500 万一般纳税人登记线还有多远。缺账单的月份单独标出来，不当成零收入。',
    enSummary: 'Adds up the last 12 months of sales (4 quarters for quarterly filers) to show how far you are from the CNY 5M general VAT registration line.',
  },
  {
    id: 'cliff7500',
    formation: 'sphere',
    label: '7,500 万利润线',
    enLabel: '75M Profit Line',
    metric: '税额 15 万 → 80 万',
    enMetric: '150k → 800k (at 80M)',
    summary: '按 4% 核定利润，收入 7,500 万对应利润 300 万，企业所得税 15 万。超过后全部利润按 25% 算，收入 8,000 万时要交 80 万。',
    enSummary: 'At a 4% deemed profit rate, CNY 75M in sales owes 150k in income tax. Above that, all profit is taxed at 25%: 800k at CNY 80M.',
  },
  {
    id: 'return16',
    formation: 'helix',
    label: '退货退运免税',
    enLabel: '2026#16 Returns',
    metric: '2026 年第 16 号公告',
    enMetric: 'Notice 2026#16',
    summary: '出口后退回来的货，按条件判断进口关税、增值税和消费税能不能免。',
    enSummary: 'Checks whether returned exports qualify for exemption from import duty, VAT and consumption tax.',
  },
  {
    id: 'rebate9810',
    formation: 'cylinder',
    label: '9810 退税核对',
    enLabel: '9810 Rebate',
    metric: '次年 4 月底前核对',
    enMetric: 'By April next year',
    summary: '海外仓出口先退的税，和实际卖掉的货对一遍，算出次年 4 月底前要调整的差额。',
    enSummary: 'Compares the rebate already received on overseas-warehouse exports with what was actually sold, and works out the adjustment.',
  },
  {
    id: 'fiveStep',
    formation: 'grid',
    label: '生产企业免抵退',
    enLabel: '5-Step Rebate',
    metric: '分五步算',
    enMetric: 'Step by step',
    summary: '生产企业的出口退税分五步算，展开就能看到计算过程，方便自己复核。',
    enSummary: 'Works out a manufacturer’s export rebate in five steps. Open the result to see the working.',
  },
  {
    id: 'fourLayer',
    formation: 'stack',
    label: '四层对账',
    enLabel: '4-Layer Bridge',
    metric: '报送→到账→账务→申报',
    enMetric: 'Report→Payout→Books→Tax',
    summary: '把平台报送数、平台扣费、还没到账的钱和银行实收一层层拆开，找出差在哪。',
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
    workbook: '60A · 362 项税号清单',
    enWorkbook: '60A · 362-Code List',
    title: '295 项出口退税分期取消 + 67 项新能源车 2027-04-01 降 9%',
    enTitle: '295 HS Rebates Phased Out + 67 NEV Cut to 9% (2027-04-01)',
    impact: '362 项税号按官方附件逐个核对 · 分三批生效',
    enImpact: '362 codes checked against the official annexes · 3 effective dates',
    detail: '2026-04-01 起光伏及 8543400090 电子烟等 249 项取消退税；22 项电池按报关单出口日 2026-04-01 至 2026-12-31 锁 6%、2027-01-01 归零（原则适用 2026#11 视同内销征税；按税总 2026#24，税款所属期 2027-01-01 起统一启用新版《增值税及附加税费申报表》［合并一般/小规模表］，仅针对出口适用征税政策的货物，在税款所属期 2027-01-01 以后办理增值税申报时于电子税务局做用途确认，1 月申报 2026 年的税不适用）；2027-01-01 起新税号 8507.8010（自 8507.8090 拆出）、6910.1011/.1019/.1090（自 6910.1000 拆出）按原编码口径可能取消退税、待核 2027 年出口退税率文库（不写死 0）；2027-04-01 起 67 项新能源汽车降至 9%，竹木与 8543400010 电子烟设备等 24 项同步取消。',
    enDetail: '2026-04-01: 249 items (solar, 8543400090 e-cigarettes, etc.) cancelled; 2027-01-01: 22 battery codes drop from 6% (locked through 2026-12-31 by export date) to 0% (deemed domestic VAT under 2026#11; under STA Notice 2026#24, the unified new VAT & surtax return applies to tax periods from 2027-01-01 onward, and export purpose confirmation in the e-tax bureau applies only to exported goods subject to VAT taxation when filing VAT returns for tax periods from 2027-01-01 onward—not to Jan filings for 2026 tax periods); new 2027 tariff codes 8507.8010 and 6910.1011/.1019/.1090 may lose export rebates following their parent codes, pending verification in the 2027 export rebate rate library (not hardcoded to 0%); 2027-04-01: 67 NEV codes cut to 9% and 24 items (8543400010 e-cigarette devices, bamboo/wood, etc.) cancelled.',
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
    title: '电池消费税先 2%、再 4%，减免要先有检测报告',
    enTitle: 'Battery Consumption Tax 2%, Then 4%; Relief Needs a Test Report',
    impact: '2026#20 公告 · 符合条件出口消费税可享退免 · 成品充电宝/成套储能除外',
    enImpact: 'Notice 2026#20 · Qualifying export excise refunds stay · Power banks/ESS excluded',
    detail: '锂原电池、锂离子电芯/电池组等应税电池 2026-09-01 起 2%、2027-09-01 起 4%，一般光伏电池 2027-04-01 起 2%、2028-04-01 起 4%；享 2% 减征与新技术免征均须符合国标并在首次申报前备齐有效 CMA 附表覆盖报告；成品充电宝、成套储能系统不在 2026#20 征税范围。',
    enDetail: 'Taxable lithium primary/ion cells & packs: 2% from 2026-09-01, 4% from 2027-09-01; standard PV cells: 2% from 2027-04-01, 4% from 2028-04-01. Both the 2% reduction and new-tech exemptions require meeting applicable national standards and holding a valid CMA report (with accredited scope covering the tested item) before initial declaration; finished power banks & integrated ESS are outside Notice 2026#20 scope, and qualifying export excise refunds remain eligible.',
  },
  {
    id: 'm4',
    date: '2026-07–2027-07',
    workbook: '62A · 美线清关与 IEEPA 退税',
    enWorkbook: '62A · US Customs & IEEPA Refund',
    title: '美线多加 12.5% 关税 / T86 暂停 / FIOR+CTPAT 强监管 & IEEPA 退税',
    enTitle: 'US +12.5% Duty, T86 Suspension, FIOR+CTPAT Mandate & IEEPA Refund',
    impact: '2026-07-24 起中国货多数加 12.5% · 2027-01-05 FIOR 生效（未报身份拒单 / 资格未过 05-05 前警告、05-06 拒单 / 01-31 前申请豁免）· CIT Slip Op. 26-156',
    enImpact: '+12.5% on most China-origin goods since 2026-07-24 · FIOR effective 2027-01-05 (no status = reject / failed check warned thru 05-05, rejected 05-06+ / apply by 01-31) · CIT Slip Op. 26-156',
    detail: '2026-07-24 起，中国和香港原产货进美国，除列明的豁免外，要在原有关税之外再加 12.5%（强迫劳动 301，HTSUS 9903.05.31 / 9903.05.43，91 FR 47318，CSMS #69326983）；豁免只看 9903.05.85–9903.05.92，例如已征 232 的钢铝铜和汽车零件。2027-01-05 起 91 FR 69977（19 CFR §110.2(b)）生效（空壳美司 LLC 失效；本土 IOR 须在美依法设立且位于美国，持续满足 ≥51% 美籍/绿卡实益所有与控制，或由本申报主体自身持续直接持有重大金额无负担美国不动产——法条原文为 significant amount of unencumbered real property，未写死固定金额，由 CBP 个案核验）。依 CBP CSMS #70738275（2026-12-22）分三种情况执行：① 未在 ACE 申报进口商是美国还是境外的，2027-01-05 起直接拒单，无宽限期；② CTPAT 等资格验证未通过的（双方均无 CTPAT validated/certified，或非 validated 报关行以自身作 IOR 代美国委托人报关却未填明委托人），2027-05-05 23:59 前只发警告不处罚，2027-05-06 起拒单（§111.29 延期须申请获准、最晚 2027-05-06）；③ 境外进口商想在 2028-07-05 23:59 前继续自行申报或用任意持牌报关行，须在 2027-01-31 23:59 前提交 CTPAT 申请并取得认证（CTPAT-certified）——已按期申请但尚未拿到认证的境外进口商，在获认证前须委托 CTPAT-validated 或 certified 持牌报关行申报（获认证后即可自报或用任意持牌报关行至 2028-07-05 23:59）；已按期申请但尚未拿到认证的报关行，在获认证前不得代理无 certified/validated 资质的境外进口商（被 CTPAT 暂停、移除或认定不合格者不适用；2028-07-06 起尚未 CTPAT-validated 的境外进口商须委托 CTPAT-validated 报关行）。CBP 表示临时最终规则（TFR）最迟于 2027-01-05 发布，正式文本出来后以它为准。同步留意 USTR Section 301 178 项豁免（9903.88.69 / 9903.88.70）延至 2027-01-09 23:59 EST（到期无自动续延承诺，且不免上面的 12.5%）；IEEPA 退税按 CIT 26-01088（Slip Op. 26-156，2026-12-18）推进——法院授权向未单独起诉集体成员之已最终清算条目（CAPE Phase 3）重清算发退税并责令 CBP 至 2027-02-16 适配，保留 DOJ 上诉风险提示。',
    enDetail: 'Since 2026-07-24, goods of China and Hong Kong origin pay an extra 12.5% on top of existing duties unless listed as exempt (Section 301 forced labor, HTSUS 9903.05.31 / 9903.05.43, 91 FR 47318, CSMS #69326983); exemptions are limited to 9903.05.85–9903.05.92, such as steel, aluminum, copper and auto parts already under Section 232. 91 FR 69977 (19 CFR §110.2(b)) takes effect 2027-01-05 (shell US LLCs fail; domestic IOR requires US establishment & location plus ≥51% US citizen/green-card beneficial ownership & control, or the filing entity continuously and directly holding a significant amount of unencumbered US real property assessed case-by-case by CBP with no fixed statutory dollar cap). Under CBP CSMS #70738275 (2026-12-22), enforcement splits into three cases: (1) entries missing an ACE declaration of US vs. Foreign IOR status are rejected directly from 2027-01-05 with no phase-in; (2) failed CTPAT qualification validations (neither foreign IOR nor broker is CTPAT-validated/certified, or a non-validated broker acting as IOR for a US principal fails to identify the client) receive ACE warnings without penalty through 2027-05-05 23:59 and are rejected from 2027-05-06 (§111.29 extensions require approval, max 2027-05-06); (3) foreign IORs seeking to self-file or hire any licensed broker through 2028-07-05 23:59 must submit a CTPAT application by 2027-01-31 23:59 and become CTPAT-certified—timely foreign IOR applicants not yet certified must use a CTPAT-validated or certified broker until certified, while timely broker applicants not yet certified may not file for non-certified/validated foreign IORs until certified (suspended/removed/ineligible parties are excluded; from 2028-07-06 non-validated foreign IORs must use a CTPAT-validated broker). CBP expects to publish the Temporary Final Rule (TFR) no later than 2027-01-05; the published text controls. Also track USTR Section 301 178 exclusions (9903.88.69 / 9903.88.70) through 2027-01-09 23:59 EST (no automatic renewal; they do not cover the 12.5%) and IEEPA refunds under CIT 26-01088 (Slip Op. 26-156, 2026-12-18), which authorizes CAPE Phase 3 reliquidation refunds for liquidated entries of non-suing class members and orders CBP system readiness by 2027-02-16 (DOJ appeal risk noted).',
  },
];

export const SITE_COPY = {
  zh: {
    heroModeBreathe: '平铺',
    heroModeFloat: '立体',
    heroPrefix: '账单拖进来，查清',
    heroWords: ['哪笔少收', '哪笔没到', '税差多少', '还缺什么'],
    heroSuffix: '',
    heroDesc: `免费开源插件，装在自己电脑上用。支持 ${PORTAL_METRICS.pluginPlatforms} 个销售平台、${PORTAL_METRICS.pluginWallets} 个收款通道和国内银行回单，账单不上传。`,
    heroCta: '安装插件 / 看知识库',
    chapters: [
      {
        id: 'offline' as ChapterId,
        label: '查账单',
        enLabel: 'Plugin',
        title: '查账单',
        subtitle: `${PORTAL_METRICS.pluginPlatforms} 个平台、${PORTAL_METRICS.pluginWallets} 个收款通道和银行回单，放在一起对。`,
        expandedSub: '导入账单，就能看到哪笔差了、差在哪。没导银行回单的，会标成待核对。',
      },
      {
        id: 'engines' as ChapterId,
        label: '算税费',
        enLabel: 'Plugin',
        title: '算税费',
        subtitle: `${PORTAL_METRICS.pluginEngines} 项常用测算，可以展开看计算过程。`,
        expandedSub: '点下面的题目，看每一项算什么。',
      },
      {
        id: 'ima' as ChapterId,
        label: '知识库',
        enLabel: 'IMA Knowledge Base',
        title: '知识库',
        subtitle: `政策依据、操作步骤和 ${PORTAL_METRICS.imaWorkbooks} 本 Excel 底稿，共 ${PORTAL_METRICS.imaTotalDocs} 条。`,
        expandedSub: '2026–2027 年影响利润的 4 件事，点编号看生效日期和对应底稿。',
      },
      {
        id: 'delivery' as ChapterId,
        label: '怎么开始',
        enLabel: 'Get Started',
        title: '怎么开始',
        subtitle: '先免费用插件对账，要现成底稿再看知识库。',
        expandedSub: '三种用法，按需要选。',
      },
    ],
    wbBadge: '拖动滑块试算，也可以看插件和知识库的画面',
    ctaTitle: '账单留在你的电脑上。\n底稿和政策，看知识库。',
    ctaDesc: `可以直接用网页版，也可以装插件。知识库有 ${PORTAL_METRICS.imaFreePublicGuides} 篇免费看。平台或银行还没支持的，发一份去掉隐私的样表来，可以免费加。`,
    btnInstall: '复制安装命令',
    btnImaQr: '扫码看知识库',
    btnWechat: '复制微信号 emjj6666',
    footerLeft: 'Frank (fleekelon) · dsh-fintax × 腾讯 IMA 跨境财税知识库',
    footerRight: '使用范围与隐私说明',
    disclaimerTitle: '使用范围与隐私说明',
    disclaimerBody: `1. 隐私：账单只在你自己的电脑上读取和计算，不上传服务器。\n2. 用途：插件结果和页面试算只用来初步核对、找差额、列出要补的凭证，不能当记账凭证、报税依据或审计意见。\n3. 内容：插件免费开源，只含对账和算税功能；政策解读、操作步骤和 ${PORTAL_METRICS.imaWorkbooks} 本 Excel 底稿在腾讯 IMA 知识库里。`,
  },
  en: {
    heroModeBreathe: 'Flat',
    heroModeFloat: 'Depth',
    heroPrefix: 'Drop in statements, find ',
    heroWords: ['short payments', 'missing payouts', 'tax gaps', 'missing records'],
    heroSuffix: '',
    heroDesc: `A free, open-source plugin that runs on your own computer. Covers ${PORTAL_METRICS.pluginPlatforms} sales platforms, ${PORTAL_METRICS.pluginWallets} payout channels and Chinese bank receipts. Statements are never uploaded.`,
    heroCta: 'Install / Explore KB',
    chapters: [
      {
        id: 'offline' as ChapterId,
        label: 'Statements',
        enLabel: 'Plugin',
        title: 'Check Statements',
        subtitle: `${PORTAL_METRICS.pluginPlatforms} platforms, ${PORTAL_METRICS.pluginWallets} payout channels and bank receipts, matched together.`,
        expandedSub: 'Import statements to see which payment is off and where. Without a bank receipt, a payout is marked as unverified.',
      },
      {
        id: 'engines' as ChapterId,
        label: 'Taxes',
        enLabel: 'Plugin',
        title: 'Work Out Taxes',
        subtitle: `${PORTAL_METRICS.pluginEngines} common calculations. Open any result to see the working.`,
        expandedSub: 'Pick a topic below to see what each one works out.',
      },
      {
        id: 'ima' as ChapterId,
        label: 'Knowledge',
        enLabel: 'IMA Knowledge Base',
        title: 'Knowledge Base',
        subtitle: `Policy sources, how-to guides and ${PORTAL_METRICS.imaWorkbooks} Excel workbooks, ${PORTAL_METRICS.imaTotalDocs} items in all. In Chinese.`,
        expandedSub: 'Four changes that affect profit in 2026–2027. Pick a number for dates and the matching workbook.',
      },
      {
        id: 'delivery' as ChapterId,
        label: 'Get Started',
        enLabel: 'Get Started',
        title: 'Get Started',
        subtitle: 'Start free with the plugin, then use the knowledge base for ready-made workbooks.',
        expandedSub: 'Three ways to use it.',
      },
    ],
    wbBadge: 'Drag the sliders to try it, or view plugin and knowledge base screens',
    ctaTitle: 'Statements stay with you.\nWorkbooks one scan away.',
    ctaDesc: `Use the web version or install the plugin. ${PORTAL_METRICS.imaFreePublicGuides} guides are free. Platform or bank missing? Send a redacted sample and it can be added for free.`,
    btnInstall: 'Copy Install Command',
    btnImaQr: 'Knowledge Base QR',
    btnWechat: 'Copy WeChat emjj6666',
    footerLeft: 'Frank (fleekelon) · dsh-fintax × Tencent IMA FinTax KB',
    footerRight: 'Scope & Privacy',
    disclaimerTitle: 'Scope & Privacy',
    disclaimerBody: `1. Privacy: statements are read and processed only on your own computer. They are not uploaded.\n2. Use: results are for a first check, finding differences and listing missing records. They are not accounting vouchers, tax filings or audit opinions.\n3. Content: the plugin is free and open source and covers reconciliation and tax calculations only. Policy notes, how-to guides and ${PORTAL_METRICS.imaWorkbooks} Excel workbooks are in the Tencent IMA knowledge base.`,
  },
};
