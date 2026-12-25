# FinTax 免费工具箱

站点首页 `index.html` 就是工具箱，`tools/` 保留为同内容的地址，插件介绍在 `plugin.html`。六个工具目录各有 index.html，可以直接访问。保留旧版 `workbench.html` 及其缓存逻辑。

| 路径 | 功能 |
| --- | --- |
| pricing/ | 批量调价，逐件计费到分，按原单件结余寻找最低建议价 |
| rebate/ | 按日期或明确选择模拟，测算外贸企业退税变动影响 |
| eu-cost/ | 直邮与海外仓对比，超范围暂停直邮结果 |
| workbench/ | 调用已同步的本机解析及账单工作台 |
| reconcile/ | 单企业单期差额清单，导出当前筛选结果 |
| documents/ | 内嵌独立的出口批次资料催补表，按约定日提醒 |

## 本地验证

在门户根目录安装锁定依赖。将 DSH_FINTAX_DIR 指向与 src/vendor/fintax 一致的公开引擎工作区。切勿在未核对版本时同步覆盖引擎。版本对不对用 `npm.cmd run check:engine` 查，显示 0 updated 才是一致。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run toolbox:offline
npm.cmd run test:tools
npm.cmd run test:local
$env:PLAYWRIGHT_DIR='<装有 playwright-core 的目录>'
npm.cmd run test:browser
```

`test:browser` 用本机 Chrome 无头跑 12 个用例，网页版和离线版各一遍，约半分钟。PLAYWRIGHT_DIR 指向任一装有 playwright-core 的目录。要测打包后的成品，用 TOOLBOX_DIST（静态站目录）和 TOOLBOX_OFFLINE（单文件 HTML）指定；命令末尾加 `-- 用例名` 可只跑一项。

构建生成完整静态站 dist/，支持域名根或子目录。服务器需按目录提供 index.html 和带斜线的地址。发布前检查各路径可直接刷新，二维码指向所选正式域名和工具，旧地址仍可访问。只分发正式站链接，避免分享 localhost。

dist-offline/FinTax-免费工具箱.html 可直接用桌面浏览器打开。离线时按哈希切换，另存功能只打包原始程序和内置示例，文件仍包含六个工具。网页版使用 Worker，直接打开文件时由同一引擎在页面线程解析，大账单可能短时阻塞界面。知识库和政策原文需联网。

## 数据边界

使用虚构资料测试。调价、退税、直邮和月结清单仅在当前页面保留输入。催补和工作台可能在浏览器保存记录，同一浏览器用户再次访问时可能读到历史。明细见下表。先导出再换页，避免在共用浏览器处理不同客户。导出的表格可能含业务数据，分享时只发送链接或干净副本。

| 工具 | 留在本机的内容 | 怎么清 |
| --- | --- | --- |
| 账单工作台 | 归档后才有：企业名、编码、店铺、月份、备注、纳税身份、汇总金额、平台明细、笔数、已申报额（localStorage `dsh-fintax-web-history-v4`，IndexedDB `dsh-fintax-web-db` 有一份镜像）；点了保存才有的默认汇率（`dsh-fintax-web-fx-v1`）；核对勾选（`dsh_fintax_resolved_issues_v1`、`dsh_fintax_net_consent_v1`）。不存逐笔流水和文件名 | 「知识库与设置」里清除本机归档与汇率 |
| 出口资料催补 | 记自己的数据后才有（`fintax.export_docs_tracker.v1`）；读不出的旧数据另存 `.recovered.<时间>`，不删 | 页面内清空；留底要在浏览器里清网站数据 |
| 调价、退税、直邮、月结 | 不保存，关页即失 | |

网页版工具箱与旧 `workbench.html` 同源，共用上面的记录。离线 HTML 的记录在浏览器的本地文件区，同一浏览器打开的其他本地 HTML 也能读到。旧工作台另有 Service Worker 缓存，只含程序文件。

仅使用公开计算引擎和免费素材。资料催补的单文件源置于 src/toolbox/documents-app.html，宿主适配位于 Documents.tsx。工具箱依赖声明随 public/toolbox-notices.txt 分发。
