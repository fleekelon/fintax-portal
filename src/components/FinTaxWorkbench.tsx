import { Layers, QrCode, ShieldCheck, Sliders, Terminal } from 'lucide-react';
import { forwardRef, useState } from 'react';
import { Lang, PORTAL_METRICS, SITE_COPY, Theme, assetUrl } from '../config/fintaxConfig';

interface FinTaxWorkbenchProps {
  mounted: boolean;
  lang: Lang;
  theme: Theme;
  onCopyCli: () => void;
  onOpenQr: () => void;
}

interface WorkbenchMetricsItem {
  k: string;
  v: string;
  enK: string;
  enV: string;
}

interface WorkbenchScene {
  id: string;
  title: string;
  enTitle: string;
  tag: string;
  enTag?: string;
  kind: 'sandbox' | 'image';
  img?: string;
  caption?: string;
  enCaption?: string;
  group: 'sandbox' | 'plugin' | 'ima';
  metrics: WorkbenchMetricsItem[];
}

function fmtCnyEn(wan: number): string {
  if (wan >= 100) {
    const m = wan / 100;
    return `¥${Number.isInteger(m) ? m.toFixed(0) : wan % 10 === 0 ? m.toFixed(1) : m.toFixed(2)}M`;
  }
  const k = wan * 10;
  return `¥${Math.abs(k - Math.round(k)) < 0.05 ? Math.round(k) : k.toFixed(1)}k`;
}

const SCENES: WorkbenchScene[] = [
  {
    id: 'sandbox',
    title: '收入和到手试算',
    enTitle: 'Revenue & Payout Sandbox',
    tag: '可以拖动',
    enTag: 'INTERACTIVE',
    kind: 'sandbox',
    group: 'sandbox',
    metrics: [
      { k: '计算精度', v: '精确到分', enK: 'Precision', enV: 'To the cent' },
      { k: '5万行实测', v: '0.55 秒离线', enK: '50k-Row Bench', enV: '0.55s Local Offline' },
      { k: '质量门禁', v: 'CI 全量单测 + 红队门禁', enK: 'Quality Gate', enV: 'Full CI Suite + Red-Team' },
    ],
  },
  {
    id: 'radar',
    title: `${PORTAL_METRICS.pluginChannels} 个通道查账单`,
    enTitle: `Statements from ${PORTAL_METRICS.pluginChannels} Channels`,
    tag: 'dsh-fintax',
    kind: 'image',
    img: assetUrl('/media/showcase/statement-radar.webp'),
    caption: `截图来自早期版本，现在支持 ${PORTAL_METRICS.pluginChannels} 个通道和银行回单`,
    enCaption: `Screenshot from an earlier version. The plugin now covers ${PORTAL_METRICS.pluginChannels} channels and bank receipts`,
    group: 'plugin',
    metrics: [
      {
        k: '支持的通道',
        v: `${PORTAL_METRICS.pluginPlatforms} 个平台 + ${PORTAL_METRICS.pluginWallets} 个收款通道`,
        enK: 'Channels',
        enV: `${PORTAL_METRICS.pluginPlatforms} Platforms + ${PORTAL_METRICS.pluginWallets} Wallets`,
      },
      {
        k: '核对顺序',
        v: '放款→结汇→银行回单',
        enK: '3-Stage Audit',
        enV: 'Payout → FX → Bank receipt',
      },
      { k: '避免重复计算', v: 'Shopify+PayPal/Stripe', enK: 'De-duplication', enV: 'Shopify + PayPal / Stripe' },
      { k: '多家公司', v: '分开存，不混账', enK: 'Entity Archive', enV: 'Multi-Entity Isolation' },
    ],
  },
  {
    id: 'engines',
    title: `${PORTAL_METRICS.pluginEngines} 项算税`,
    enTitle: `${PORTAL_METRICS.pluginEngines} Tax Calculations`,
    tag: 'dsh-fintax',
    kind: 'image',
    img: assetUrl('/media/showcase/calc-engines.webp'),
    caption: `截图来自早期版本，现在有 ${PORTAL_METRICS.pluginEngines} 项算税`,
    enCaption: `Screenshot from an earlier version. The plugin now has ${PORTAL_METRICS.pluginEngines} tax calculations`,
    group: 'plugin',
    metrics: [
      {
        k: '算税项目',
        v: `${PORTAL_METRICS.pluginEngines} 项`,
        enK: 'Engine Suite',
        enV: `${PORTAL_METRICS.pluginEngines} Engines / ${PORTAL_METRICS.pluginTools} Tools / ${PORTAL_METRICS.pluginSkills} Skills`,
      },
      { k: '第三方组件', v: '不依赖', enK: '3rd-Party Parts', enV: 'None' },
      { k: '开源协议', v: 'MIT，免费用', enK: 'License', enV: 'MIT · Actively Maintained' },
      { k: '安装渠道', v: 'GitHub / npm / DSH 市场', enK: 'Distribution', enV: 'GitHub / npm / DSH Market' },
    ],
  },
  {
    id: 'e2e',
    title: '桌面版实际画面',
    enTitle: 'DSH Desktop E2E Run',
    tag: 'dsh-fintax',
    kind: 'image',
    img: assetUrl('/media/showcase/e2e-tax.webp'),
    group: 'plugin',
    metrics: [
      { k: '运行环境', v: 'DSH 桌面版侧栏', enK: 'Environment', enV: 'DSH Desktop Sidebar' },
      { k: '没网时', v: '照样能用', enK: 'Offline Ready', enV: 'Runs Offline w/o IMA' },
      { k: '导出格式', v: 'HTML/PDF/MD/CSV', enK: 'Export Formats', enV: 'HTML / PDF / MD / CSV' },
    ],
  },
  {
    id: 'diag02a',
    title: '四层对账图 02A',
    enTitle: 'IMA 4-Layer Bridge 02A',
    tag: 'IMA 知识库',
    enTag: 'IMA KB',
    kind: 'image',
    img: assetUrl('/media/showcase/diagram-02a.webp'),
    group: 'ima',
    metrics: [
      {
        k: '内容数量',
        v: `${PORTAL_METRICS.imaTotalDocs} 条`,
        enK: 'KB Scale',
        enV: `${PORTAL_METRICS.imaModules} Modules / ${PORTAL_METRICS.imaTotalDocs} Items`,
      },
      {
        k: 'Excel 底稿',
        v: `${PORTAL_METRICS.imaWorkbooks} 本`,
        enK: 'Excel Workbooks',
        enV: `${PORTAL_METRICS.imaWorkbooks} Books / ${PORTAL_METRICS.imaWorksheets} Sheets`,
      },
      {
        k: '公式数量',
        v: PORTAL_METRICS.imaFormulas,
        enK: 'Formula Audit',
        enV: `${PORTAL_METRICS.imaFormulas} Formulas`,
      },
      { k: '政策跟踪', v: '10 项持续跟踪', enK: 'Policy Watch', enV: '10 Policy Canaries' },
    ],
  },
  {
    id: 'diag25a',
    title: '出口税务判断图 25A',
    enTitle: 'Export Tax Decision Tree 25A',
    tag: 'IMA 知识库',
    enTag: 'IMA KB',
    kind: 'image',
    img: assetUrl('/media/showcase/diagram-25a.webp'),
    group: 'ima',
    metrics: [
      {
        k: '退税调整税号',
        v: `${PORTAL_METRICS.imaHsCodes} 项，按官方附件核对`,
        enK: 'Verified HS Codes',
        enV: `${PORTAL_METRICS.imaHsCodes}, checked against official annexes`,
      },
      { k: '官方原件', v: '2026 年第 2 号、第 29 号', enK: 'Official PDFs', enV: 'MOF Notices 2026#2 & #29' },
      { k: '税案复盘', v: '10 起公开案例', enK: 'Audit Cases', enV: '10 Official Audit Cases' },
      {
        k: '免费区',
        v: `${PORTAL_METRICS.imaFreePublicGuides} 篇`,
        enK: 'Free Showcase',
        enV: `${PORTAL_METRICS.imaFreePublicGuides} Free Public Guides`,
      },
    ],
  },
];

export const FinTaxWorkbench = forwardRef<HTMLElement, FinTaxWorkbenchProps>(
  function FinTaxWorkbench({ mounted, lang, theme, onCopyCli, onOpenQr }, ref) {
    const copy = SITE_COPY[lang];
    const [sceneIdx, setSceneIdx] = useState(0);

    // Interactive Sandbox State (illustrative statutory thresholds & 4-layer bridge)
    const [annualWan, setAnnualWan] = useState(460); // 100..9000 万
    const [feePct, setFeePct] = useState(32); // 10..48%
    const [transitPct, setTransitPct] = useState(9); // 0..25%

    if (!mounted) return null;

    const scene = SCENES[sceneIdx];
    const vatPct = Math.min(100, Math.round((annualWan / 500) * 100));
    const cliffPct = Math.min(100, Math.round((annualWan / 7500) * 100));
    const deemedProfit = annualWan * 0.04; // 4% 核定应纳税所得额（万元）
    const estCitWan = deemedProfit <= 300 ? deemedProfit * 0.05 : deemedProfit * 0.25;
    const overVat500 = annualWan > 500;
    const overCliff = annualWan > 7500;

    // Monthly 4-layer bridge demo (万元)
    const monthlyReport = annualWan / 12;
    const feeAmt = (monthlyReport * feePct) / 100;
    const transitAmt = (monthlyReport * transitPct) / 100;
    const bankNet = Math.max(0, monthlyReport - feeAmt - transitAmt);

    return (
      <section
        ref={ref}
        className="wb-wrap"
        style={{
          opacity: 0,
          transform: 'translate3d(0, 24px, 0) scale(0.97)',
          pointerEvents: 'none',
          willChange: 'transform, opacity',
        }}
        aria-label="FinTax Interactive Dual-Engine Workbench"
      >
      <div className="wb-badge">{copy.wbBadge}</div>

      <div className="wb-window">
        <div className="wb-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a1a1aa' }}>
            <ShieldCheck size={14} color="#a3be72" />
            <strong style={{ color: '#fafafa' }}>FINTAX</strong>
            <span className="wb-topbar-sub" style={{ fontFamily: 'var(--f-mono)', fontSize: '10.5px' }}>
              dsh-fintax × IMA
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              gap: '4px',
              background: '#1c1c21',
              padding: '3px',
              borderRadius: '999px',
              fontSize: '11px',
            }}
          >
            {[
              { id: 'sandbox', label: lang === 'zh' ? '试算' : 'Sandbox', idx: 0 },
              { id: 'plugin', label: lang === 'zh' ? '插件' : 'Plugin', idx: 1 },
              { id: 'ima', label: lang === 'zh' ? '知识库' : 'IMA KB', idx: 4 },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSceneIdx(tab.idx)}
                style={{
                  border: 0,
                  cursor: 'pointer',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: scene.group === tab.id ? '#2e2e36' : 'transparent',
                  color: scene.group === tab.id ? '#fafafa' : '#8e8e98',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="wb-topbar-actions">
            <a
              href={`./workbench.html?lang=${lang}&theme=${theme}`}
              style={{
                border: '1px solid rgba(255,84,38,0.55)',
                background: '#ff5426',
                color: '#ffffff',
                borderRadius: '999px',
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 650,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              {lang === 'zh' ? '打开网页版 ↗' : 'Open Web App ↗'}
            </a>
            <button
              type="button"
              onClick={onCopyCli}
              style={{
                border: '1px solid rgba(255,255,255,0.14)',
                background: '#202026',
                color: '#fafafa',
                borderRadius: '999px',
                padding: '4px 10px',
                fontSize: '11px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Terminal size={11} /> {lang === 'zh' ? '安装命令' : 'CLI'}
            </button>
            <button
              type="button"
              onClick={onOpenQr}
              style={{
                border: '1px solid rgba(163,190,114,0.35)',
                background: '#1c2419',
                color: '#cbe39b',
                borderRadius: '999px',
                padding: '4px 10px',
                fontSize: '11px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <QrCode size={11} /> {lang === 'zh' ? '知识库' : 'IMA'}
            </button>
          </div>
        </div>

        <div className="wb-mobile-bar">
          <a
            href={`./workbench.html?lang=${lang}&theme=${theme}`}
            className="wb-mobile-cta"
          >
            {lang === 'zh' ? '打开网页版 ↗' : 'Open Web App ↗'}
          </a>
          <button type="button" className="wb-mobile-chip" onClick={onCopyCli}>
            <Terminal size={11} /> {lang === 'zh' ? '安装命令' : 'CLI'}
          </button>
          <button type="button" className="wb-mobile-chip ima" onClick={onOpenQr}>
            <QrCode size={11} /> {lang === 'zh' ? '知识库' : 'IMA'}
          </button>
        </div>

        <div className="wb-main" data-lenis-prevent>
          <aside className="wb-col wb-col-left">
            <div style={{ fontSize: '10.5px', color: '#71717a', marginBottom: '8px', fontWeight: 600 }}>
              {lang === 'zh' ? '看什么' : 'SCENES / LIVE VIEWS'}
            </div>
            {SCENES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSceneIdx(idx)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  border: 0,
                  cursor: 'pointer',
                  fontSize: '11.5px',
                  padding: '7px 8px',
                  borderRadius: '8px',
                  marginBottom: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: sceneIdx === idx ? '#24242c' : 'transparent',
                  color: sceneIdx === idx ? '#fafafa' : '#9ca3af',
                }}
              >
                {s.kind === 'sandbox' ? <Sliders size={12} color="#ff5426" /> : <Layers size={12} />}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lang === 'zh' ? s.title : s.enTitle}
                </span>
              </button>
            ))}
          </aside>

          <div className="wb-viewport">
            {scene.kind === 'image' && scene.img ? (
              <figure className="wb-img-frame">
                <img src={scene.img} alt={lang === 'zh' ? scene.title : scene.enTitle} className="wb-img-stage" />
                {(lang === 'zh' ? scene.caption : scene.enCaption) && (
                  <figcaption className="wb-img-caption">
                    {lang === 'zh' ? scene.caption : scene.enCaption}
                  </figcaption>
                )}
              </figure>
            ) : (
              <div className="wb-sandbox">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>
                      {lang === 'zh'
                        ? '收入到哪条线，钱到手多少'
                        : 'Which line you reach, what you keep'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>
                      {lang === 'zh'
                        ? '拖动滑块，看离 500 万登记线、7,500 万利润线多远，扣完费还剩多少'
                        : 'Drag the sliders to see how far you are from the ¥5M and ¥75M lines, and what is left after fees'}
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--f-mono)',
                      fontSize: '10.5px',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                      background: overCliff ? 'rgba(255,84,38,0.2)' : 'rgba(163,190,114,0.16)',
                      color: overCliff ? '#ff7a52' : '#cbe39b',
                    }}
                  >
                    {overCliff
                      ? lang === 'zh'
                        ? '超过 7,500 万，全部利润按 25% 算'
                        : 'Over ¥75M line'
                      : overVat500
                        ? lang === 'zh'
                          ? '超过 500 万登记线'
                          : 'Over ¥5M line'
                        : lang === 'zh'
                          ? '两条线都没到'
                          : 'Below both lines'}
                  </span>
                </div>

                {/* Olive-Green Braun LCD Readouts */}
                <div className="wb-lcd-strip">
                  <div className="wb-lcd-cell">
                    <small>{lang === 'zh' ? '500 万登记线' : '¥5M General VAT Ref'}</small>
                    <strong style={{ color: overVat500 ? '#ff8b66' : '#cbe39b' }}>
                      {vatPct}% ({lang === 'zh' ? `${annualWan}万` : fmtCnyEn(annualWan)})
                    </strong>
                  </div>
                  <div className="wb-lcd-cell">
                    <small>{lang === 'zh' ? '7,500 万利润线（4% 核定）' : '¥75M Profit Line (4% deemed)'}</small>
                    <strong style={{ color: overCliff ? '#ff8b66' : '#cbe39b' }}>
                      {cliffPct}% · {lang === 'zh' ? `税 ${estCitWan.toFixed(1)}万` : `Tax ${fmtCnyEn(estCitWan)}`}
                    </strong>
                  </div>
                  <div className="wb-lcd-cell">
                    <small>{lang === 'zh' ? '扣完费到手比例' : 'Net Payout'}</small>
                    <strong>
                      {Math.max(0, 100 - feePct - transitPct)}%
                    </strong>
                  </div>
                </div>

                {/* Visual 4-Layer Bridge Bar */}
                <div
                  style={{
                    background: '#141418',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: '10px',
                    padding: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--f-mono)',
                      fontSize: '11px',
                      color: '#a1a1aa',
                      marginBottom: '8px',
                    }}
                  >
                    <span>
                      {lang === 'zh'
                        ? `月均报送 ¥${monthlyReport.toFixed(1)}万`
                        : `Monthly Report ${fmtCnyEn(monthlyReport)}`}
                    </span>
                    <span>{lang === 'zh' ? `− 扣费 ¥${feeAmt.toFixed(1)}万` : `− Fees ${fmtCnyEn(feeAmt)}`}</span>
                    <span>
                      {lang === 'zh' ? `− 在途 ¥${transitAmt.toFixed(1)}万` : `− In-Transit ${fmtCnyEn(transitAmt)}`}
                    </span>
                    <span style={{ color: '#cbe39b' }}>
                      {lang === 'zh' ? `= 实收 ¥${bankNet.toFixed(1)}万` : `= Bank Net ${fmtCnyEn(bankNet)}`}
                    </span>
                  </div>
                  <div
                    style={{
                      height: '12px',
                      borderRadius: '999px',
                      overflow: 'hidden',
                      display: 'flex',
                      background: '#222228',
                    }}
                  >
                    <div style={{ width: `${Math.max(5, 100 - feePct - transitPct)}%`, background: '#a3be72' }} />
                    <div style={{ width: `${feePct}%`, background: '#ff5426' }} />
                    <div style={{ width: `${transitPct}%`, background: '#5282ff' }} />
                  </div>
                </div>

                <div style={{ fontSize: '10.5px', color: '#71717a', fontFamily: 'var(--f-mono)' }}>
                  {lang === 'zh'
                    ? '只用来演示，不能当报税依据。'
                    : 'For demonstration only. Not a basis for tax filing.'}
                </div>
              </div>
            )}
          </div>

          <aside className="wb-col wb-col-right">
            <div style={{ fontSize: '10.5px', color: '#71717a', marginBottom: '10px', fontWeight: 600 }}>
              {scene.kind === 'sandbox'
                ? lang === 'zh'
                  ? '拖动看变化'
                  : 'SANDBOX / PARAMETERS'
                : lang === 'zh'
                  ? '说明'
                  : 'VERIFIED SPECS'}
            </div>

            {scene.kind === 'sandbox' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#a1a1aa' }}>
                    <span>{lang === 'zh' ? '一年销售额' : 'Annual Revenue'}</span>
                    <strong style={{ fontFamily: 'var(--f-mono)', color: '#fafafa' }}>
                      {lang === 'zh' ? `${annualWan} 万` : fmtCnyEn(annualWan)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={100}
                    max={9000}
                    step={50}
                    value={annualWan}
                    onChange={(e) => setAnnualWan(Number(e.target.value))}
                    className="insp-slider"
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#a1a1aa' }}>
                    <span>{lang === 'zh' ? '佣金和广告费占比' : 'Platform & Ad Fees'}</span>
                    <strong style={{ fontFamily: 'var(--f-mono)', color: '#fafafa' }}>{feePct}%</strong>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={48}
                    value={feePct}
                    onChange={(e) => setFeePct(Number(e.target.value))}
                    className="insp-slider"
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#a1a1aa' }}>
                    <span>{lang === 'zh' ? '还没到账的占比' : 'Cross-Month In-Transit'}</span>
                    <strong style={{ fontFamily: 'var(--f-mono)', color: '#fafafa' }}>{transitPct}%</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    value={transitPct}
                    onChange={(e) => setTransitPct(Number(e.target.value))}
                    className="insp-slider"
                  />
                </label>

                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '2px' }}>
                  {[480, 7500, 8000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAnnualWan(preset)}
                      style={{
                        border: '1px solid rgba(255,255,255,0.14)',
                        background: annualWan === preset ? '#ff5426' : '#1e1e24',
                        color: '#fafafa',
                        borderRadius: '6px',
                        padding: '3px 7px',
                        fontFamily: 'var(--f-mono)',
                        fontSize: '10.5px',
                        cursor: 'pointer',
                      }}
                    >
                      {lang === 'zh' ? `${preset}万` : fmtCnyEn(preset)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {scene.metrics.map((m) => (
                  <div
                    key={m.k}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: '#19191e',
                      border: '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <div style={{ fontSize: '10.5px', color: '#8e8e98' }}>{lang === 'zh' ? m.k : m.enK}</div>
                    <div style={{ fontFamily: 'var(--f-mono)', fontSize: '12px', color: '#f4f4f5', marginTop: '2px' }}>
                      {lang === 'zh' ? m.v : m.enV}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>

        <div className="wb-storyboard">
          {SCENES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`sb-card ${sceneIdx === idx ? 'active' : ''}`}
              onClick={() => setSceneIdx(idx)}
            >
              <span>{lang === 'zh' ? s.title : s.enTitle}</span>
              <small>{lang === 'zh' ? s.tag : (s.enTag ?? s.tag)}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
});
