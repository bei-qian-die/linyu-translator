# 淋语翻译器 · Code Wiki

本目录是项目源代码的结构化说明文档，面向「第一次接手这个仓库」的开发者。

- 项目名：`linyu-translator`（淋语翻译器）
- 当前版本：`1.42.0`（以 [package.json](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/package.json) 为准）
- 一句话定位：把中文翻译成「淋语」的本地离线翻译器 + 淋语百科词条库，**一套引擎四端交付**（Electron 桌面 / Capacitor 安卓 / 微信小程序 / Web 静态站）。
- 技术栈：原生 JavaScript（ES2022）+ Vue 3（运行时全局构建）+ sql.js(SQLite WASM) + Electron + Capacitor + 微信原生小程序 + Node 脚本构建。

## 文档目录

| 文档 | 内容 |
|---|---|
| [01-architecture.md](./01-architecture.md) | 整体架构、四端模型、目录职责、核心数据流 |
| [02-core-engine.md](./02-core-engine.md) | 翻译引擎：分词 / 句式规则 / 语境选变体 / LLM 润色 |
| [03-data-layer.md](./03-data-layer.md) | SQLite 数据层、表结构、内置内容、备份与导入导出 |
| [04-service-and-auth.md](./04-service-and-auth.md) | 平台无关业务层 `service.js`、开发者认证 `auth.js` |
| [05-platform-hosts.md](./05-platform-hosts.md) | 桌面 Electron、安卓 Capacitor、Web、小程序、服务端宿主 |
| [06-ui-and-miniprogram.md](./06-ui-and-miniprogram.md) | 渲染层 Vue 单页应用与微信小程序页面/服务 |
| [07-build-test-release.md](./07-build-test-release.md) | 构建脚本、测试体系、CI、打包与发布 |
| [08-code-reference.md](./08-code-reference.md) | 关键类/函数索引、API 清单、数据库字段与脚本速查 |

## 快速开始

```bash
npm install

# 桌面开发（会先构建版本公告与桌面资源，再启动 Electron）
npm start

# 全量校验（引擎 / 数据层 / 业务层 / CRUD / 语料溯源 / 语法）
node scripts/check.js

# 单元测试
npm test

# 打包 Windows 安装版 + 绿色版
npm run dist
```

四端构建命令：

```bash
npm run mobile:build     # 生成 Capacitor 的 www/
npm run weapp:sync       # 同步小程序 core/ 与 data/
npm run web:build        # 生成静态站 www-web/
npm run music:build      # 由原始数据集生成四端共用的音乐模块
```

## 阅读建议

1. 先看 [01-architecture.md](./01-architecture.md) 建立「四端 + 一套 core」的心智模型。
2. 翻译相关改动读 [02-core-engine.md](./02-core-engine.md)。
3. 涉及增删改查、账号门禁、导入导出读 [03](./03-data-layer.md) 与 [04](./04-service-and-auth.md)。
4. 只改某一端时读 [05](./05-platform-hosts.md) / [06](./06-ui-and-miniprogram.md)，注意「业务规则只在 `src/core/service.js` 写一份」的约定。
