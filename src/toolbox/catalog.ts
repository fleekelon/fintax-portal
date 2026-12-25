export const groups = ['全部工具', '经营决策', '财务对账', '合规风控'] as const;

export const catalog = [
  { id: 'workbench', name: '多平台账单体检', group: 2, color: '#4e53aa', bg: '#eae8fc', tip: '串起平台放款、结汇和银行回单，查找少收或未到账的原因。', tags: '亚马逊 Amazon 结算 收款 账单 TikTok Temu 资金 工作台 年度 算税 CSV Excel' },
  { id: 'pricing', name: '批量调价试算', group: 1, color: '#087961', bg: '#d9f1e8', tip: '运费或佣金变了，算出哪些商品要提价、每件至少涨多少。', tags: '定价 售价 费率 成本 保利润 SKU Excel' },
  { id: 'rebate', name: '出口退税影响测算', group: 1, color: '#3561b9', bg: '#e1ebff', tip: '对比退税调整前后的毛利，反推保住原毛利所需的离岸价。', tags: 'FOB 降率 取消 增值税 调价' },
  { id: 'eu-cost', name: '欧盟直邮成本', group: 1, color: '#a75b12', bg: '#fff0d6', tip: '算清直邮单件成本与目标售价，再和海外仓的利润比一比。', tags: '欧洲 EU 欧元 VAT IOSS 物流 小包 关税' },
  { id: 'reconcile', name: '月结差额追踪', group: 2, color: '#ad503f', bg: '#ffe7df', tip: '记下每笔差额、责任人和待补凭据，跟到复核完成。', tags: '跟踪 对帐 对账 核销 未清 交接 台账 回款' },
  { id: 'documents', name: '出口资料催补', group: 3, color: '#166a83', bg: '#daf0f6', tip: '按批次检查缺失单证和约定期限，生成分企业的催补清单。', tags: '归档 资料 单证 备案 到期 清单 催办' },
] as const;
export type Tool = typeof catalog[number];
export type Route = Tool['id'] | 'tools';
export const offline = location.protocol === 'file:';
// 首页在站点根目录，各工具在下一级目录。
const isHome = () => document.querySelector('#root')?.hasAttribute('data-home');
export const siteUrl = (path = '') => (isHome() ? './' : '../') + path;
export function urlFor(id: Route) {
  if (offline) return '#' + id;
  return siteUrl(id === 'tools' ? '' : id + '/');
}
export function download(data: Blob, name: string) {
  const href = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = href; link.download = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').slice(0, 120);
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
// Excel 会执行公式，也会改写前导 0、12 位以上的数字、1-2 这样的编号和 1E5，前面加单引号才按原文显示。
function needsGuard(text: string) {
  const value = text.trimStart().normalize('NFKC');
  return /^[=+@-]/.test(value) || /^(0\d|\d{12,}$|\d+(\.\d+)?e[+-]?\d+$)/i.test(value)
    || (/^\d{1,4}[-/.]\d{1,2}([-/.]\d{1,4})?$/.test(value) && !/^\d+\.\d+$|^\d{4}-\d{2}-\d{2}$/.test(value));
}
// 粘贴来的人民币金额和件数：兼容全角、¥、千分位和会计负数。其他币种符号不去掉，留给校验报错。
export function tidyNumber(text: string) {
  const value = text.normalize('NFKC').replace(/[\s¥]|元$/g, '').replace(/^\u2212/, '-');
  return /^\([\d.,]+\)$/.test(value) ? '-' + value.slice(1, -1) : value;
}
export const isMangled = (text: string) => /^\d(\.\d+)?E\+\d+$/i.test(text.trim());
// 读取从 Excel 复制的内容：单元格含换行或引号时，Excel 会加引号并把引号写两遍。
// 本工具导出时加在公式字符和前导 0 前的单引号，贴回来要去掉，免得越积越多。
export function readTable(text: string, columns: number) {
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [], cell = '', quoted = false, line = 1, start = 1;
  const endRow = () => {
    cells.push(cell);
    const clean = cells.map((x) => {
      const value = x.replace(/\s+/g, ' ').trim();
      return value[0] === "'" && needsGuard(value.slice(1)) ? value.slice(1) : value;
    });
    while (clean.length > columns && !clean.at(-1)) clean.pop();
    if (clean.some(Boolean)) rows.push({ line: start, cells: clean });
    cells = []; cell = ''; start = line;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') line++;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && !cell && closes(text, i)) quoted = true;
    else if (ch === '\t') { cells.push(cell); cell = ''; }
    else if (ch === '\n') endRow();
    else if (ch !== '\r') cell += ch;
  }
  endRow();
  return rows;
}
// 商品名本身以引号开头（如 "大号" 收纳盒）时不当成 Excel 的引号。
function closes(text: string, open: number) {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] !== '"') continue;
    if (text[i + 1] === '"') { i++; continue; }
    return i + 1 === text.length || /[\t\r\n]/.test(text[i + 1]);
  }
  return false;
}
export function exportTable(rows: (string | number)[][], name: string) {
  const cells = rows.map((line) => line.map((x) => {
    if (typeof x === 'number') return String(x);
    const text = x.replace(/[\x00-\x1f\x7f]/g, ' ');
    const guard = needsGuard(text) ? "'" : '';
    return '"' + guard + text.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  download(new Blob(['\ufeff' + cells], { type: 'text/csv;charset=utf-8' }), name+'.csv');
}
