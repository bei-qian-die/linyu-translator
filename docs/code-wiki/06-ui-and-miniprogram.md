# 06 · 界面层

## 1. 桌面 / 安卓 / Web 共用渲染层

文件：

- [index.html](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/renderer/index.html)（约 62KB，含模板）
- [app.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/renderer/app.js)（约 81KB，单文件 Vue 应用）
- [style.css](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/renderer/style.css)（约 48KB）
- `img/` 与 `img/thumb/`：人物原图与 WebP 缩略图（列表用缩略图，详情用原图，缩略图 404 自动回退原图）

### 1.1 技术形态

```js
const { createApp, ref, reactive, computed, onMounted, watch } = Vue;
createApp({ setup() { ...; return {...}; } }).mount('#app');
```

没有 SFC / 构建链，Vue 用 `vendor/vue.global.prod.js` 全局构建；模板直接写在 `index.html` 里。`app.js` 是单一大 `setup()`，按功能分块组织。

### 1.2 页面结构

顶部 tab（`tabs`）：

```
翻译 / 词库 / 句式 / 词卡 / 人物传 / 名言 / 音乐 / 历史
```

- 顶部统计条按当前视图实时切换计数。
- 列表统一 `PAGE_SIZE = 50` 分页。
- 搜索用 `matchRows(list, query, keys)`：任意字段包含关键词即命中。

### 1.3 主要状态块（`setup()` 内）

| 区块 | 关键状态 |
|---|---|
| 翻译 | `input / output / loading / previewing / isPreview / liveOn / trace / uncovered` |
| 消歧 / 润色 | `disamOn / polishOn / polishedFlag / polishing / polishEngine / zhipuKey / zhipuBase / zhipuModel / proxyUrl` |
| 主题 / 偏好 | `themeList / theme / historyLimit / showSettings` |
| 版本公告 | `changelogData / changelog / showChangelog`（只读，初始不弹） |
| 屏幕方向 | `orientSupported / orient / autoRotate`（桌面 `supported=false`，按钮不渲染） |
| 开发者模式 | `dev{unlocked,user,needsSetup,defaultPass,lockLeft} / loginForm / pwForm / devBusy` |
| 导入导出 / 备份 / 体检 | `io{...} / backups / check` |
| 撤销 | `toast.undo` + `doUndo()` |
| 五板块 | `words / rules / cards / heroes / quotes` 及各自搜索、表单、分页 |
| 音乐 | 平台/分组筛选、收藏、最近浏览、排序（按平台分组或归一化，不跨平台直接比数值） |

### 1.4 关键交互

- **实时预览**：300ms 防抖，`translate(text, 'preview')` 不写历史；用序号 `previewSeq` 丢弃过期响应。
- **正式翻译**：`translate(text)` → 写历史 → 可选 `polish(source, draft)` 润色。
- **环境判断**：三种形态都要认（占位 Proxy `__isStub`、真实 api 的布尔 `isCapacitor`、Electron 两者皆无）。
- **开发者模式**：登录后可见 trace / uncovered，进入可编辑态；关窗即锁。
- **撤销删除**：toast 里保留撤销入口，超时（60s）后失效。
- **导入**：选择文件 → 显示 plan（add/update/skip）→ 选策略 → 应用。
- **备份**：列出 bak1/bak2/before-restore，可恢复。
- **主题**：纯白 / 粉紫 / 黑三套，存 settings。
- **打开外链**：桌面 `shell.openExternal`，安卓 Capacitor Browser，Web 新标签。

### 1.5 脚本加载顺序

`index.html` 通过一系列 `<script src>` 保证依赖顺序，典型为：

```
vendor/vue.global.prod.js
vendor/sql-wasm.js
vendor/scrypt.js
seed-data.js（window.__SEED_DATA）
core/tokenizer.js → core/variant.js → core/translator.js
core/lore*.js（window.LORE_DATA）
core/db.js
core/auth.js → core/service.js
core/music.js / core/changelog.js
mobile/fsAdapter.js → mobile/scrypt.js → mobile/api.js → mobile/entry.js
（Web 版替换为 web/idbAdapter.js → web/webEntry.js → web/patch-app.js）
app.js
```

`src/renderer/core/`、`src/renderer/mobile/`、`src/renderer/vendor/`、`seed-data.js` 是 `prepare-desktop.mjs` 生成的产物，不要手改。

---

## 2. 微信小程序

目录：[miniprogram/](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/miniprogram)

原生 WXML/WXSS/JS，无构建链；`core/` 与 `data/` 是 `npm run weapp:sync` 生成产物。

### 2.1 应用配置

[app.json](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/miniprogram/app.json)：

- 主包页面：`pages/index`（翻译）、`pages/lexicon`（词库）、`pages/music`（音乐）、`pages/history`（历史）、`pages/about`（关于）
- 分包 `pkg-hero`：`pages/hero/hero`、`pages/browse/browse`
- 自定义 tabBar（`custom-tab-bar/`），5 项已达微信上限
- `preloadRule`：进入词库页时预下载 `hero` 分包
- 全局组件：`nav-bar`、`empty-state`、`list-foot`

[app.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/miniprogram/app.js)：

- `globalData`：version、theme、live、polish、disambiguate、cloudReady、historyLimit、counts
- `onLaunch`：读偏好 → `applyChrome()` → `initCloud()`
- 云开发：`CLOUD_ENV` 配置后 `wx.cloud.init`；未配置则纯本地
- 全局错误：`onError / onUnhandledRejection` → `wx.getRealtimeLogManager`
- `onHide`：`flushHistory()` 强制落盘
- 主题 / 实时翻译 / 润色 / 消歧 / 历史条数 / 清空本地数据

### 2.2 服务层 `services/`

| 文件 | 职责 |
|---|---|
| `content.js` | 解码列式 seed（`__col` / `__sst`），提供词库/句式查询与 `translateText`；只加载翻译最小数据集 |
| `lore.js` | 词卡/名言/人物聚合（词库页/人物页按需 `require`，避免首屏解析 1MB+） |
| `history.js` | 历史：内存缓存 + 异步写 + 300ms 节流，`flush()` 供 `onHide` |
| `prefs.js` | 偏好与主题、`applyChrome` |
| `perf.js` | 翻译耗时采样（关于页用，不加载 seed） |
| `sec.js` | UGC 内容安全：本地词表兜底 + 预留远端探测 |
| `sensitive-words.js` | 零网络运行时拦截词表 |

### 2.3 工具 `utils/`

| 文件 | 职责 |
|---|---|
| `pageBase.js` | `syncChrome`：主题 / 导航 / 自定义 tabBar 统一应用 |
| `ui.js` | `toast / confirm / copy / chromeMetrics`；识别剪贴板 errno 112 弹手动复制面板 |
| `format.js` | `clip / utf8Bytes` |
| `pager.js` | 分页 |
| `copySheet.js` + `templates/copy-sheet.wxml` | 手动复制面板 |

### 2.4 页面能力

- **翻译页**：最长 500 字、300ms 防抖实时预览、复制、分享带原文（UTF-8 限 300 字节，超出提示）、历史写入。
- **词库页**：五板块只读浏览；词卡/名言/人物 tab 直接 `navigateTo` 进分包。
- **音乐页**：站内只读，打开原页改为「复制链接」（微信不允许跳站外）。
- **人物详情**：分包页；外部链接同样复制。
- **主题**：纯白 / 粉紫 / 黑，导航栏与 tabBar 同步变色。
- **刻意不做**：开发者登录与 CRUD、导入导出、人物图上传、TTS、云同步、广告。

### 2.5 包体约束

- 微信主包 2MB 硬上限（按 gzip 后计），主包只放翻译与检索；`pkg-hero` 放浏览类内容与全部人物图。
- `data/seed.js` 用列式编码 + 字符串表（`_sst.js`）压体积；分包有独立字符串表，两张表不可混用。
- `npm run weapp:size` 与 `test/weapp.test.js` 有体积门禁。

## 3. 修改注意

- 改渲染层：桌面与安卓共用，任何 `window.api` 调用都要考虑三种环境形态。
- 新增 tab：桌面 `tabs` 数组 + 模板；小程序 tabBar 已满 5 项，新功能只能做成页内次级筛选。
- 改小程序：先改 `src/core` / `seed.json` / `lore*.js`，再 `npm run weapp:sync`；禁止手改 `miniprogram/core` 与 `miniprogram/data`。
