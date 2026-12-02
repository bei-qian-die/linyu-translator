# 07 · 构建、测试与发布

## 1. npm 脚本总览

定义在 [package.json](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/package.json)。

### 开发 / 运行

| 命令 | 说明 |
|---|---|
| `npm start` | `build-changelog` → `prepare-desktop` → `electron .` |
| `npm run check` | 聚合校验（见第 3 节） |
| `npm test` | 9 个 Node 测试串行 |
| `npm run lint` / `lint:fix` | ESLint（`src scripts test miniprogram`） |
| `npm run typecheck` | `tsc -p jsconfig.json`（JS + JSDoc 检查） |
| `npm run format` | Prettier |

### 四端构建

| 命令 | 产物 | 说明 |
|---|---|---|
| `npm run dist` | `release/` | `build-changelog` → `prepare-desktop` → `electron-builder --win`（NSIS + portable） |
| `npm run mobile:build` | `www/` | Capacitor webDir；核心/移动文件包 IIFE 避免全局重复声明 |
| `npm run mobile:sync` / `mobile:open` / `mobile:run` | Android 工程 | Capacitor 同步 / 打开 / 运行 |
| `npm run weapp:sync` | `miniprogram/core` + `data` | 同步引擎、转移 seed 为列式模块 |
| `npm run weapp:size` / `verify:weapp` / `audit:weapp-content` | — | 体积门禁 / 三端一致性 / 内容合规扫描 |
| `npm run web:build` | `www-web/` | 静态站（IIFE + 内容指纹 + bundle 门禁） |
| `npm run web:verify` / `web:probe` / `web:probe-mobile` / `web:debug-db` | — | 云端部署验证 / 运行时探测 / 移动探测 / DB 调试 |
| `npm run music:build` | `src/core/music.js` + `miniprogram/data/music.js` | 音乐数据管线 |
| `npm run changelog:build` | `src/core/changelog.js` + 小程序副本 | 版本公告管线 |
| `npm run server:prepare` | — | 服务端资源准备 |

### 单测快捷方式

`test:core` / `test:variant` / `test:db` / `test:service` / `test:changelog` / `test:weapp`

---

## 2. 构建脚本详解

### 2.1 `build-changelog.mjs`

```
CHANGELOG.md（人写） → src/core/changelog.js → miniprogram/data/changelog.js
```

门禁（任一不过直接非零退出、不写文件）：
- 找不到 `## <版本号>（<日期>）` 标题；
- 最新条版本号 ≠ `package.json.version`；
- 概述为空 / 要点列表为空。

生成物只保留**最新一条**，前端只读，不手改。

### 2.2 `prepare-desktop.mjs`

把渲染层需要的资源铺进 `src/renderer/`（dev 与打包共用）：

```
vendor/      ← node_modules 的 vue / sql.js / scrypt-js
core/        ← src/core/*.js + seed.json（浏览器全局版）
mobile/      ← src/mobile/*.js
seed-data.js ← src/core/seed.json → window.__SEED_DATA
```

幂等，每次全量重建；产物进 `.gitignore`。

背景：`index.html` 用的是「www 自洽布局」相对路径，桌面直接用 `src/renderer/` 时曾因 `vendor/vue...` 404 导致 Vue 不挂载、窗口显示未渲染的 `{{ }}`。

### 2.3 `build-mobile.mjs`

不做 bundler，按 `<script src>` 直接拼 `www/`。关键处理：

- `core/` 与 `mobile/` 的每个文件包一层 IIFE。普通 `<script>` 共享全局词法作用域，`lore-extraN` 都声明 `const cards`、`tokenizer.js` 与 `translator.js` 都声明 `buildTokenizer`，不包 IIFE 会 `Identifier has already been declared` 导致整文件被丢弃。
- 生成 `www/index.html`、`style.css`、`app.js`、`seed.json`、`vendor/`。

### 2.4 `build-weapp-data.mjs`

- 逐字复制 `tokenizer / variant / translator / lore*.js` 到小程序。
- `seed.json` 转成小程序可 `require` 的 `data/seed.js`（列式编码 + 字符串表压缩）。
- 生成 `counts.js`、`version.js`；同步 `music.js` / `changelog.js`。
- 分包/主包的数据分配在此脚本维护。

### 2.5 `build-web.mjs`

复制 `build-mobile` 管线，替换元件：

- `mobile/entry.js` → `web/webEntry.js`
- 增加 `web/idbAdapter.js`、`patch-app.js`、Web 版 index.html 与样式
- 产物 `www-web/`
- 资源 URL 加 `?v=<buildTag>`，生成 `version.json`，`checkBundle` 闸门校验内容指纹

### 2.6 `build-music.mjs`

```
src/core/music-douyin.json → src/core/music.js → miniprogram/data/music.js
```

门禁：链接形态、平台内 id 唯一、示例 id 全局唯一、抖音 `music_id` 必填 / B 站必为 null、`music_used` 与上层音源一致。四端产物需逐字一致。

### 2.7 `check.js`

一条命令并行跑完并统一退出码：

| 步骤 | 内容 |
|---|---|
| 翻译引擎 | `test/core.test.js` |
| 数据层 | `test/db.test.js` |
| 业务层 | `test/service.test.js` |
| CRUD 契约 | `scripts/crud-check.js` |
| 语料溯源 | `scripts/attest.js`（`corpus/corpus*.txt`） |
| 语法 | `src/ scripts/ test/` 全量 `node --check` |

所有步骤都会跑完（旧实现 `steps.every()` 会短路，把后续问题藏起来）。任一失败置 `exitCode=1`。

---

## 3. 测试体系

| 测试 | 覆盖 |
|---|---|
| [core.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/core.test.js) | 翻译引擎固定用例、分词、句式、导出格式 |
| [variant.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/variant.test.js) | slot / sense / rel 是否真的影响选词；重点断言「绝不该出现的形态」 |
| [db.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/db.test.js) | 原子落盘、滚动备份、撤销、偏好白名单、历史上限、导出导入（计划 + 回滚） |
| [service.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/service.test.js) | 门禁、撤销槽位、导入暂存过期、登录失败锁定 |
| [music.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/music.test.js) | 链接形态、唯一性、平台字段策略、四端逐字一致 |
| [weapp.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/weapp.test.js) | 生成数据与源一致、15 条翻译两端输出一致、历史行为、主包体积、页面文件完整性 |
| [changelog.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/changelog.test.js) | 版本号一致、四端同源、公告初始不自动弹出 |
| [polish.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/polish.test.js) | 请求形状、输出清洗、护栏、失败回退（假 fetch，不联网） |
| [web-version-check.test.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/test/web-version-check.test.js) | 版本自检四条分支，防无限刷新 |

### CI

[.github/workflows/ci.yml](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/.github/workflows/ci.yml)：

```
npm ci → npm run lint → npm run typecheck → npm test
```

`scripts/check.js` 里的 CRUD 契约与语料溯源依赖本机语料与库状态，暂不进 CI，避免假红。

---

## 4. 内容生产管线（语料 → 条目）

```
harvest-*.js      抓取 B 站公开接口 → corpus/corpus-bili-*.txt + evidence/manifest-*.json
mine-corpus.js    按淋语特征打分出候选 → evidence/mined-*.json
（人工评审）
apply-curated.js  把审过的 curated-*.json 写入 lore-extraN.js（幂等）
attest.js         判定每条内容在语料里有据可依 → attest.txt
```

约定：

- `corpus/` 是判定唯一本地证据；`evidence/` 存采集快照（bvid、标题、UP、时间、评论数）。
- 收录三道闸：词条闸（逐字溯源或 `verify:` 来源）、名言闸（必须是淋化产物）、英雄闸（有淋语社群身份且挂有通过名言闸的条目）。
- 只有人物传配图，来源仅限百度图库 / 百科词条图 / B 站封面 / UP 头像；不使用 AI 图或占位图。
- `apply-curated.js` 幂等：去重基线排除自身，且本次结果少于现有文件时拒绝写入。

---

## 5. 打包与发布

### Windows 桌面

```bash
npm run dist
```

产物在 `release/`：`淋语翻译器 Setup <版本>.exe`（安装版）、`淋语翻译器 <版本>.exe`（绿色版）、解包目录。

`build.files` 是**白名单**，只打：

```
src/core/**  src/main/**  src/renderer/**  build/icon.png
node_modules/sql.js/package.json
node_modules/sql.js/dist/sql-wasm.js
node_modules/sql.js/dist/sql-wasm.wasm
node_modules/vue/dist/vue.global.prod.js
```

本机打包已知坑：

1. `winCodeSign` 下载超时：用 `ELECTRON_BUILDER_BINARIES_MIRROR=https://registry.npmmirror.com/-/binary/electron-builder-binaries/`。
2. 非管理员无法创建符号链接：手工把包解到 `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0\`。
3. `app.asar` 被占用：改用 `--config.directories.output=release/build-<版本>` 换干净目录。

### 安卓

```bash
npm run mobile:build
npx cap sync android
npx cap open android   # 或 npm run mobile:run
```

`www/` 是构建产物（已 gitignore），改 `src/` 后必须重建再 sync。

### Web

```bash
npm run web:build
node scripts/serve-web.js     # 本地 http://127.0.0.1:8788
node scripts/smoke-web.js     # 渲染冒烟 24 项
npm run web:verify            # 云端部署验证
```

### 小程序

微信开发者工具导入 `miniprogram/`，把 `project.config.json` 的 `appid` 从 `touristappid` 换成自己的。提审前：

```bash
npm run weapp:sync && npm run verify:weapp && npm run audit:weapp-content
```

### 发布

- 对外分发统一挂 Gitee 发行版附件（`scripts/gitee-release.js` / `_publish-*.mjs`），不要把二进制提交进 git 历史。
- Gitee 单文件上限 100MB；桌面 exe 超限时发布脚本会跳过并打日志。
- 发布前确认 Gitee 附件配额；清理历史附件需先经用户确认。

## 6. 版本升级 checklist

1. 改 `package.json.version` 与 `CHANGELOG.md` 顶部条目。
2. `npm run changelog:build`（版本不一致会直接失败）。
3. 内容有变动：确认 `lore.js` / `seed.json` / `deprecated.js`，必要时 `weapp:sync`。
4. `node scripts/check.js` + `npm test` 全绿。
5. 四端分别构建；桌面 `npm run dist`，安卓 rebuild + sync，Web `web:build`，小程序 `weapp:sync`。
6. 发布说明写入 `release/<版本>-notes.md`，附件挂 Gitee。
