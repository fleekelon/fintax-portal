// Zero-network local API transport implementing all /api/fintax/* routes in-browser.
// - Inline Blob Web Worker (zero network fetch even when cutting Wi-Fi immediately on load)
// - W3C Web Locks API cross-tab exclusive locking (100% atomic across concurrent tabs)
// - Exact Desktop parity on archive KPIs, strict single-month check, query filters & field whitelists.

import portalMetrics from '../config/portalMetrics.json' with { type: 'json' }
import { VERSION } from '../vendor/fintax/lib/version.js'
import { calculate, getAllCalcSpecs } from '../vendor/fintax/lib/calc.js'
import {
  HistoryInputError,
  buildAnnualSummary,
  computeRolling12m,
  deleteSnapshot,
  exportArchiveBackup,
  importArchiveBackup,
  loadHistory,
  reassignArchiveEntity,
  registerHistoryPlatformAdapters,
  saveSnapshot,
} from '../vendor/fintax/lib/history_core.js'
import { renderAnnualSummaryHtml, renderAnnualSummaryMarkdown } from '../vendor/fintax/lib/annual_report.js'
import { renderRollingTrendReportHtml } from '../vendor/fintax/lib/report_core.js'
import {
  FX_LOCK_NAME,
  HISTORY_LOCK_NAME,
  RESET_STORAGE_KEY,
  clearCustomFxRates,
  createBrowserHistoryStore,
  forceClearBrowserStorage,
  isStoragePersistent,
  loadCustomFxRates,
  makeReadOnlyHistoryStore,
  readHistoryEntries,
  saveCustomFxRates,
  withCrossTabLock,
  withHistoryTx,
} from './localHistoryStore.js'

const SNAPSHOT_BODY_WHITELIST = [
  'month', 'period', 'entityName', 'entityKey', 'entityLabel', 'distinctNewEntity',
  'storeScope', 'shopKey', 'shopLabel', 'vatTaxpayerType', 'citAssessedMode',
  'zeroSalesConfirmed', 'conflictMode', 'targetId', 'expectedRevision', 'label',
]

const REASSIGN_PATCH_WHITELIST = [
  'entityKey', 'entityLabel', 'entityName', 'shopKey', 'shopLabel', 'storeScope',
  'vatTaxpayerType', 'citAssessedMode', 'euOrderCount', 'usTransactionCount',
  'euSalesEur', 'usSalesUsd', 'declaredVatSalesCny', 'force', 'expectedRevision', 'expectedCollisions',
]

function apiError(status, code, message, extra = {}) {
  const err = new Error(message)
  err.status = status
  err.data = { ok: false, code, error: message, message, ...extra }
  return err
}

function createWorkerClient(workerFactory) {
  let worker = null
  let reqSeq = 0
  let activeJob = null
  const queue = []
  const canUseWorker = typeof workerFactory === 'function'

  function terminateWorker() {
    if (worker) {
      try { worker.terminate() } catch { /* ignore */ }
      worker = null
    }
  }

  function cleanupJob(job) {
    if (job.timer) {
      clearTimeout(job.timer)
      job.timer = null
    }
    if (job.signal && job.onAbort) {
      job.signal.removeEventListener('abort', job.onAbort)
    }
  }

  function failAllJobs(err) {
    if (activeJob) {
      const job = activeJob
      activeJob = null
      cleanupJob(job)
      job.reject(err)
    }
    while (queue.length > 0) {
      const job = queue.shift()
      cleanupJob(job)
      job.reject(err)
    }
    terminateWorker()
  }

  function ensureWorker() {
    if (worker) return worker
    const w = workerFactory()
    w.addEventListener('message', (event) => {
      if (w !== worker) return
      const { id, ok, result, error } = event.data || {}
      if (!activeJob || activeJob.id !== id) return
      const job = activeJob
      activeJob = null
      cleanupJob(job)
      if (ok) job.resolve(result)
      else {
        const err = new Error(error?.message || '账单本地解析失败')
        err.status = error?.status || 400
        err.data = error?.data || { ok: false, error: err.message }
        job.reject(err)
      }
      pumpQueue()
    })
    w.addEventListener('error', (event) => {
      if (w !== worker) return
      failAllJobs(apiError(500, 'WORKER_ERROR', event?.message || '本地解析线程异常，请重试。'))
    })
    worker = w
    return w
  }

  function cancelJob(job, err) {
    if (job.settled) return
    cleanupJob(job)
    if (activeJob === job) {
      activeJob = null
      if (job.action === 'parse') {
        // Hard-terminate the busy parse Worker so CPU stops immediately and zero cache/result is written.
        // Queued valid jobs remain untouched and run immediately on a fresh inlined Worker.
        terminateWorker()
      }
      job.reject(err)
      pumpQueue()
      return
    }
    const idx = queue.indexOf(job)
    if (idx >= 0) queue.splice(idx, 1)
    job.reject(err)
  }

  function pumpQueue() {
    if (activeJob || queue.length === 0) return
    const next = queue.shift()
    if (!next || next.settled) {
      pumpQueue()
      return
    }
    activeJob = next
    let w
    try {
      w = ensureWorker()
    } catch (err) {
      activeJob = null
      cleanupJob(next)
      next.reject(apiError(500, 'WORKER_ERROR', err?.message || '本地解析线程初始化失败。'))
      pumpQueue()
      return
    }
    if (Number.isFinite(next.timeoutMs) && next.timeoutMs > 0) {
      next.timer = setTimeout(() => {
        cancelJob(next, apiError(408, 'PARSE_TIMEOUT', '本地解析超时已终止，请缩小单批文件体积后重试。'))
      }, next.timeoutMs)
    }
    w.postMessage({ id: next.id, action: next.action, payload: next.payload })
  }

  return {
    async call(action, payload, signal, timeoutMs = 0) {
      if (signal?.aborted) throw signal.reason || new Error('操作已取消')
      if (!canUseWorker) {
        const engine = await import('./parseEngine.js')
        // 主线程解析会占住页面，先让出一次，好让进度提示画出来。
        if (action === 'parse' || action === 'export') {
          await new Promise((resolve) => setTimeout(resolve, 40))
          if (signal?.aborted) throw signal.reason || new Error('操作已取消')
        }
        if (action === 'ping') return { ok: true, ready: true }
        if (action === 'parse') return engine.executeParse(payload)
        if (action === 'export') return engine.executeExportFromCache(payload)
        if (action === 'peekArchive') return engine.peekArchiveEvidence(payload?.archiveToken)
        if (action === 'deleteArchive') { engine.deleteArchiveEvidence(payload?.archiveToken); return { ok: true } }
        if (action === 'clear') { engine.clearParseMemory(); return { ok: true } }
        throw apiError(400, 'UNSUPPORTED_ACTION', `Unsupported action: ${action}`)
      }
      const id = ++reqSeq
      return await new Promise((resolve, reject) => {
        const job = {
          id,
          action,
          payload,
          signal,
          timeoutMs,
          timer: null,
          settled: false,
          resolve: (val) => { if (!job.settled) { job.settled = true; resolve(val) } },
          reject: (err) => { if (!job.settled) { job.settled = true; reject(err) } },
          onAbort: null,
        }
        job.onAbort = () => cancelJob(job, signal?.reason || new Error('操作已取消'))
        signal?.addEventListener('abort', job.onAbort, { once: true })
        queue.push(job)
        pumpQueue()
      })
    },
    async clearAndReset(signal) {
      if (!canUseWorker) {
        const engine = await import('./parseEngine.js')
        engine.clearParseMemory()
        return { ok: true }
      }
      failAllJobs(apiError(499, 'LOCAL_DATA_CLEARED', '本地缓存与工作区已清空。'))
      return await this.call('ping', {}, signal)
    },
    terminateForReset() {
      if (!canUseWorker) {
        import('./parseEngine.js').then((engine) => engine.clearParseMemory()).catch(() => {})
        return
      }
      failAllJobs(apiError(499, 'LOCAL_DATA_CLEARED', '另一标签页已清空本机缓存。'))
    },
  }
}

export function createLocalApiRouter({ workerFactory, onExternalReset } = {}) {
  const browserStore = createBrowserHistoryStore()
  registerHistoryPlatformAdapters({ defaultStore: () => browserStore })
  const workerClient = createWorkerClient(workerFactory)
  const resetListeners = new Set()
  if (typeof onExternalReset === 'function') resetListeners.add(onExternalReset)

  const tabOriginId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  let resetChannel = null
  const notifyExternalReset = () => {
    workerClient.terminateForReset()
    for (const fn of resetListeners) {
      try { fn() } catch { /* ignore */ }
    }
  }

  if (typeof globalThis !== 'undefined' && typeof globalThis.BroadcastChannel === 'function') {
    try {
      resetChannel = new globalThis.BroadcastChannel('dsh-fintax-web-reset')
      if (typeof resetChannel.unref === 'function') resetChannel.unref()
      resetChannel.addEventListener('message', (event) => {
        if (event?.data?.type === 'CLEAR_LOCAL' && event?.data?.originId !== tabOriginId) {
          notifyExternalReset()
        }
      })
    } catch { /* ignore */ }
  }

  const onStorageReset = (event) => {
    if (event?.key === RESET_STORAGE_KEY && event?.newValue) {
      notifyExternalReset()
    }
  }
  if (typeof globalThis !== 'undefined' && typeof globalThis.addEventListener === 'function') {
    try { globalThis.addEventListener('storage', onStorageReset) } catch { /* ignore */ }
  }

  function broadcastResetToOtherTabs() {
    const marker = `${tabOriginId}:${Date.now()}`
    try { resetChannel?.postMessage({ type: 'CLEAR_LOCAL', originId: tabOriginId, ts: Date.now() }) } catch { /* ignore */ }
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        globalThis.localStorage.setItem(RESET_STORAGE_KEY, marker)
        globalThis.localStorage.removeItem(RESET_STORAGE_KEY)
      }
    } catch { /* best-effort cross-tab fallback */ }
  }

  function getPublicStatus() {
    return {
      ok: true,
      browserStandalone: true,
      storagePersistent: isStoragePersistent(),
      version: VERSION,
      supportedChannels: 17,
      calcEngineCount: 14,
      capabilities: {
        stage3BankReceipt: true,
        annualSummary: true,
        localFirstBrowser: true,
        dshMarketUpdateV1: false,
      },
      configured: false,
      source: 'browser_local',
      clientIdSet: false,
      apiKeySet: false,
      envOverride: false,
      defaultKbId: '',
      defaultKbName: '',
      defaultKbSource: 'none',
      customFxRates: loadCustomFxRates(),
    }
  }

  async function localApiTransport(rawPath, options = {}) {
    const method = String(options.method || 'GET').toUpperCase()
    const url = new URL(rawPath, 'https://fintax.local')
    const subPath = url.pathname
    const signal = options.signal
    let body = {}
    if (typeof options.body === 'string' && options.body.trim()) {
      try { body = JSON.parse(options.body) } catch { throw apiError(400, 'INVALID_JSON', '请求 JSON 格式无效。') }
    } else if (options.body && typeof options.body === 'object') {
      body = options.body
    }

    try {
      if (subPath === '/status' && method === 'GET') {
        return getPublicStatus()
      }

      if (subPath === '/settings' && method === 'POST') {
        return await withCrossTabLock(FX_LOCK_NAME, () => {
          if (Object.hasOwn(body, 'customFxRates')) {
            if (body.customFxRates === null) clearCustomFxRates()
            else saveCustomFxRates(body.customFxRates)
          }
          return getPublicStatus()
        })
      }

      if (subPath === '/browser/clear-local' && method === 'POST') {
        await withCrossTabLock(HISTORY_LOCK_NAME, async () => {
          await forceClearBrowserStorage()
          await workerClient.clearAndReset(signal)
        })
        broadcastResetToOtherTabs()
        return { ok: true, status: getPublicStatus() }
      }

      if (subPath === '/ima-quick' && method === 'POST') {
        const isEn = body?.lang === 'en'
        return {
          ok: true,
          configured: false,
          browserStandalone: true,
          hits: [],
          message: isEn
            ? `Browser Local-First mode (0 bytes uploaded, no API key stored). To browse the ${portalMetrics.imaTotalDocs}-item Tencent IMA FinTax KB and ${portalMetrics.imaWorkbooks} linked workbooks, click "IMA KB" in the top bar or install the DSH Desktop plugin.`
            : `当前为纯浏览器本地离线版（0 字节上传、不保存 API Key）。如需直接检索 ${portalMetrics.imaTotalDocs} 条腾讯 IMA 法规原文与 ${portalMetrics.imaWorkbooks} 本联动底稿，请点击顶部「IMA 知识库」扫码查阅，或安装 DSH 桌面端插件直连。`,
        }
      }

      if ((subPath === '/credentials' || subPath === '/kbs') && ['GET', 'POST', 'DELETE'].includes(method)) {
        throw apiError(400, 'BROWSER_STANDALONE_NO_IMA', '纯浏览器离线版不保存腾讯 IMA API 密钥，请使用 DSH 桌面端配置。')
      }

      if (subPath === '/calc/specs' && method === 'GET') {
        const specs = getAllCalcSpecs()
        return { ok: true, version: VERSION, calcEngineCount: specs.length, scenarios: specs.map((s) => s.scenario), specs }
      }

      if (subPath === '/calc' && method === 'POST') {
        const result = calculate(body?.scenario, body?.params || {})
        return { ok: true, result }
      }

      if (subPath === '/parse' && method === 'POST') {
        const parseTimeout = Number.isFinite(Number(options.timeout)) && Number(options.timeout) > 0
          ? Number(options.timeout)
          : 45000
        return await workerClient.call('parse', body, signal, parseTimeout)
      }

      if (subPath === '/parse/export' && method === 'POST') {
        return await workerClient.call('export', body, signal)
      }

      if (subPath === '/history' && method === 'GET') {
        const entityKey = (url.searchParams.get('entityKey') ?? '').trim()
        const entityName = (url.searchParams.get('entity') ?? url.searchParams.get('entityName') ?? '').trim()
        const history = loadHistory(makeReadOnlyHistoryStore(await readHistoryEntries()))
        const rolling12m = computeRolling12m(history, entityKey ? { entityKey } : { entityName })
        return { ok: true, history, rolling12m }
      }

      if (subPath === '/history/report' && method === 'GET') {
        const entityKey = (url.searchParams.get('entityKey') ?? '').trim()
        const entityName = (url.searchParams.get('entity') ?? url.searchParams.get('entityName') ?? '').trim()
        const history = loadHistory(makeReadOnlyHistoryStore(await readHistoryEntries()))
        const rolling12m = computeRolling12m(history, entityKey ? { entityKey } : { entityName })
        return { ok: true, version: VERSION, reportHtml: renderRollingTrendReportHtml({ history, rolling12m, version: VERSION }) }
      }

      if (subPath === '/history' && method === 'POST') {
        const archiveToken = typeof body.archiveToken === 'string' ? body.archiveToken.trim() : ''
        if (!archiveToken) {
          throw apiError(400, 'ARCHIVE_EVIDENCE_REQUIRED', '请重新核对完整账单并确认所用汇率，再提交归档。')
        }
        const ev = await workerClient.call('peekArchive', { archiveToken }, signal)
        if (!ev) throw apiError(400, 'ARCHIVE_EVIDENCE_REQUIRED', '请重新核对完整账单并确认所用汇率，再提交归档。')
        if (body.month !== ev.month) {
          throw apiError(400, 'ARCHIVE_PERIOD_MISMATCH', '归档账期须与已核对账单账期一致。')
        }
        const safeInput = {}
        for (const key of SNAPSHOT_BODY_WHITELIST) {
          if (Object.hasOwn(body, key) && body[key] !== undefined) safeInput[key] = body[key]
        }
        const saved = await withHistoryTx((txStore) => saveSnapshot({ ...safeInput, ...ev.kpis }, txStore))
        if (saved.conflict) {
          const isRev = saved.conflictType === 'revision_conflict' || saved.reason === 'revision_mismatch'
          throw apiError(
            409,
            isRev ? 'REVISION_CONFLICT' : 'ARCHIVE_CONFLICT',
            isRev ? '目标归档快照版本已过期，请刷新后重试。' : '同主体同店铺同账期的归档已存在，请确认覆盖或作为补充另存。',
            saved,
          )
        }
        await workerClient.call('deleteArchive', { archiveToken }, signal)
        const filterEntityKey = typeof body.filterEntityKey === 'string' ? body.filterEntityKey.trim() : ''
        const filterEntity = typeof body.filterEntity === 'string' ? body.filterEntity.trim() : ''
        const rolling12m = filterEntityKey
          ? computeRolling12m(saved.history, { entityKey: filterEntityKey })
          : filterEntity
            ? computeRolling12m(saved.history, { entityName: filterEntity })
            : saved.rolling12m
        return { ok: true, ...saved, rolling12m }
      }

      if ((subPath === '/history' || subPath.startsWith('/history/')) && method === 'DELETE') {
        const rawId = subPath.startsWith('/history/') ? decodeURIComponent(subPath.slice('/history/'.length)) : (url.searchParams.get('id') ?? '')
        const res = await withHistoryTx((txStore) => deleteSnapshot(rawId, txStore))
        const entityKey = (url.searchParams.get('entityKey') ?? '').trim()
        const entityName = (url.searchParams.get('entity') ?? url.searchParams.get('entityName') ?? '').trim()
        const rolling12m = entityKey
          ? computeRolling12m(res.history, { entityKey })
          : entityName
            ? computeRolling12m(res.history, { entityName })
            : res.rolling12m
        return { ok: true, ...res, rolling12m }
      }

      if (subPath === '/history/annual' && method === 'GET') {
        const yearRaw = (url.searchParams.get('year') ?? '').trim()
        const entityKeyParam = (url.searchParams.get('entityKey') ?? '').trim()
        const entityNameParam = (url.searchParams.get('entity') ?? url.searchParams.get('entityName') ?? '').trim()
        const shopKey = (url.searchParams.get('shopKey') ?? url.searchParams.get('shop') ?? url.searchParams.get('storeScope') ?? '').trim()
        const format = (url.searchParams.get('format') ?? 'json').trim().toLowerCase() || 'json'
        if (!['json', 'html', 'md'].includes(format)) {
          throw apiError(400, 'INVALID_REPORT_FORMAT', '年度导出格式须为 json、html 或 md。')
        }
        const includeResourceAppendix = ['1', 'true', 'yes'].includes((url.searchParams.get('includeResourceAppendix') ?? '').trim().toLowerCase())
        const roStore = makeReadOnlyHistoryStore(await readHistoryEntries())
        const summary = buildAnnualSummary(roStore, {
          ...(yearRaw ? { year: Number(yearRaw) } : {}),
          ...(entityKeyParam ? { entityKey: entityKeyParam } : {}),
          ...(!entityKeyParam && entityNameParam ? { entityName: entityNameParam } : {}),
          ...(shopKey ? { shopKey } : {}),
        })
        if (format === 'html') {
          return { ok: true, format: 'html', filename: `dsh-fintax-annual-${summary.year}.html`, content: renderAnnualSummaryHtml(summary, { version: VERSION, includeResourceAppendix }), mimeType: 'text/html; charset=utf-8', summary }
        }
        if (format === 'md') {
          return { ok: true, format: 'md', filename: `dsh-fintax-annual-${summary.year}.md`, content: renderAnnualSummaryMarkdown(summary, { version: VERSION, includeResourceAppendix }), mimeType: 'text/markdown; charset=utf-8', summary }
        }
        return { ok: true, summary }
      }

      if (subPath === '/history/reassign' && method === 'POST') {
        const patch = {}
        for (const key of REASSIGN_PATCH_WHITELIST) {
          if (Object.hasOwn(body, key) && body[key] !== undefined) patch[key] = body[key]
        }
        const { res, history } = await withHistoryTx((txStore) => {
          const out = reassignArchiveEntity(txStore, body?.archiveId, patch)
          return { res: out, history: loadHistory(txStore) }
        })
        if (res?.conflict) {
          const isRev = res.reason === 'revision_mismatch' || res.conflictType === 'revision_conflict'
          throw apiError(
            409,
            isRev ? 'REVISION_CONFLICT' : 'ARCHIVE_CONFLICT',
            isRev
              ? '该归档快照版本已过期（可能已在别处更新），请刷新最新数据后重试。'
              : '重分配后的主体/店铺/账期与已有归档冲突，请确认后显式传 force: true 覆盖。',
            res,
          )
        }
        return { ok: true, ...res, history, rolling12m: computeRolling12m(history) }
      }

      if (subPath === '/history/backup' && method === 'GET') {
        const backup = exportArchiveBackup(makeReadOnlyHistoryStore(await readHistoryEntries()))
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
        return { ok: true, filename: `dsh-fintax-history-backup-${stamp}.json`, backup }
      }

      if (subPath === '/history/backup' && method === 'POST') {
        if (!Object.hasOwn(body, 'backup') || body.backup === undefined || body.backup === null) {
          throw apiError(400, 'INVALID_BACKUP_PAYLOAD', '请提供有效的 backup 备份数据对象。')
        }
        const result = await withHistoryTx((txStore) => importArchiveBackup(txStore, body.backup, {
          ...(body.mode !== undefined ? { mode: body.mode } : {}),
          verifyChecksum: true,
        }))
        return { ok: true, ...result }
      }

      throw apiError(404, 'NOT_FOUND', `未知本地接口：${method} ${subPath}`)
    } catch (err) {
      if (err?.status) throw err
      if (err instanceof HistoryInputError) throw apiError(400, err.code, err.message)
      if (err?.code === 'INVALID_CALC_INPUT') throw apiError(400, err.code, err.message)
      throw apiError(400, err?.code || 'LOCAL_API_ERROR', err?.message || '本地执行失败')
    }
  }

  localApiTransport.warmup = async () => await workerClient.call('ping', {})
  localApiTransport.onExternalReset = (fn) => {
    if (typeof fn !== 'function') return () => {}
    resetListeners.add(fn)
    return () => { resetListeners.delete(fn) }
  }
  localApiTransport.dispose = () => {
    resetListeners.clear()
    try { resetChannel?.close() } catch { /* ignore */ }
    if (typeof globalThis !== 'undefined' && typeof globalThis.removeEventListener === 'function') {
      try { globalThis.removeEventListener('storage', onStorageReset) } catch { /* ignore */ }
    }
  }
  return localApiTransport
}
