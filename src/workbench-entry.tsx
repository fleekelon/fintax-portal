import { ArrowLeft, Copy, Moon, QrCode, ShieldCheck, Sun, Terminal, WifiOff, X } from 'lucide-react';
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FintaxWorker from './browser-engine/fintaxWorker.js?worker&inline';
import { createLocalApiRouter } from './browser-engine/localApiRouter';
import { LINKS, Lang, PORTAL_METRICS, Theme, assetUrl } from './config/fintaxConfig';
import './styles/workbench-page.css';
import { FinTaxWorkbench, setLocalApiTransport } from './vendor/fintax/workbench-ui';

// Wire zero-network router backed by an inlined Blob Web Worker BEFORE React renders.
const localRouter = createLocalApiRouter({ workerFactory: () => new FintaxWorker() });
setLocalApiTransport(localRouter);

type OfflineStage = 'warming' | 'worker_ready' | 'shell_cached' | 'worker_failed';

async function registerOfflineShellSw(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.isSecureContext || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.register('./sw-workbench.js', { scope: './' });
    const readyReg = await navigator.serviceWorker.ready;
    const sw = readyReg.active || reg.active || reg.installing || reg.waiting;
    if (!sw) return false;
    if (sw.state === 'activated') return true;
    return await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(sw.state === 'activated'), 5000);
      sw.addEventListener('statechange', () => {
        if (sw.state === 'activated') {
          window.clearTimeout(timer);
          resolve(true);
        } else if (sw.state === 'redundant') {
          window.clearTimeout(timer);
          resolve(false);
        }
      });
    });
  } catch {
    return false;
  }
}

function StandaloneWorkbenchApp() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'en') return 'en';
    } catch { /* ignore */ }
    return 'zh';
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('theme');
      if (q === 'dark') return 'dark';
    } catch { /* ignore */ }
    return 'light';
  });
  const [isOffline, setIsOffline] = useState<boolean>(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [offlineStage, setOfflineStage] = useState<OfflineStage>('warming');
  const [externalResetNonce, setExternalResetNonce] = useState<number>(0);
  const [modal, setModal] = useState<'qr' | 'desktop' | null>(null);
  const [qrFailed, setQrFailed] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  }, []);

  const copyText = useCallback(async (text: string, msg: string, failMsg?: string) => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('CLIPBOARD_UNAVAILABLE');
      }
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast(
        failMsg ||
          (lang === 'zh'
            ? '当前浏览器禁止自动复制，请手动选中文本复制。'
            : 'Clipboard blocked — please select and copy the text manually.'),
      );
    }
  }, [showToast, lang]);

  useEffect(() => {
    return localRouter.onExternalReset(() => {
      setExternalResetNonce((n) => n + 1);
      showToast(
        lang === 'zh'
          ? '检测到另一标签页清空了本机数据，当前页缓存与未导出账单已同步重置。'
          : 'Local data was cleared in another tab — in-memory statements have been reset.',
      );
    });
  }, [showToast, lang]);

  useEffect(() => {
    let alive = true;
    localRouter
      .warmup()
      .then(async () => {
        if (!alive) return;
        setOfflineStage('worker_ready');
        const swOk = await registerOfflineShellSw();
        if (alive && swOk) setOfflineStage('shell_cached');
      })
      .catch(() => {
        if (alive) setOfflineStage('worker_failed');
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#141413' : '#E6E5E0');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isZh = lang === 'zh';
  const pillClass = offlineStage === 'warming' || offlineStage === 'worker_failed'
    ? 'lf-offline-pill is-pending'
    : 'lf-offline-pill';

  const pillText = (() => {
    if (offlineStage === 'warming') {
      return isZh ? '正在预热本机解析线程…' : 'Warming Local Worker…';
    }
    if (offlineStage === 'worker_failed') {
      return isZh ? '本机解析线程初始化失败 · 请刷新重试' : 'Local Worker Failed · Reload';
    }
    if (isOffline) {
      return offlineStage === 'shell_cached'
        ? isZh ? '已断网 · 离线解析与刷新均可用' : 'Offline · Parse & Reload Ready'
        : isZh ? '已断网 · 当前页可继续离线解析' : 'Offline · In-Page Parse Active';
    }
    return offlineStage === 'shell_cached'
      ? isZh ? '离线就绪 · 支持断网解析与刷新 · 0 字节上传' : 'Offline Ready · Parse & Reload · 0 Upload'
      : isZh ? '本地引擎已就绪 · 0 字节上传（不刷新可断网）' : 'Local Engine Ready · 0 Upload (No-Reload Offline)';
  })();

  const bannerText = (() => {
    if (offlineStage === 'warming') {
      return isZh
        ? '正在本机浏览器内存预热内联解析线程，请稍候 1 秒待绿灯就绪后再断网拖入账单。'
        : 'Warming the inlined browser Web Worker—wait for the green Ready badge before going offline.';
    }
    if (offlineStage === 'shell_cached') {
      return isZh
        ? '内联 Worker 与离线应用壳均已就绪：可随时断网拖入 CSV / XLSX / ZIP 与银行回单（解析与导出在 Worker，算税与年报汇总在主线程，原始账单 0 字节上传；localStorage 仅存月度 KPI、手填主体/店铺/备注与汇率）。'
        : 'Inlined Worker & offline app shell ready: unplug Wi-Fi to parse CSV/XLSX/ZIP & bank receipts (parsing/export in Worker, tax calcs/annual rollups on main thread, 0 bytes uploaded; localStorage keeps only KPIs, entered labels, and FX presets).';
    }
    return isZh
      ? '内联解析线程已就绪：保持当前页打开即可断网拖入 CSV / XLSX / ZIP 与银行回单（解析在 Worker、算税在主线程，0 字节上传；非 HTTPS 环境不支持离线刷新）。'
      : 'Inlined Worker ready: keep this tab open to parse/export offline with 0 bytes uploaded (parsing in Worker, tax calcs on main thread; offline page reload requires HTTPS/localhost Service Worker).';
  })();

  return (
    <div className="lf-shell">
      <header className="lf-topbar">
        <div className="lf-left">
          <a href="./index.html" className="lf-back">
            <ArrowLeft size={13} />
            {isZh ? '返回官网' : 'Portal'}
          </a>
          <span className="lf-brand">FINTAX LOCAL-FIRST</span>
          <span className={pillClass} data-offline-stage={offlineStage}>
            {isOffline ? <WifiOff size={12} /> : <span className="lf-dot" />}
            {pillText}
          </span>
        </div>

        <div className="lf-right">
          <button type="button" className="lf-btn" onClick={() => setModal('desktop')}>
            <Terminal size={13} />
            {isZh ? 'DSH 桌面版' : 'DSH Desktop'}
          </button>
          <button type="button" className="lf-btn accent" onClick={() => { setQrFailed(false); setModal('qr'); }}>
            <QrCode size={13} />
            {isZh ? 'IMA 知识库' : 'IMA KB'}
          </button>
          <button
            type="button"
            className="lf-btn"
            onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
            aria-label="Toggle language"
          >
            {isZh ? 'EN' : '中文'}
          </button>
          <button
            type="button"
            className="lf-btn"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
          </button>
        </div>
      </header>

      <div className="lf-banner">
        <div className="lf-banner-inner">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <ShieldCheck size={15} color={offlineStage === 'warming' ? 'var(--wb-accent)' : 'var(--wb-ok)'} style={{ flexShrink: 0 }} />
            <span>
              <strong>{isZh ? '免安装零上传核验：' : 'Zero-Upload Verification: '}</strong>
              {bannerText}
            </span>
          </span>
        </div>
      </div>

      <main className="lf-main">
        <FinTaxWorkbench lang={lang} surface="sidebar" externalResetNonce={externalResetNonce} />
      </main>

      {modal === 'qr' && (
        <div className="lf-modal-bg" onClick={() => setModal(null)}>
          <div className="lf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lf-modal-head">
              <strong>{isZh ? '腾讯 IMA 跨境财税知识库' : 'Tencent IMA Cross-Border FinTax KB'}</strong>
              <button type="button" className="lf-btn" onClick={() => setModal(null)} aria-label="Close">
                <X size={14} />
              </button>
            </div>
            {qrFailed ? (
              <div
                style={{
                  padding: '16px 14px',
                  borderRadius: 10,
                  border: '1px dashed var(--wb-line)',
                  background: 'var(--wb-bg)',
                  fontSize: 12.5,
                  lineHeight: 1.65,
                  color: 'var(--wb-ink)',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  {isZh ? '当前处于离线环境，二维码图片暂未缓存' : 'Offline mode — QR image unavailable'}
                </div>
                <div style={{ color: 'var(--wb-mut)' }}>
                  {isZh
                    ? `恢复网络后即可显示二维码；也可先添加主理人微信 ${LINKS.wechat}（备注：IMA对账）或在腾讯 IMA 客户端搜索《跨境电商财税合规｜出口退税与平台数据报送》。`
                    : `Reconnect to load the QR code, or add WeChat ${LINKS.wechat} / search Tencent IMA for "Cross-Border FinTax Compliance".`}
                </div>
              </div>
            ) : (
              <img
                src={assetUrl('/media/ima_qr.png')}
                alt="IMA QR"
                className="lf-qr"
                onError={() => setQrFailed(true)}
              />
            )}
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--wb-mut)', lineHeight: 1.6 }}>
              {isZh
                ? `微信 / 腾讯 IMA 扫码直达《跨境电商财税合规｜出口退税与平台数据报送》。免会员可先浏览 ${PORTAL_METRICS.imaFreePublicGuides} 篇免费公开问答；完整库含 ${PORTAL_METRICS.imaTotalDocs} 条内容与 ${PORTAL_METRICS.imaWorkbooks} 本联动 Excel。`
                : `Scan via WeChat or Tencent IMA to open the KB (${PORTAL_METRICS.imaFreePublicGuides} free public guides; ${PORTAL_METRICS.imaTotalDocs} total items & ${PORTAL_METRICS.imaWorkbooks} linked Excel workbooks).`}
            </p>
            <button
              type="button"
              className="lf-btn accent"
              style={{ justifyContent: 'center', height: 36 }}
              onClick={() => copyText(LINKS.wechat, isZh ? `已复制微信号 ${LINKS.wechat}` : `Copied WeChat ID: ${LINKS.wechat}`)}
            >
              <Copy size={13} />
              {isZh ? `复制主理人微信 ${LINKS.wechat}` : `Copy Curator WeChat ${LINKS.wechat}`}
            </button>
          </div>
        </div>
      )}

      {modal === 'desktop' && (
        <div className="lf-modal-bg" onClick={() => setModal(null)}>
          <div className="lf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lf-modal-head">
              <strong>{isZh ? '进阶版：DeepSeek Harness (DSH) 桌面端插件' : 'Desktop Edition: DeepSeek Harness Plugin'}</strong>
              <button type="button" className="lf-btn" onClick={() => setModal(null)} aria-label="Close">
                <X size={14} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--wb-mut)', lineHeight: 1.6 }}>
              {isZh
                ? '浏览器离线版已包含完整的 17 通道对账、Stage 3 银行回单核销、14 项算税与 Q1–Q4 年度归档；如需在工作台内直连腾讯 IMA API 检索法规原文、落盘 0o600 本机归档或结合 AI 对话派活，可在 DSH 桌面端一键安装开源插件：'
                : 'This browser edition already includes all 17 channels, Stage 3 bank receipts, 14 tax engines, and Q1–Q4 archives. For live Tencent IMA API lookup and AI chat integration, install the open-source DSH Desktop plugin:'}
            </p>
            <div className="lf-code">{LINKS.cliInstall}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="lf-btn accent"
                style={{ flex: 1, justifyContent: 'center', height: 34 }}
                onClick={() => copyText(LINKS.cliInstall, isZh ? '已复制 DSH 安装命令' : 'Copied CLI command')}
              >
                <Copy size={13} />
                {isZh ? '复制 CLI 命令' : 'Copy CLI'}
              </button>
              <a href={LINKS.github} target="_blank" rel="noreferrer" className="lf-back" style={{ flex: 1, justifyContent: 'center', height: 34 }}>
                GitHub (MIT)
              </a>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="lf-toast">{toast}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StandaloneWorkbenchApp />
  </StrictMode>,
);
