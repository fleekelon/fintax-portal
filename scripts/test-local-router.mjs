import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildV9DemoFiles } from '../src/vendor/fintax/lib/bank_receipt.js';
import { createLocalApiRouter } from '../src/browser-engine/localApiRouter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const portalRoot = path.resolve(__dirname, '..');
// 可选的本地账单样本：默认找与本仓同级的“测试账单样本”，也可用 FINTAX_SAMPLES_DIR 指定。
const samplesDir = process.env.FINTAX_SAMPLES_DIR
  ? path.resolve(process.env.FINTAX_SAMPLES_DIR)
  : path.resolve(portalRoot, '..', '测试账单样本');

function buildRealZip(entries) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nb = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const comp = zlib.deflateRawSync(raw);
    const crc = zlib.crc32(raw) >>> 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nb.length, 26);
    localParts.push(lh, nb, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nb.length, 28);
    cd.writeUInt32LE(offset, 42);
    cdParts.push(cd, nb);
    offset += lh.length + nb.length + comp.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

function buildMinimalXlsx(rows) {
  const escXml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const colRef = (c) => String.fromCharCode(65 + c);
  const sheetRows = rows
    .map((r, ri) => `<row r="${ri + 1}">${r.map((val, ci) => `<c r="${colRef(ci)}${ri + 1}" t="inlineStr"><is><t>${escXml(val)}</t></is></c>`).join('')}</row>`)
    .join('');
  return buildRealZip([
    {
      name: 'xl/workbook.xml',
      data: '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
    },
  ]);
}

const call = createLocalApiRouter();
const warm = await call.warmup();
assert.equal(warm.ok, true);
assert.equal(warm.ready, true);

// 1. Status & Settings
const status = await call('/status');
assert.equal(status.ok, true);
assert.equal(status.browserStandalone, true);
assert.equal(status.supportedChannels, 17);
assert.equal(status.calcEngineCount, 14);
const fxSaved = await call('/settings', { method: 'POST', body: JSON.stringify({ customFxRates: { USD: '7.25', EUR: '7.85' } }) });
assert.equal(fxSaved.customFxRates.USD, '7.25');

// 2. Demo v9 parse + cached export
const parsedDemo = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({ demo: 'v9', platform: 'auto', fxRates: { USD: '7.25' }, reportFormat: 'data' }),
});
assert.equal(parsedDemo.ok, true);
assert.equal(parsedDemo.summaries.length, 7);
assert.ok(parsedDemo.consolidated.fundChain.stage3.stats.matchedCount >= 1);
for (const fmt of ['html', 'md', 'csv']) {
  const exp = await call('/parse/export', {
    method: 'POST',
    body: JSON.stringify({ cacheToken: parsedDemo.cacheToken, format: fmt, includeResourceAppendix: false }),
  });
  assert.equal(exp.ok, true);
  assert.equal(exp.fromCache, true);
  assert.ok(exp.content.length > 100);
}

// 3. P0-4 regression: mixed single-month + cross-month batch MUST refuse archiveToken
const octShopify = [
  'Transaction Date,Type,Order,Financial Status,Currency,Amount,Discount Amount,Tax,Fee,Net,Payout ID',
  '2026-10-06,charge,#1081,paid,EUR,12000.00,0.00,0.00,360.00,11640.00,PO-1',
].join('\n');
const crossMonthShopify = [
  'Transaction Date,Type,Order,Financial Status,Currency,Amount,Discount Amount,Tax,Fee,Net,Payout ID',
  '2026-10-28,charge,#2001,paid,EUR,1000.00,0.00,0.00,30.00,970.00,PO-2',
  '2026-11-02,charge,#2002,paid,EUR,2000.00,0.00,0.00,60.00,1940.00,PO-3',
].join('\n');
const mixedBatch = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({
    platform: 'auto',
    fxRates: { EUR: '7.85' },
    fxConfirmed: true,
    files: [
      { name: 'oct.csv', dataBase64: Buffer.from(octShopify, 'utf8').toString('base64') },
      { name: 'cross.csv', dataBase64: Buffer.from(crossMonthShopify, 'utf8').toString('base64') },
    ],
    reportFormat: 'data',
  }),
});
assert.equal(mixedBatch.archiveMonth, undefined, 'Mixed single-month + cross-month MUST NOT produce archiveMonth');
assert.equal(mixedBatch.archiveToken, undefined, 'Mixed single-month + cross-month MUST NOT mint archiveToken');

// 4. P1-B regression: explicit platform='bank_receipt' on CMB CSV MUST return 200
const cmbCsv = [
  '交易日期,记账日期,贷方发生额,借方发生额,币种,手续费,对方户名,本方户名,本方账号,主体编号,摘要,银行回单号,关联流水号',
  '2026-11-21,2026-11-21,108600.00,0.00,CNY,0.00,连连银通电子支付有限公司,深圳星海跨境科技有限公司,7559012345108821,ENT-XH-2026,连连国际结汇入账 LL-01,CMB-001,LL-01',
].join('\n');
const bankRes = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({
    platform: 'bank_receipt',
    files: [{ name: 'cmb_receipt.csv', dataBase64: Buffer.from(cmbCsv, 'utf8').toString('base64') }],
    reportFormat: 'data',
  }),
});
assert.equal(bankRes.ok, true);
assert.equal(bankRes.summaries[0].role, 'bank_receipt');

// 5. P0-3 regression: Amazon US + SHEIN NA MUST count BOTH into usSalesUsd ($59,500) & usTransactionCount (2)
const v9Sales = buildV9DemoFiles().filter((f) => f.role === 'sales_platform');
assert.equal(v9Sales.length, 2);
// Mixed currencies inside one statement: no cross-currency totals in data, export or archive, and never "0" as a stand-in.
const mixedCcyCsv = ['订单号,结算时间,站点,币种,经营模式,商品零售价,商家优惠券,退款金额,平台佣金,尾程物流费,应结金额', 'T1,2026-11-03,US,USD,半托管,100.11,0,0,10.03,5.04,85.04', 'T2,2026-11-04,DE,EUR,半托管,200.22,0,0,20.07,10.08,170.07'].join('\n');
const mixedCcy = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({ files: [{ name: 'temu_settlement.csv', dataBase64: Buffer.from(mixedCcyCsv).toString('base64') }], fxRates: { USD: 7, EUR: 8 }, fxConfirmed: true }),
});
assert.equal(mixedCcy.consolidated.ready, false);
assert.deepEqual(mixedCcy.consolidated.mixedCurrencySheets[0].currencies, ['USD', 'EUR']);
assert.equal(mixedCcy.summaries[0].grossSales, null);
assert.equal(mixedCcy.summaries[0].horizontalBalanced, null);
assert.equal(mixedCcy.archiveToken, undefined);
assert.match(mixedCcy.archiveBlockReason, /混有多个币种/);
for (const format of ['html', 'md', 'csv']) {
  const exp = await call('/parse/export', { method: 'POST', body: JSON.stringify({ cacheToken: mixedCcy.cacheToken, format }) });
  assert.doesNotMatch(exp.content, /300\.33|✔ 通过/, `mixed-currency ${format} export must not add currencies together`);
}

// Rebate calculator: no export date means pending; simulation is opt-in and labelled.
const rebateParams = { purchaseGrossCny: 113000, exportFobCny: 135600, productCategory: 'battery_22' };
const calcRebate = async (extra) => (await call('/calc', { method: 'POST', body: JSON.stringify({ scenario: 'export_rebate_cancel_impact', params: { ...rebateParams, ...extra } }) })).result;
const rebatePending = await calcRebate({});
assert.equal(rebatePending.status, 'pending_confirmation');
assert.equal(rebatePending.newGrossProfit, null);
assert.equal((await calcRebate({ policySimulation: true })).resultType, 'policy_simulation');
const rebateDated = await calcRebate({ exportDate: '2027-01-05' });
assert.deepEqual([rebateDated.resultType, rebateDated.oldGrossProfit, rebateDated.newGrossProfit], ['actual_business', 28600, 20000]);

const usPair = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({
    platform: 'auto',
    fxRates: { USD: '7.25' },
    fxConfirmed: true,
    files: v9Sales.map((f) => ({ name: f.name, dataBase64: Buffer.from(f.buffer).toString('base64') })),
    reportFormat: 'data',
  }),
});
assert.ok(usPair.archiveToken, `Expected archiveToken, got blockReason=${usPair.archiveBlockReason}`);
const usArchived = await call('/history', {
  method: 'POST',
  body: JSON.stringify({
    archiveToken: usPair.archiveToken,
    month: '2026-11',
    entityName: '主体Alpha科技',
    storeScope: '北美双平台',
    conflictMode: 'check',
  }),
});
assert.equal(usArchived.entry.usSalesUsd, 59500);
assert.equal(usArchived.entry.usTransactionCount, 2);
const usAnnual = await call(`/history/annual?year=2026&entityName=${encodeURIComponent('主体Alpha科技')}`);
assert.equal(usAnnual.summary.threeJurisdictions.us1099k.metrics.usSalesUsd, 59500);
assert.equal(usAnnual.summary.threeJurisdictions.us1099k.metrics.usTransactionCount, 2);

// 6. CI-independent synthetic real ZIP & XLSX decompression + P0-5 16-store concurrent save + P1-C entityName filter
const synthZip = buildRealZip([{ name: 'shopify_oct.csv', data: octShopify }]);
const zipRes = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({
    platform: 'auto',
    fxRates: { EUR: '7.85' },
    fxConfirmed: true,
    files: [{ name: 'synth_batch.zip', dataBase64: synthZip.toString('base64') }],
    reportFormat: 'data',
  }),
});
assert.equal(zipRes.ok, true);
assert.equal(zipRes.summaries[0].platform, 'Shopify');

const synthXlsx = buildMinimalXlsx([
  ['Transaction Date', 'Type', 'Order', 'Financial Status', 'Currency', 'Amount', 'Discount Amount', 'Tax', 'Fee', 'Net', 'Payout ID'],
  ['2026-10-12', 'charge', '#9001', 'paid', 'EUR', '5000.00', '0.00', '0.00', '150.00', '4850.00', 'PO-X'],
]);
const xlsxRes = await call('/parse', {
  method: 'POST',
  body: JSON.stringify({
    platform: 'auto',
    fxRates: { EUR: '7.85' },
    fxConfirmed: true,
    files: [{ name: 'synth_book.xlsx', dataBase64: synthXlsx.toString('base64') }],
    reportFormat: 'data',
  }),
});
assert.equal(xlsxRes.ok, true);
assert.equal(xlsxRes.summaries[0].platform, 'Shopify');

// 同一份账单选两次只计一次；空文件不拖垮整批。两种情况都不能归档。
const octFile = (name) => ({ name, dataBase64: Buffer.from(octShopify, 'utf8').toString('base64') });
const batchBody = (files) => ({ method: 'POST', body: JSON.stringify({ platform: 'auto', fxRates: { EUR: '7.85' }, fxConfirmed: true, files, reportFormat: 'data' }) });
const single = await call('/parse', batchBody([octFile('a.csv')]));
const repeated = await call('/parse', batchBody([octFile('a.csv'), octFile('b.csv'), { name: 'c.csv', dataBase64: '' }]));
assert.equal(repeated.summaries.length, single.summaries.length);
assert.equal(repeated.consolidated.totals.grossCny, single.consolidated.totals.grossCny);
assert.deepEqual(repeated.coverage.files.map((f) => f.code), [undefined, 'DUPLICATE_FILE', 'EMPTY_FILE']);
assert.equal(repeated.coverage.files[1].duplicateOf, 1);
assert.equal(repeated.archiveToken, undefined);
await assert.rejects(() => call('/parse', batchBody([{ name: 'c.csv', dataBase64: '' }])), (err) => err.data?.coverage?.files?.[0]?.code === 'EMPTY_FILE');

// 16 concurrent archive saves across distinct stores (P0-5 atomicity regression)
await call('/browser/clear-local', { method: 'POST', body: '{}' });
const tokens16 = [];
for (let i = 1; i <= 16; i++) {
  const p = await call('/parse', {
    method: 'POST',
    body: JSON.stringify({
      platform: 'auto',
      fxRates: { EUR: '7.85' },
      fxConfirmed: true,
      files: [{ name: `s${i}.csv`, dataBase64: Buffer.from(octShopify, 'utf8').toString('base64') }],
      reportFormat: 'data',
    }),
  });
  tokens16.push({ i, token: p.archiveToken });
}
await Promise.all(
  tokens16.map(({ i, token }) =>
    call('/history', {
      method: 'POST',
      body: JSON.stringify({
        archiveToken: token,
        month: '2026-10',
        entityName: i <= 4 ? `独立主体-${i}` : '并发主体A',
        storeScope: `店铺-${i}`,
        conflictMode: 'check',
      }),
    }),
  ),
);
const allAfter16 = await call('/history');
assert.equal(allAfter16.history.length, 16, '16 concurrent saves MUST retain all 16 entries');

// P1-C regression: desktop-compatible ?entityName=... filter MUST narrow to strictly 1 entity
const filteredAnnual = await call(`/history/annual?year=2026&entityName=${encodeURIComponent('独立主体-2')}`);
assert.equal(filteredAnnual.ok, true);
assert.equal(filteredAnnual.summary.snapshotCount, 1);

// Backup -> Clear -> Restore -> Delete
const backup = await call('/history/backup');
assert.equal(backup.backup.recordCount, 16);
await call('/browser/clear-local', { method: 'POST', body: '{}' });
assert.equal((await call('/history')).history.length, 0);
const restored = await call('/history/backup', { method: 'POST', body: JSON.stringify({ backup: backup.backup, mode: 'merge_skip' }) });
assert.equal(restored.imported, 16);
await call('/browser/clear-local', { method: 'POST', body: '{}' });

// 7. Optional desktop local samples (explicitly reported, never silently faked)
let externalSamplesChecked = 0;
if (fs.existsSync(samplesDir)) {
  for (const fn of ['Amazon_US_DateRange_202610.csv', 'TikTok_Shop_US_202610.xlsx', 'CrossBorder_5Platforms_202610.zip']) {
    const fp = path.join(samplesDir, fn);
    if (!fs.existsSync(fp)) continue;
    const res = await call('/parse', {
      method: 'POST',
      body: JSON.stringify({
        platform: 'auto',
        fxRates: { USD: '7.25', EUR: '7.85', GBP: '9.15' },
        fxConfirmed: true,
        files: [{ name: fn, dataBase64: fs.readFileSync(fp).toString('base64') }],
        reportFormat: 'data',
      }),
    });
    assert.equal(res.ok, true);
    externalSamplesChecked++;
  }
}

// 8. P1-1 / P1-3 storage corruption, recovery, quota & delete failure tests (isolated mock localStorage)
{
  const prevStorage = globalThis.localStorage;
  const storeMap = new Map();
  let failSet = false;
  let failRemove = false;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => {
        if (failSet) throw new Error('QuotaExceededError');
        storeMap.set(k, String(v));
      },
      removeItem: (k) => {
        if (failRemove) throw new Error('DeleteBlocked');
        storeMap.delete(k);
      },
    },
  });
  try {
    const sRouter = createLocalApiRouter();
    assert.equal((await sRouter('/status')).storagePersistent, true);

    // Invalid JSON and structurally malformed objects MUST fail with LOCAL_DATA_CORRUPT
    for (const bad of ['{broken', '{}', '{"schema":"v4"}', '{"entries":{}}']) {
      storeMap.set('dsh-fintax-web-history-v4', bad);
      await assert.rejects(() => sRouter('/history'), (e) => e?.data?.code === 'LOCAL_DATA_CORRUPT');
    }
    // POST /browser/clear-local MUST recover cleanly from corrupt JSON
    storeMap.set('dsh-fintax-web-history-v4', '{broken');
    const rec = await sRouter('/browser/clear-local', { method: 'POST', body: '{}' });
    assert.equal(rec.ok, true);
    assert.equal(storeMap.has('dsh-fintax-web-history-v4'), false);

    // Quota failure on FX save MUST reject (never fake ok: true)
    failSet = true;
    await assert.rejects(
      () => sRouter('/settings', { method: 'POST', body: JSON.stringify({ customFxRates: { USD: '7.25' } }) }),
      (e) => e?.data?.code === 'LOCAL_DATA_UNAVAILABLE',
    );
    failSet = false;

    // Delete failure MUST reject (never fake ok: true)
    storeMap.set('dsh-fintax-web-history-v4', JSON.stringify({ schema: 'v4', entries: [] }));
    failRemove = true;
    await assert.rejects(
      () => sRouter('/browser/clear-local', { method: 'POST', body: '{}' }),
      (e) => e?.data?.code === 'LOCAL_DATA_UNAVAILABLE',
    );
    failRemove = false;
    sRouter.dispose();
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevStorage });
  }
}

// 9. P1-8 Worker Abort + Timeout hard-termination without breaking queued valid jobs
{
  let spawned = 0;
  let terminated = 0;
  const mockWorkerFactory = () => {
    spawned++;
    const listeners = { message: [], error: [] };
    let dead = false;
    return {
      addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
      terminate() { dead = true; terminated++; },
      postMessage(msg) {
        if (msg.payload?.hang) return; // simulates long/hung parse
        setTimeout(() => {
          if (dead) return;
          for (const fn of listeners.message) {
            fn({ data: { id: msg.id, ok: true, result: { ok: true, tag: msg.payload?.tag || msg.action } } });
          }
        }, 15);
      },
    };
  };
  const wRouter = createLocalApiRouter({ workerFactory: mockWorkerFactory });
  // 9a: Abort active parse -> terminates hung Worker, queued valid parse completes on fresh Worker
  const ac = new AbortController();
  const pHang = wRouter('/parse', { method: 'POST', body: JSON.stringify({ hang: true }), signal: ac.signal });
  const pNext = wRouter('/parse', { method: 'POST', body: JSON.stringify({ tag: 'survived-abort' }) });
  setTimeout(() => ac.abort(new Error('USER_ABORT')), 20);
  await assert.rejects(() => pHang, /USER_ABORT/);
  const nextRes = await pNext;
  assert.equal(nextRes.tag, 'survived-abort');
  assert.ok(terminated >= 1 && spawned >= 2, 'Aborted parse MUST terminate hung worker and respawn cleanly');

  // 9b: Timeout active parse -> terminates hung Worker with 408 PARSE_TIMEOUT, subsequent call succeeds
  const prevTerm = terminated;
  await assert.rejects(
    () => wRouter('/parse', { method: 'POST', body: JSON.stringify({ hang: true }), timeout: 35 }),
    (e) => e?.status === 408 && e?.data?.code === 'PARSE_TIMEOUT',
  );
  assert.equal(terminated, prevTerm + 1, 'Timed-out parse MUST terminate hung worker');
  const afterTo = await wRouter('/parse', { method: 'POST', body: JSON.stringify({ tag: 'after-timeout' }) });
  assert.equal(afterTo.tag, 'after-timeout');
  wRouter.dispose();
}

// 10. All 3 flagship calculators + format whitelist + IMA metrics consistency + Dist & SW hygiene check
const calcSpecsRes = await call('/calc/specs');
assert.equal(calcSpecsRes.calcEngineCount, 14);
const cEu = await call('/calc', {
  method: 'POST',
  body: JSON.stringify({
    scenario: 'eu_low_value_parcel',
    params: { sellingPriceEur: 35.7, vatRate: 0.19, hsLineCount: 2, purchaseCostEur: 7, directShippingEur: 4, commissionRate: 0.15, returnRate: 0.08 },
  }),
});
assert.equal(cEu.ok, true);
assert.ok(Number.isFinite(cEu.result.netProfitEur));
assert.equal(cEu.result.breakdown.customsLevies.tempDutyAppliesAbove150, false);
assert.equal(cEu.result.breakdown.customsLevies.handlingFeeAppliesAbove150, true);
const cEuOver150 = await call('/calc', {
  method: 'POST',
  body: JSON.stringify({
    scenario: 'eu_low_value_parcel',
    params: { sellingPriceEur: 200, vatRate: 0.19, hsLineCount: 1 },
  }),
});
assert.equal(cEuOver150.ok, true);
assert.equal(cEuOver150.result.exceeds150Threshold, true);
assert.ok(cEuOver150.result.warnings.some((w) => w.includes('2026/2108') && w.includes('2026/2152') && w.includes('€2')));
const cUs = await call('/calc', {
  method: 'POST',
  body: JSON.stringify({
    scenario: 'us_t86_vs_9810_ddp',
    params: { sellingPriceUsd: 39.99, purchaseCostUsd: 8, declaredValueUsd: 10, tariffRate: 0.45, type11ShippingUsd: 9.5, type11ClearanceFeeUsd: 3.5, ddpFirstLegUsd: 2.2, localDeliveryUsd: 5.4, monthlyStorageUsd: 0.35, commissionRate: 0.15 },
  }),
});
assert.equal(cUs.ok, true);
assert.ok(Number.isFinite(cUs.result.ddpNetProfitUsd));
const cFba = await call('/calc', {
  method: 'POST',
  body: JSON.stringify({
    scenario: 'fba_mixed_procurement_split',
    params: { totalExportCny: 500000, invoicedPurchaseGrossCny: 339000, noInvoicePurchaseCny: 100000, invoicedVatRate: 0.13, invoicedRebateRate: 0.13, supplierInvoiceMarkupRate: 0.08, splitNoInvoiceMode: '9810' },
  }),
});
assert.equal(cFba.ok, true);
assert.ok(Number.isFinite(cFba.result.splitNetProfitCny));

await assert.rejects(
  () => call('/history/annual?year=2026&format=txt'),
  (e) => e?.status === 400 && e?.data?.code === 'INVALID_REPORT_FORMAT',
);

const portalMetrics = JSON.parse(fs.readFileSync(path.join(portalRoot, 'src', 'config', 'portalMetrics.json'), 'utf8'));
const expectedDocs = String(portalMetrics.imaTotalDocs);
const imaZh = await call('/ima-quick', { method: 'POST', body: JSON.stringify({ query: '810号令', lang: 'zh' }) });
const imaEn = await call('/ima-quick', { method: 'POST', body: JSON.stringify({ query: 'DAC7', lang: 'en' }) });
assert.equal(imaZh.browserStandalone, true);
assert.ok(imaZh.message.includes(expectedDocs) && !imaZh.message.includes('279'), `IMA zh message must use portalMetrics (${expectedDocs})`);
assert.ok(imaEn.message.includes(expectedDocs) && /Browser Local-First/.test(imaEn.message), `IMA en message must be localized & use ${expectedDocs}`);

const distDir = path.join(portalRoot, 'dist');
for (const f of ['index.html', 'plugin.html', 'workbench.html', 'sw-workbench.js']) {
  const full = path.join(distDir, f);
  assert.ok(fs.existsSync(full), `Missing dist/${f}`);
  const txt = fs.readFileSync(full, 'utf8');
  assert.doesNotMatch(txt, /fonts\.googleapis\.com|fonts\.gstatic\.com|v0\.8\.[0-9]+|V2\.4\.[1-4]/);
}
const swTxt = fs.readFileSync(path.join(distDir, 'sw-workbench.js'), 'utf8');
assert.ok(swTxt.includes('./workbench.html'), 'SW must precache workbench.html');
assert.ok(swTxt.includes('./media/ima_qr.png'), 'SW must precache ima_qr.png');
for (const f of fs.readdirSync(path.join(distDir, 'assets')).filter((n) => n.endsWith('.js'))) {
  const txt = fs.readFileSync(path.join(distDir, 'assets', f), 'utf8');
  assert.doesNotMatch(txt, /fonts\.googleapis\.com|fonts\.gstatic\.com|v0\.8\.[0-9]+|V2\.4\.[1-4]/, `Blocked token in ${f}`);
}

call.dispose();
console.log(
  `[test-local-router] ALL 10 ADVERSARIAL LOCAL-FIRST SUITES PASSED (CI synthetic ZIP/XLSX/CSV verified; externalSamplesChecked=${externalSamplesChecked}; 16/16 concurrent saves; NA=$59500/2; cross-month blocked; bank_receipt ok; entityName/format ok; corrupt-storage recovery & quota/delete errors ok; worker abort+timeout termination ok; 3 flagship calcs ok; SW precache ok).`,
);
