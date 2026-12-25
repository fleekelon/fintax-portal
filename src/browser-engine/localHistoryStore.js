// Cross-tab atomic browser storage:
// - Uses IndexedDB single readwrite transactions (Browser-Process ACID) + W3C Web Locks API
//   so concurrent same-origin tabs NEVER overwrite each other with stale renderer localStorage caches.
// - Mirrors to localStorage and preserves strict schema/corruption, quota, and deletion failure checks.

import { LocalStoreError } from '../vendor/fintax/lib/local_store_error.js';
import { HISTORY_SCHEMA } from '../vendor/fintax/lib/history_core.js';

export const HISTORY_LOCK_NAME = 'dsh-fintax-web-history-v4';
export const FX_LOCK_NAME = 'dsh-fintax-web-fx-v1';
export const RESET_STORAGE_KEY = 'dsh-fintax-web-reset-nonce';
const HISTORY_STORAGE_KEY = 'dsh-fintax-web-history-v4';
const FX_STORAGE_KEY = 'dsh-fintax-web-fx-v1';
// 工作台界面自己写的两个键（核对勾选、查出处同意），清空本机数据时要一并清掉。
const UI_STORAGE_KEYS = ['dsh_fintax_resolved_issues_v1', 'dsh_fintax_net_consent_v1'];
const PROBE_STORAGE_KEY = '__dsh_fintax_storage_probe__';
const IDB_NAME = 'dsh-fintax-web-db';
const IDB_VERSION = 1;
const IDB_STORE = 'kv';
const IDB_HISTORY_KEY = 'history';

let memoryHistory = null;
let memoryFx = {};
let dbPromise = null;
const fallbackQueues = new Map();

export async function withCrossTabLock(lockName, fn) {
  const navLocks = typeof globalThis !== 'undefined' ? globalThis.navigator?.locks : null;
  if (navLocks && typeof navLocks.request === 'function') {
    return await navLocks.request(lockName, { mode: 'exclusive' }, async () => await fn());
  }
  const prev = fallbackQueues.get(lockName) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const nextChain = prev.then(() => gate, () => gate);
  fallbackQueues.set(lockName, nextChain);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (fallbackQueues.get(lockName) === nextChain) fallbackQueues.delete(lockName);
  }
}

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch { /* sandboxed iframe / disabled storage */ }
  return null;
}

export function isStoragePersistent() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(PROBE_STORAGE_KEY, '1');
    const ok = storage.getItem(PROBE_STORAGE_KEY) === '1';
    storage.removeItem(PROBE_STORAGE_KEY);
    return ok && storage.getItem(PROBE_STORAGE_KEY) === null;
  } catch {
    return false;
  }
}

function removeKeyStrict(storage, key) {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', `无法清除本地存储键 ${key}。`);
  }
  try {
    if (storage.getItem(key) !== null) {
      throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', `本地存储键 ${key} 清除后仍残留。`);
    }
  } catch (err) {
    if (err instanceof LocalStoreError) throw err;
    throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', `无法校验本地存储键 ${key} 的清除结果。`);
  }
}

function readAndValidateLocalStorageHistory(storage) {
  if (!storage) return { present: false, entries: [] };
  let raw;
  try {
    raw = storage.getItem(HISTORY_STORAGE_KEY);
  } catch {
    throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE');
  }
  if (raw === null || raw === '') return { present: false, entries: [] };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new LocalStoreError('LOCAL_DATA_CORRUPT');
  }
  if (Array.isArray(parsed)) return { present: true, entries: parsed };
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.entries)) {
    return { present: true, entries: parsed.entries };
  }
  throw new LocalStoreError('LOCAL_DATA_CORRUPT');
}

function openHistoryDb() {
  if (!getStorage()) return Promise.resolve(null);
  const idb = typeof globalThis !== 'undefined' ? globalThis.indexedDB : null;
  if (!idb || typeof idb.open !== 'function') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = idb.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try { db.close(); } catch { /* ignore */ }
          dbPromise = null;
        };
        db.onclose = () => { dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export function createBrowserHistoryStore() {
  return {
    load() {
      const storage = getStorage();
      if (!storage) return memoryHistory ? memoryHistory.entries : [];
      return readAndValidateLocalStorageHistory(storage).entries;
    },
    save(entries) {
      const payload = { schema: HISTORY_SCHEMA, entries };
      const storage = getStorage();
      if (!storage) {
        memoryHistory = payload;
        return entries;
      }
      try {
        storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE');
      }
      return entries;
    },
    clear() {
      const storage = getStorage();
      removeKeyStrict(storage, HISTORY_STORAGE_KEY);
      memoryHistory = null;
    },
  };
}

export function makeReadOnlyHistoryStore(entries) {
  return {
    load: () => entries,
    save: () => { throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', '只读快照不允许写入。'); },
    clear: () => { throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', '只读快照不允许清空。'); },
  };
}

export async function readHistoryEntries() {
  const storage = getStorage();
  if (!storage) return memoryHistory ? memoryHistory.entries : [];
  const lsState = readAndValidateLocalStorageHistory(storage);
  const db = await openHistoryDb();
  if (!db) return lsState.entries;
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(IDB_HISTORY_KEY);
    req.onsuccess = () => {
      const rec = req.result;
      if (rec === undefined) {
        resolve(lsState.entries);
      } else if (rec && typeof rec === 'object' && Array.isArray(rec.entries)) {
        resolve(rec.entries);
      } else {
        reject(new LocalStoreError('LOCAL_DATA_CORRUPT'));
      }
    };
    req.onerror = () => reject(new LocalStoreError('LOCAL_DATA_UNAVAILABLE'));
    tx.onabort = () => reject(tx.error || new LocalStoreError('LOCAL_DATA_UNAVAILABLE'));
  });
}

/**
 * Executes a synchronous history mutation inside BOTH a cross-tab Web Lock AND
 * a single IndexedDB `readwrite` transaction so concurrent Chrome tabs always read
 * authoritative committed records from the Browser Process (zero stale IPC cache).
 */
export async function withHistoryTx(fn) {
  return await withCrossTabLock(HISTORY_LOCK_NAME, async () => {
    const storage = getStorage();
    if (!storage) {
      return fn(createBrowserHistoryStore());
    }
    const lsState = readAndValidateLocalStorageHistory(storage);
    const db = await openHistoryDb();
    if (!db) {
      return fn(createBrowserHistoryStore());
    }
    return await new Promise((resolve, reject) => {
      let result;
      let fnErr = null;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const os = tx.objectStore(IDB_STORE);
      const getReq = os.get(IDB_HISTORY_KEY);
      getReq.onerror = () => {
        fnErr = new LocalStoreError('LOCAL_DATA_UNAVAILABLE', 'IndexedDB 读取失败。');
        try { tx.abort(); } catch { /* ignore */ }
      };
      getReq.onsuccess = () => {
        const rec = getReq.result;
        let currentEntries;
        if (rec === undefined) {
          currentEntries = lsState.present ? lsState.entries : [];
        } else if (rec && typeof rec === 'object' && Array.isArray(rec.entries)) {
          currentEntries = rec.entries;
        } else {
          fnErr = new LocalStoreError('LOCAL_DATA_CORRUPT');
          try { tx.abort(); } catch { /* ignore */ }
          return;
        }
        const txStore = {
          load: () => currentEntries,
          save: (nextEntries) => {
            const payload = { schema: HISTORY_SCHEMA, entries: nextEntries };
            try {
              storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(payload));
            } catch {
              throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE');
            }
            currentEntries = nextEntries;
            os.put(payload, IDB_HISTORY_KEY);
            return nextEntries;
          },
          clear: () => {
            removeKeyStrict(storage, HISTORY_STORAGE_KEY);
            currentEntries = [];
            os.delete(IDB_HISTORY_KEY);
          },
        };
        try {
          result = fn(txStore);
        } catch (err) {
          fnErr = err;
          try { tx.abort(); } catch { /* ignore */ }
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(fnErr || tx.error || new LocalStoreError('LOCAL_DATA_UNAVAILABLE'));
      tx.onerror = () => reject(fnErr || tx.error || new LocalStoreError('LOCAL_DATA_UNAVAILABLE'));
    });
  });
}

export function loadCustomFxRates() {
  const storage = getStorage();
  if (!storage) return { ...memoryFx };
  try {
    const raw = storage.getItem(FX_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomFxRates(nextRates) {
  const clean = {};
  if (nextRates && typeof nextRates === 'object' && !Array.isArray(nextRates)) {
    for (const [k, v] of Object.entries(nextRates)) {
      const code = String(k || '').trim().toUpperCase();
      const num = Number(v);
      if (/^[A-Z]{3}$/.test(code) && Number.isFinite(num) && num > 0 && num < 100000) {
        clean[code] = String(num);
      }
    }
  }
  const storage = getStorage();
  if (!storage) {
    memoryFx = clean;
    return clean;
  }
  try {
    if (Object.keys(clean).length === 0) removeKeyStrict(storage, FX_STORAGE_KEY);
    else storage.setItem(FX_STORAGE_KEY, JSON.stringify(clean));
  } catch (err) {
    if (err instanceof LocalStoreError) throw err;
    throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', '自定义汇率写入浏览器存储失败（可能配额已满或存储受限）。');
  }
  memoryFx = clean;
  return clean;
}

export function clearCustomFxRates() {
  const storage = getStorage();
  removeKeyStrict(storage, FX_STORAGE_KEY);
  memoryFx = {};
}

export async function forceClearBrowserStorage() {
  const storage = getStorage();
  const failures = [];
  try {
    removeKeyStrict(storage, HISTORY_STORAGE_KEY);
    memoryHistory = null;
  } catch (err) {
    failures.push(`history: ${err?.message || 'failed'}`);
  }
  try {
    removeKeyStrict(storage, FX_STORAGE_KEY);
    memoryFx = {};
  } catch (err) {
    failures.push(`fx: ${err?.message || 'failed'}`);
  }
  for (const key of UI_STORAGE_KEYS) {
    try {
      removeKeyStrict(storage, key);
    } catch (err) {
      failures.push(`ui: ${err?.message || 'failed'}`);
    }
  }
  try {
    const db = await openHistoryDb();
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(IDB_HISTORY_KEY);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error || new Error('IDB_CLEAR_ABORTED'));
        tx.onerror = () => reject(tx.error || new Error('IDB_CLEAR_ERROR'));
      });
    }
  } catch (err) {
    failures.push(`idb: ${err?.message || 'failed'}`);
  }
  if (failures.length > 0) {
    throw new LocalStoreError('LOCAL_DATA_UNAVAILABLE', `浏览器本地存储清除未完成（${failures.join('；')}）。`);
  }
}
