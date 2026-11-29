// Dedicated ES Module Web Worker for zero-block offline statement parsing & report rendering.

import {
  clearParseMemory,
  deleteArchiveEvidence,
  executeExportFromCache,
  executeParse,
  peekArchiveEvidence,
} from './parseEngine.js'

self.addEventListener('message', (event) => {
  const { id, action, payload } = event.data || {}
  try {
    let result
    if (action === 'ping') {
      result = { ok: true, ready: true }
    } else if (action === 'parse') {
      result = executeParse(payload)
    } else if (action === 'export') {
      result = executeExportFromCache(payload)
    } else if (action === 'peekArchive') {
      result = peekArchiveEvidence(payload?.archiveToken)
    } else if (action === 'deleteArchive') {
      deleteArchiveEvidence(payload?.archiveToken)
      result = { ok: true }
    } else if (action === 'clear') {
      clearParseMemory()
      result = { ok: true }
    } else {
      throw new Error(`Unsupported worker action: ${action}`)
    }
    self.postMessage({ id, ok: true, result })
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: {
        message: err?.message || '账单本地解析失败',
        status: err?.status || 400,
        data: err?.data || { ok: false, error: err?.message || '账单本地解析失败' },
      },
    })
  }
})
