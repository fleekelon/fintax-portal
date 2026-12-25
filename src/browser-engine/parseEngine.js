// Pure Browser ESM statement parser + in-memory export/archive cache.
// Uses single-source-of-truth archive_kpis.js synced from dsh-fintax (100% Desktop parity).

import { base64ToUint8Array } from '../vendor/fintax/lib/bytes_compat.js'
import { randomUUID } from '../vendor/fintax/lib/crypto_pure.js'
import { VERSION } from '../vendor/fintax/lib/version.js'
import { DEMOS, PLATFORMS, buildArchiveKpis, getArchiveMonth } from '../vendor/fintax/lib/archive_kpis.js'
import { CENT_STEP, absBig } from '../vendor/fintax/lib/statement_shared.js'
import { StatementInputError, createStatementBudget, parseDemoStatements, parseStatementBuffer } from '../vendor/fintax/lib/statement_core.js'
import {
  buildConsolidatedReconcile,
  normalizeFxMap,
  renderAnomaliesCsv,
  renderDiagnosticReportHtml,
  renderDiagnosticReportMd,
  serializeSummary,
} from '../vendor/fintax/lib/report_core.js'

const FORMATS = new Set(['all', 'data', 'html', 'md', 'csv'])
const EXPORT_FORMATS = new Set(['html', 'md', 'csv'])
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const CACHE_TTL_MS = 15 * 60 * 1000
const ARCHIVE_TTL_MS = 30 * 60 * 1000
const MAX_CACHE_ENTRIES = 6
const MAX_ARCHIVE_TOKENS = 64

const parseCache = new Map()
const archiveEvidence = new Map()

function makeHttpError(status, code, message, extra = {}) {
  const err = new Error(message)
  err.status = status
  err.data = { ok: false, code, error: message, message, ...extra }
  return err
}

function pruneExpired() {
  const now = Date.now()
  for (const [k, v] of parseCache) {
    if (v.expiresAt <= now) parseCache.delete(k)
  }
  for (const [k, v] of archiveEvidence) {
    if (v.expiresAt <= now) archiveEvidence.delete(k)
  }
}

export function clearParseMemory() {
  parseCache.clear()
  archiveEvidence.clear()
}

export function executeParse(body = {}) {
  pruneExpired()
  const reportFormat = body.reportFormat === undefined
    ? (body.exportFormat === undefined ? 'all' : body.exportFormat)
    : body.reportFormat
  if (!FORMATS.has(reportFormat)) throw makeHttpError(400, 'INVALID_REPORT_FORMAT', '报告格式无效。')

  const platform = String(body.platform ?? 'auto').trim().toLowerCase() || 'auto'
  if (platform !== 'auto' && !PLATFORMS.has(platform)) {
    throw makeHttpError(400, 'INVALID_STATEMENT_PLATFORM', '账单通道无效。')
  }

  const demo = typeof body.demo === 'string' ? body.demo.trim().toLowerCase().replace(/^demo:/, '') : ''
  if (body.demo != null && (typeof body.demo !== 'string' || !DEMOS.has(demo) || body.files?.length)) {
    throw makeHttpError(400, 'INVALID_DEMO', '请选择有效的示例，或单独上传账单。')
  }

  if (body.fxConfirmed !== undefined && typeof body.fxConfirmed !== 'boolean') {
    throw makeHttpError(400, 'INVALID_FX_CONFIRMATION', '汇率确认须为布尔值。')
  }

  let fxRates
  try {
    fxRates = normalizeFxMap(body.fxRates)
  } catch {
    throw makeHttpError(400, 'INVALID_FX_MAP', '汇率须为有效的币种映射对象。')
  }
  const options = {
    fxRateToCny: body.fxRateToCny,
    fxRates,
    declaredVatSalesCny: body.declaredVatSalesCny,
  }

  const started = performance.now()
  const summaries = []
  const coverage = { complete: true, files: [] }

  if (demo) {
    summaries.push(...parseDemoStatements(`demo:${demo}`, platform))
  } else {
    if (!Array.isArray(body.files) || !body.files.length) {
      throw makeHttpError(400, 'FILES_REQUIRED', '请上传至少一份账单文件。')
    }
    if (body.files.length > 24) {
      throw makeHttpError(413, 'FILE_COUNT_LIMIT', '单次最多解析 24 份账单文件，请分批上传。')
    }
    const budget = createStatementBudget()
    let totalBytes = 0
    const seen = []
    for (const [index, file] of body.files.entries()) {
      const fileIndex = index + 1
      const name = typeof file?.name === 'string' ? file.name.trim() : ''
      if (name.length > 255 || !name || /[/\\:\p{Cc}\p{Cf}]/u.test(name) || !/\.(csv|tsv|txt|xlsx|xlsm|zip)$/i.test(name)) {
        throw makeHttpError(400, 'INVALID_FILE_NAME', '账单文件名或扩展名无效。')
      }
      let bytes
      if (file?.bytes instanceof Uint8Array) {
        bytes = file.bytes
      } else if (file?.dataBase64 === '') {
        bytes = new Uint8Array(0)
      } else if (typeof file?.dataBase64 === 'string' && file.dataBase64.length > 0) {
        try {
          bytes = base64ToUint8Array(file.dataBase64)
        } catch {
          throw makeHttpError(400, 'INVALID_FILE_DATA', '账单文件内容编码无效。')
        }
      } else {
        throw makeHttpError(400, 'INVALID_FILE_DATA', '账单文件内容编码无效。')
      }
      totalBytes += bytes.length
      if (totalBytes > MAX_UPLOAD_BYTES) {
        throw makeHttpError(413, 'FILE_BYTES_LIMIT', '账单文件合计最多 20 MiB，请拆分上传。')
      }
      if (!bytes.length) {
        coverage.files.push({ fileIndex, status: 'rejected', code: 'EMPTY_FILE', diagnostics: [] })
        continue
      }
      // 同一份账单选了两次会让合计翻倍，内容逐字节相同的只算一次。
      const twin = seen.find((item) => item.bytes.length === bytes.length && item.bytes.every((value, at) => value === bytes[at]))
      if (twin) {
        coverage.files.push({ fileIndex, status: 'rejected', code: 'DUPLICATE_FILE', duplicateOf: twin.fileIndex, diagnostics: [] })
        continue
      }
      seen.push({ fileIndex, bytes })
      try {
        const parsed = parseStatementBuffer(bytes, name, platform, budget)
        const diagnostics = parsed.flatMap((item) => item.parseDiagnostics ?? [])
        const status = diagnostics.length ? 'partial' : 'parsed'
        coverage.files.push({ fileIndex, status, diagnostics })
        summaries.push(...parsed)
      } catch (err) {
        if (!(err instanceof StatementInputError)) throw err
        coverage.files.push({ fileIndex, status: 'rejected', code: err.code, diagnostics: err.diagnostics })
      }
    }
    coverage.complete = coverage.files.every((item) => item.status === 'parsed')
  }

  if (!summaries.length) {
    throw makeHttpError(400, 'STATEMENT_UNRECOGNIZED', '未能解析已上传的账单，请核对格式和候选表头。', { coverage })
  }

  const consolidated = buildConsolidatedReconcile(summaries, { ...options, coverageComplete: coverage.complete })
  const includeResourceAppendix = body.includeResourceAppendix === true
  const renderOptions = { summaries, consolidated, coverage, version: VERSION, includeResourceAppendix }
  const out = { ok: true, version: VERSION, coverage, consolidated }
  if (reportFormat === 'all' || reportFormat === 'data') out.summaries = summaries.map(serializeSummary)
  if (reportFormat === 'all' || reportFormat === 'html') out.reportHtml = renderDiagnosticReportHtml(renderOptions)
  if (reportFormat === 'all' || reportFormat === 'md') out.reportMd = renderDiagnosticReportMd(renderOptions)
  if (reportFormat === 'all' || reportFormat === 'csv') out.anomaliesCsv = renderAnomaliesCsv(renderOptions)
  out.elapsedMs = Math.round((performance.now() - started) * 10) / 10

  if (parseCache.size >= MAX_CACHE_ENTRIES) parseCache.delete(parseCache.keys().next().value)
  const cacheToken = `webcache_${randomUUID()}`
  const archiveMonth = getArchiveMonth(summaries)
  parseCache.set(cacheToken, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    summaries,
    consolidated,
    coverage,
    archiveMonth,
  })

  const hasArchiveIntegrityError = summaries.some((s) =>
    (typeof s?.horizontalDiffTotal === 'bigint' && absBig(s.horizontalDiffTotal) >= CENT_STEP) ||
    (typeof s?.customerRefund === 'bigint' && s.customerRefund < 0n) ||
    (Array.isArray(s?.anomalies) && s.anomalies.some((a) => a?.severity === 'P0-阻断' && String(a?.category || '').includes('水平守恒校验失败'))),
  )
  const fxConfirmationNeeded = Boolean(summaries.some((s) => s.role !== 'bank_receipt' && s.currency !== 'CNY') && !body.fxConfirmed && !consolidated?.mixedCurrencySheets?.length)
  let archiveBlockReason
  let archiveToken
  if (demo) archiveBlockReason = '示例仅供预览。'
  else if (!coverage.complete) archiveBlockReason = '请核对未解析账单或工作表后重新导入。'
  else if (consolidated.mixedCurrencySheets?.length) archiveBlockReason = '账单混有多个币种，请按币种拆分后重新导入再归档。'
  else if (hasArchiveIntegrityError) archiveBlockReason = '账单存在行内金额守恒校验失败或异常负退款，请先核对原始账单后再归档。'
  else if (!consolidated.ready || fxConfirmationNeeded) archiveBlockReason = '请核对账单币种并确认所用汇率。'
  else if (!archiveMonth) archiveBlockReason = '请按可识别的单一账期分别导入归档。'
  else {
    if (archiveEvidence.size >= MAX_ARCHIVE_TOKENS) archiveEvidence.delete(archiveEvidence.keys().next().value)
    archiveToken = `webarch_${randomUUID()}`
    archiveEvidence.set(archiveToken, {
      expiresAt: Date.now() + ARCHIVE_TTL_MS,
      month: archiveMonth,
      kpis: buildArchiveKpis(summaries, consolidated, options),
    })
  }

  return { ...out, cacheToken, fxConfirmationNeeded, archiveToken, archiveMonth, archiveBlockReason }
}

export function executeExportFromCache(body = {}) {
  pruneExpired()
  const format = String(body?.format ?? '').trim().toLowerCase()
  if (!EXPORT_FORMATS.has(format)) {
    throw makeHttpError(400, 'INVALID_EXPORT_FORMAT', '导出格式须为 html、md 或 csv。')
  }
  const hit = typeof body?.cacheToken === 'string' ? parseCache.get(body.cacheToken) : null
  if (!hit) {
    throw makeHttpError(404, 'CACHE_EXPIRED', '解析缓存已过期或不存在，请重新解析账单后导出。')
  }
  const renderOptions = {
    summaries: hit.summaries,
    consolidated: hit.consolidated,
    coverage: hit.coverage,
    version: VERSION,
    includeResourceAppendix: body?.includeResourceAppendix === true,
  }
  const stamp = hit.archiveMonth || new Date().toISOString().slice(0, 10).replace(/-/g, '')
  if (format === 'html') {
    return { ok: true, format: 'html', filename: `dsh-fintax-audit-${stamp}.html`, content: renderDiagnosticReportHtml(renderOptions), mimeType: 'text/html; charset=utf-8', fromCache: true }
  }
  if (format === 'md') {
    return { ok: true, format: 'md', filename: `dsh-fintax-audit-${stamp}.md`, content: renderDiagnosticReportMd(renderOptions), mimeType: 'text/markdown; charset=utf-8', fromCache: true }
  }
  return { ok: true, format: 'csv', filename: `dsh-fintax-anomalies-${stamp}.csv`, content: renderAnomaliesCsv(renderOptions), mimeType: 'text/csv; charset=utf-8', fromCache: true }
}

export function peekArchiveEvidence(archiveToken) {
  pruneExpired()
  if (typeof archiveToken !== 'string' || !archiveToken) return null
  const hit = archiveEvidence.get(archiveToken)
  if (!hit) return null
  return { month: hit.month, kpis: hit.kpis }
}

export function deleteArchiveEvidence(archiveToken) {
  if (typeof archiveToken === 'string') archiveEvidence.delete(archiveToken)
}
