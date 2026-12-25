# FinTax 免费工具箱与 `dsh-fintax` 插件介绍

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![DSH Plugin](https://img.shields.io/badge/Plugin-dsh--fintax-4fc3f7)](https://github.com/fleekelon/dsh-fintax)

> 🌐 **在线交互演示**：https://fleekelon.github.io/fintax-portal/  
> 🧩 **核心插件仓库**：https://github.com/fleekelon/dsh-fintax  
> 📦 **npm 包地址**：https://www.npmjs.com/package/dsh-fintax

首页是跨境电商免费工具箱：查账单、算报价、催资料，免费，不用登录，账单只在本机处理。`plugin.html` 介绍开源插件 [`dsh-fintax`](https://github.com/fleekelon/dsh-fintax)。使用 Vite + TypeScript + React 构建。

## 页面
| 地址 | 内容 |
| --- | --- |
| `index.html` | 工具箱首页，六个工具 |
| `plugin.html` | 关于插件：功能、试算、安装命令、隐私说明 |
| `workbench.html` | 账单工作台原版，支持断网刷新 |

工具的地址、测试和数据边界见 [TOOLBOX.md](TOOLBOX.md)。

## 本地运行
```bash
npm install
npm run dev
```
默认监听 `http://127.0.0.1:5174/`。

## 开源协议
本项目采用 [MIT License](LICENSE) 开源。
