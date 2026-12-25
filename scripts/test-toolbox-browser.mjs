// 真实浏览器回归：在 dist/ 和 dist-offline/ 上复跑 2026-12-23 独立验收发现的问题。
// 需要本机 Chrome 和 playwright-core。后者不是本仓依赖，用 PLAYWRIGHT_DIR 指向装有它的项目目录：
//   $env:PLAYWRIGHT_DIR='<装有 playwright-core 的目录>'; npm.cmd run test:browser
// 全部使用虚构数据，每个用例独立浏览器环境，不联网。
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(process.env.TOOLBOX_DIST || join(root, 'dist'));
const offlineFile = resolve(process.env.TOOLBOX_OFFLINE || join(root, 'dist-offline', 'FinTax-免费工具箱.html'));
for (const need of [join(dist, 'tools', 'index.html'), offlineFile]) assert.ok(existsSync(need), '请先构建：' + need);
const require = createRequire(pathToFileURL(join(resolve(process.env.PLAYWRIGHT_DIR || root), 'package.json')));
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { throw Error('找不到 playwright-core，请设置 PLAYWRIGHT_DIR'); }

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
const server = createServer((req, res) => {
  let file = resolve(join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/sub(?=\/)/, '')));
  if (file.startsWith(dist) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(dist) || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const urls = { web: (id) => `${origin}/sub/${id}/`, offline: (id) => pathToFileURL(offlineFile).href + '#' + id };

const KEY = 'fintax.export_docs_tracker.v1';
const desktop = { width: 1280, height: 720 };
const phone = { width: 390, height: 844 };
const lines = (...rows) => rows.map((row) => row.join('\t')).join('\n');
const shopify = (rows) => ['Transaction Date,Type,Order,Financial Status,Currency,Amount,Discount Amount,Tax,Fee,Net,Payout ID', ...rows].join('\n');
const sale = (day, order, net) => `${day},charge,${order},paid,USD,${net}.00,0.00,0.00,0.00,${net}.00,PO-1`;
const upload = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

async function open(ctx, url, answer = true) {
  const page = await ctx.newPage();
  page.dialogs = [];
  page.answer = answer;
  page.on('dialog', (d) => { page.dialogs.push(d.type()); return page.answer ? d.accept() : d.dismiss(); });
  await page.goto(url);
  await page.locator('h1').first().waitFor();
  return page;
}
async function save(page, action) {
  const [file] = await Promise.all([page.waitForEvent('download'), action()]);
  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') };
}
const column = (csv, at) => csv.replace(/^\ufeff/, '').split('\r\n').slice(1).map((line) => {
  const cell = [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)|([^",]*)(?:,|$)/g)][at];
  return cell[1] === undefined ? Number(cell[2]) : cell[1].replaceAll('""', '"');
});

// ---- 资料催补辅助
const inner = (page) => page.frameLocator('iframe.documents-frame');
const press = (page, id) => inner(page).locator(id).evaluate((el) => el.click());
async function documents(ctx, url) {
  const page = await open(ctx, url);
  await inner(page).locator('#table-body tr').first().waitFor();
  return page;
}
const rowOf = (entity, batch, item, due = '', ...rest) => [entity, batch, item, '经办', due, '未提交', '待复核', ...rest];
async function bring(page, text, mode = 'skip') {
  await press(page, '#btn-import');
  await inner(page).locator('#import-dup-mode').selectOption(mode);
  await inner(page).locator('#import-text').fill(text);
  await press(page, '#btn-import-preview');
  await press(page, '#btn-import-apply');
}
const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
async function preview(page, entity) {
  await press(page, '#btn-checklist');
  await inner(page).locator('#export-entity').selectOption(entity);
  const result = { note: await inner(page).locator('#export-feedback').innerText(), text: await inner(page).locator('#export-preview').inputValue(), locked: await inner(page).locator('#btn-dl-json').isDisabled() };
  await press(page, '#btn-export-close');
  return result;
}

// ---- 账单辅助
async function feed(page, ...files) {
  await page.locator('input[type=file][accept*=".xlsm"]').first().setInputFiles(files);
  await page.waitForFunction(() => !document.body.innerText.includes('全程在本机内存计算'));
  await page.waitForTimeout(150);
}
async function confirmRate(page) {
  await page.getByRole('button', { name: '填写汇率' }).click();
  await page.locator('label:has-text("USD") input').fill('7');
  await page.locator('.ftx-drawer button.ftx-btn-pri, [role=dialog] button.ftx-btn-pri').first().click();
  await page.waitForTimeout(400);
}

const cases = {
  async '账单：示例和上一家的申报额、主体不带到下一批'(ctx, url) {
    const page = await open(ctx, url('workbench'));
    await page.getByRole('button', { name: /示例/ }).first().click();
    await page.getByText('已申报 ¥400,000').waitFor();
    await feed(page, upload('甲.csv', shopify([sale('2026-10-06', '#1', 1000)])));
    await confirmRate(page);
    assert.doesNotMatch(await page.locator('.ftx-root').innerText(), /400,000/);
    await page.getByRole('button', { name: '设置主体' }).first().click();
    await page.getByPlaceholder('公司主体(防串账)').fill('商户A');
    await page.getByLabel('主体唯一编码').fill('CODE-A');
    await page.getByRole('button', { name: '归档', exact: true }).click();
    await page.getByText('本月已归档').first().waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^导出/ }).first().click();
    const report = await save(page, () => page.locator('.ftx-menu-item', { hasText: 'MD' }).click());
    assert.match(report.name, /商户A/);
    assert.doesNotMatch(report.text, /400,?000/);

    await feed(page, upload('乙.csv', shopify([sale('2026-11-06', '#2', 2000)])));
    await confirmRate(page);
    await page.getByRole('button', { name: '设置主体' }).first().click();
    assert.equal(await page.getByPlaceholder('公司主体(防串账)').inputValue(), '');
    assert.equal(await page.getByLabel('主体唯一编码').inputValue(), '');
    await page.getByPlaceholder('公司主体(防串账)').fill('商户B');
    await page.getByLabel('主体唯一编码').fill('code-a');
    await page.getByRole('button', { name: '归档', exact: true }).click();
    await page.getByText('已归在「商户A」名下。请改用').waitFor();
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-fintax-web-history-v4')));
    assert.equal((kept.entries || kept).length, 1);
  },
  async '账单：重复和空文件说明原因，清空后不留勾选'(ctx, url) {
    const page = await open(ctx, url('workbench'));
    const bill = shopify([sale('2026-10-06', '#1', 1000)]);
    await feed(page, upload('a.csv', bill), upload('b.csv', bill), upload('c.csv', ''));
    const text = await page.locator('.ftx-notice').first().innerText();
    assert.match(text, /「b\.csv」和「a\.csv」内容完全相同/);
    assert.match(text, /「c\.csv」是空文件/);
    const whole = await page.locator('.ftx-root').innerText();
    assert.match(whole, /账单还没识别全，暂时没有核对结论/);
    assert.doesNotMatch(whole, /未检出需要处理的事项|\n确定\n/);
    await page.evaluate(() => { localStorage.setItem('dsh_fintax_resolved_issues_v1', '{"x":["y"]}'); localStorage.setItem('dsh_fintax_net_consent_v1', 'true'); });
    await page.getByRole('tab').last().click();
    await page.getByRole('button', { name: '清除本机浏览器归档与汇率' }).click();
    await page.getByRole('button', { name: '再点一次，清除后无法恢复' }).click();
    await page.getByText('已清除本机浏览器归档').waitFor();
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
  },
  async '月结：示例只读，粘贴容错，离开前提醒'(ctx, url) {
    const page = await open(ctx, url('reconcile'));
    assert.ok(await page.getByRole('button', { name: '编辑 AMZ-101' }).isDisabled());
    await page.getByRole('button', { name: '新建账本' }).click();
    await page.locator('dialog input').fill('商户A · 2026-10');
    await page.getByRole('button', { name: '创建空白账本' }).click();
    await page.getByRole('button', { name: '粘贴' }).click();
    await page.locator('dialog textarea').fill('批次 / 单号\t应收金额\t实收金额\n\nA1\t¥1,200.00\t(5.00)');
    await page.getByRole('button', { name: '确认追加' }).click();
    assert.match(await page.locator('dialog [role=alert]').innerText(), /第 3 行/);
    await page.locator('dialog textarea').fill('批次 / 单号\t应收金额\t实收金额\t负责人\t说明\t\n\nA1\t¥1,200.00\t1,000\t甲\t"第一行\n第二行 ""引号"""\t\n0012\t1\t1');
    await page.getByRole('button', { name: '确认追加' }).click();
    await page.getByText('第一行 第二行 "引号"').waitFor();
    page.answer = false;
    await page.locator('.related a').nth(1).click();
    await page.waitForTimeout(300);
    assert.equal(page.dialogs.length, 1);
    assert.match(await page.locator('.ledger h2').innerText(), /商户A · 2026-10/);
    const file = await save(page, () => page.getByRole('button', { name: '导出当前清单' }).click());
    assert.match(file.name, /商户A · 2026-10/);
    assert.deepEqual(column(file.text, 6), [200, 0]);
    page.dialogs.length = 0;
    await page.locator('.related a').nth(1).click();
    await page.waitForTimeout(400);
    assert.equal(page.dialogs.length, 0, '已导出就不再提醒');
  },
  async '调价：SKU 往返不变形，报错指到行和列'(ctx, url) {
    const page = await open(ctx, url('pricing'));
    const paste = async (text) => {
      if (!await page.locator('dialog').count()) await page.getByRole('button', { name: '从 Excel 粘贴' }).click();
      // 大段内容触发真实的粘贴事件；fill 会逐行插入，2000 行要好几秒，也测不到用户走的路径。
      const box = page.locator('dialog textarea');
      if (text.length < 20000) await box.fill(text);
      else await box.evaluate((el, data) => {
        el.select();
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', data);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
      }, text);
      await page.getByRole('button', { name: '用粘贴数据替换清单' }).click();
      await page.waitForTimeout(80);
      return await page.locator('dialog [role=alert]').count() ? page.locator('dialog [role=alert]').innerText() : '';
    };
    const head = ['商品 / SKU', '件数', '原单价', '原单件成本', '其他成本变化'];
    assert.match(await paste(lines(head, ['A', '1', '10', '5', '0'], ['B', '1', 'x', '5', '0'])), /第 3 行：请核对「原单价」/);
    assert.match(await paste(lines(['1.23E+17', '1', '10', '5', '0'])), /科学计数法/);
    assert.match(await paste(lines(['A', '1', '$10', '5', '0'])), /「原单价」/);
    const skus = ['123456789012345678', '1-2', '1E5', '0012', '=1+1', '+a', '-b', '@c', 'x,"y"', '😀'];
    assert.equal(await paste(lines(head, ...skus.map((x) => [x, '1,200', '¥1,010.00', '５.00', '(1.00)']))), '');
    const names = () => page.locator('.prices tbody tr td:first-child input').evaluateAll((all) => all.map((x) => x.value));
    assert.deepEqual(await names(), skus);
    const first = column((await save(page, () => page.getByRole('button', { name: '导出 CSV' }).click())).text, 0);
    assert.deepEqual(first.slice(0, 5), ["'123456789012345678", "'1-2", "'1E5", "'0012", "'=1+1"]);
    assert.equal(await paste(lines(...first.map((x) => [x, '1', '10', '5', '0']))), '');
    assert.deepEqual(await names(), skus, '往返一次后名称不变');
    const many = lines(...Array.from({ length: 2000 }, (_, i) => ['S' + i, '1', '10', '5', '0']));
    assert.equal(await paste(many), '');
    assert.match(await page.locator('.gridbox h2 + .note').innerText(), /2000 款/);
    assert.match(await paste(many + '\nS\t1\t10\t5\t0'), /2,001 行/);
  },
  async '退税、欧盟：不丢输入，不沿用别类税率'(ctx, url) {
    const page = await open(ctx, url('rebate'), false);
    const buy = page.getByLabel('整批含税采购额', { exact: true });
    await buy.fill('888888');
    await page.getByRole('button', { name: '按 2027-04-01 出口模拟' }).click();
    assert.equal(await buy.inputValue(), '888888');
    await page.getByRole('button', { name: '重置示例' }).click();
    assert.equal(page.dialogs.length, 1);
    assert.equal(await buy.inputValue(), '888888');
    const kind = page.getByLabel('商品适用清单（需自行确认）');
    await kind.selectOption('');
    await page.getByLabel('原退税率', { exact: true }).fill('8.5');
    await kind.selectOption('bamboo_ecig_24');
    assert.match(await page.locator('.metric strong').innerText(), /待确认/);
    const eu = await open(ctx, url('eu-cost'));
    await eu.getByLabel('计费品目数', { exact: true }).fill('20');
    const shown = await eu.locator('.metric dd').first().innerText();
    assert.match(shown, /^−/);
    assert.ok((await save(eu, () => eu.getByRole('button', { name: /导出/ }).click())).text.includes(`"${shown}"`));
  },
  async '催补：默认当天，样例不混入真实记录'(ctx, url) {
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2027-01-10T10:00:00+08:00') });
    await page.goto(url('documents'));
    await inner(page).locator('#table-body tr').first().waitFor();
    assert.equal(await inner(page).locator('#base-date').inputValue(), '2027-01-10');
    assert.notEqual(await inner(page).locator('#kpi-overdue').innerText(), '0', '样例随当天平移');
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), KEY), null, '只看样例不写入本机');
    await press(page, '#btn-add-item');
    for (const [id, value] of Object.entries({ entityCode: '商户Ａ', batchNo: 'A-1', owner: '甲', material: '报关单', dueDate: '2027-01-05' })) await inner(page).locator('#f-' + id).fill(value);
    assert.equal(await inner(page).locator('#f-entityName').inputValue(), '');
    await press(page, '#form-item button[type=submit]');
    const data = await stored(page);
    assert.deepEqual([data.sample, data.items.length, data.items[0].entityCode, data.items[0].entityName], [false, 1, '商户A', '']);
    assert.match(await inner(page).locator('#table-body').innerText(), /逾期 5 天/);
    assert.doesNotMatch((await preview(page, '商户A')).text, /样例|合成|星海/);
  },
  async '催补：两家隔离，备注提到别家只提醒'(ctx, url) {
    const page = await documents(ctx, url('documents'));
    await bring(page, lines(rowOf('商户1', 'p1', '报关单'), rowOf('商户10', 'p2', '海运提单（B/L）'), rowOf('B', 'p3', '报关单'), rowOf('shop-a', 'p4', '报关单', '2026/12/5', '', '见 SHOP-B 同批'), rowOf('SHOP-B', 'p5', '报关单')));
    const ten = await preview(page, '商户10');
    assert.match(ten.note, /未发现/);
    assert.equal(ten.locked, false);
    assert.doesNotMatch(ten.text, /p1|p3|p4|p5/);
    const one = await preview(page, 'SHOP-A');
    assert.match(one.note, /可能提到其他企业[\s\S]*SHOP-B/);
    assert.match(one.text, /2026-12-05/);
    assert.doesNotMatch(one.text, /p5/);
    await press(page, '#btn-checklist');
    await inner(page).locator('#export-entity').selectOption('B');
    const json = JSON.parse((await save(page, () => press(page, '#btn-dl-json'))).text);
    assert.deepEqual(json.items.map((x) => x.batchNo), ['p3']);
  },
  async '催补：改过文字须重新预检，覆盖不清备注，备份往返'(ctx, url) {
    const page = await documents(ctx, url('documents'));
    await bring(page, lines(rowOf('商户A', 'A-1', '报关单', '', '2026-12-21', '重要备注')));
    await press(page, '#btn-import');
    const box = inner(page).locator('#import-text');
    await box.fill(lines(rowOf('商户A', 'OLD', 'x')));
    await press(page, '#btn-import-preview');
    await box.fill(lines(rowOf('商户A', 'NEW', 'x')));
    assert.ok(await inner(page).locator('#btn-import-apply').isDisabled());
    await press(page, '#btn-import-cancel');
    await bring(page, lines(rowOf('商户A', 'A-1', '报关单', '2026-12-30')), 'overwrite');
    const [item] = (await stored(page)).items;
    assert.deepEqual([item.dueDate, item.actualSubmitDate, item.note], ['2026-12-30', '2026-12-21', '重要备注']);
    await inner(page).locator('#near-days').fill('7');
    await inner(page).locator('#near-days').press('Tab');
    const backup = await save(page, () => press(page, '#btn-backup-full'));
    await press(page, '#btn-clear-all');
    await press(page, '#btn-clear-confirm');
    await inner(page).locator('#near-days').fill('3');
    await inner(page).locator('#near-days').press('Tab');
    await bring(page, backup.text);
    const back = await stored(page);
    assert.deepEqual([back.nearDays, back.sample, back.items], [7, false, [item]]);
  },
  async '催补：读不出的旧数据留底，两个标签页不互相覆盖'(ctx, url) {
    const broken = JSON.stringify({ version: 1, items: [{ entityCode: '商户A', batchNo: '真实-1', material: '报关单', owner: '甲' }, null] });
    const first = await open(ctx, url('reconcile'));
    await first.evaluate(([key, raw]) => localStorage.setItem(key, raw), [KEY, broken]);
    const one = await documents(ctx, url('documents'));
    assert.match(await inner(one).locator('#table-body').innerText(), /真实-1/);
    assert.ok(await inner(one).locator('#recovered-note').isVisible());
    assert.ok(await one.evaluate((raw) => Object.values(localStorage).includes(raw), broken));
    const two = await documents(ctx, url('documents'));
    await bring(one, lines(rowOf('商户A', '标签1', 'x')));
    await bring(two, lines(rowOf('商户A', '标签2', 'x')));
    assert.deepEqual((await stored(two)).items.map((x) => x.batchNo), ['真实-1', '标签1', '标签2']);
    await press(two, '#btn-clear-all');
    await press(two, '#btn-clear-confirm');
    assert.deepEqual(await two.evaluate(() => Object.keys(localStorage)), [KEY], '清空时留底一并删除');
  },
  async '催补：弹窗按钮和提示都在屏幕内'(ctx, url) {
    for (const size of [desktop, { width: 1366, height: 650 }, phone, { width: 360, height: 740 }]) {
      const page = await documents(ctx, url('documents'));
      await page.setViewportSize(size);
      await page.evaluate(() => window.scrollTo(0, 0));
      const place = (id) => inner(page).locator(id).evaluate((el) => {
        const box = el.getBoundingClientRect(), top = window.frameElement.getBoundingClientRect().top;
        return { top: box.top + top, bottom: box.bottom + top, height: window.parent.innerHeight };
      });
      await inner(page).locator('#btn-date-reset').click();
      await page.waitForTimeout(350);
      const tip = await place('#toast');
      assert.ok(tip.top >= 0 && tip.bottom <= tip.height, '提示不在屏幕内 ' + JSON.stringify([size, tip]));
      for (const [trigger, dialog, button] of [['#btn-add-item', '#dlg-item', '#form-item button[type=submit]'], ['#btn-import', '#dlg-import', '#btn-import-apply'], ['#btn-checklist', '#dlg-export', '#btn-export-close']]) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await inner(page).locator(trigger).click();
        await page.waitForTimeout(150);
        const frame = await place(dialog);
        assert.ok(frame.top >= 0 && frame.bottom <= frame.height, '弹窗超出屏幕 ' + JSON.stringify([size, dialog, frame]));
        await inner(page).locator(dialog).evaluate((el) => { el.scrollTop = el.scrollHeight; });
        const at = await place(button);
        assert.ok(at.top >= 0 && at.bottom <= at.height, '按钮够不到 ' + JSON.stringify([size, button, at]));
        assert.ok(await inner(page).locator(dialog).evaluate((el) => el.scrollWidth <= el.clientWidth + 1), '弹窗横向溢出 ' + dialog + size.width);
        await inner(page).locator(dialog).evaluate((el) => el.close());
      }
      assert.ok(await inner(page).locator('.kpi').evaluateAll((all) => all.every((card) => [...card.querySelectorAll('.chip')].every((chip) => chip.getBoundingClientRect().right <= card.getBoundingClientRect().right))), '标签溢出卡片');
      await page.close();
    }
  },
  async '入口：弹窗关闭后焦点回到按钮，无横向溢出'(ctx, url) {
    for (const id of ['tools', 'pricing', 'rebate', 'eu-cost', 'workbench', 'reconcile', 'documents']) {
      const page = await open(ctx, url(id));
      const share = page.locator(id === 'tools' ? '.card-share' : '.detail-heading .share').first();
      await share.focus();
      await page.keyboard.press('Enter');
      await page.locator('dialog[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(80);
      assert.ok(await share.evaluate((el) => el === document.activeElement), id + ' 焦点丢失');
      await page.setViewportSize(phone);
      await page.waitForTimeout(80);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' 横向溢出');
      await page.close();
    }
  },
  async '首页：账单体检排第一，能进工具、回首页，关于插件页能打开'(ctx, url) {
    const web = url('tools').startsWith('http');
    const home = web ? url('tools').replace(/tools\/$/, '') : url('tools');
    const page = await open(ctx, home);
    assert.equal((await page.locator('.tool-grid h2').first().innerText()).trim(), '多平台账单体检');
    await page.locator('.card-link').first().click();
    await page.locator('.detail-heading h1').waitFor();
    assert.ok(page.url().includes('workbench'), page.url());
    await page.locator('.logo').click();
    await page.locator('.tool-grid').waitFor();
    assert.equal(page.url(), home);
    if (web) {
      for (const id of ['', 'pricing/']) {
        await page.goto(home + id);
        await page.locator('.ft-foot a', { hasText: '关于插件' }).click();
        await page.locator('.hero-title').waitFor();
        assert.equal(page.url(), home + 'plugin.html');
      }
      await page.locator('.toolbox-entry').click();
      await page.locator('.tool-grid').waitFor();
      for (const [width, height] of [[375, 812], [720, 860], [800, 700], [1280, 620], [1440, 900]]) {
        await page.setViewportSize({ width, height });
        await page.goto(home + 'plugin.html');
        await page.waitForTimeout(500);
        await page.evaluate(async () => { scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.8); });
        await page.locator('.wb-sandbox').waitFor();
        await page.waitForTimeout(700);
        const cut = await page.evaluate(() => {
          const last = document.querySelector('.wb-sandbox').lastElementChild;
          last.scrollIntoView({ block: 'nearest' });
          const box = last.getBoundingClientRect(), main = document.querySelector('.wb-main').getBoundingClientRect();
          // overflow:hidden 的内容脚本能滚到、用户滚不到，单独判为被切掉。
          const view = document.querySelector('.wb-viewport');
          const locked = getComputedStyle(view).overflowY === 'hidden' && view.scrollHeight > view.clientHeight + 1;
          return locked || box.bottom > main.bottom + 1 || box.top < main.top - 1;
        });
        assert.ok(!cut, `${width}x${height} 试算说明看不到`);
      }
    }
    await page.close();
  },
};

const only = process.argv[2];
const jobs = Object.entries(cases).filter(([name]) => !only || name.includes(only))
  .flatMap(([name, run]) => Object.keys(urls).map((mode) => ({ name, run, mode })));
assert.ok(jobs.length, '没有匹配的用例');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failed = [];
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const ctx = await browser.newContext({ viewport: desktop, acceptDownloads: true, timezoneId: 'Asia/Shanghai' });
    ctx.setDefaultTimeout(8000);
    const noise = [];
    ctx.on('weberror', (e) => noise.push(e.error().message));
    ctx.on('console', (m) => { if (m.type() === 'error') noise.push(m.text()); });
    ctx.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(origin)) noise.push('外部请求 ' + r.url()); });
    try {
      await job.run(ctx, urls[job.mode]);
      assert.deepEqual(noise, [], '控制台报错或外部请求');
      console.log('PASS', job.mode, job.name);
    } catch (error) {
      failed.push(job.name);
      console.error('FAIL', job.mode, job.name, '\n ', String(error.stack || error).split('\n').slice(0, 14).join('\n  '));
    }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
server.close();
if (failed.length) { console.error(`${failed.length} 项未通过`); process.exitCode = 1; } else console.log('全部通过');
