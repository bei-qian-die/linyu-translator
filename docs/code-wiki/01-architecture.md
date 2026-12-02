# 01 · 整体架构

## 1. 设计目标

同一个翻译引擎和同一份内容语料，交付到四个宿主环境；**业务规则只写一份**，每端只补平台特有的一半。

| 端 | 宿主 | 入口 | 持久化落点 |
|---|---|---|---|
| 桌面 | Electron 33（Chromium 130） | `src/main/main.js` + `src/renderer/index.html` | `%APPDATA%\linyu-translator\linyu.db`（Node fs + sql.js） |
| 安卓 | Capacitor 6 WebView | `src/mobile/entry.js` | App 私有目录 `linyu.db`（@capacitor/filesystem） |
| Web | 纯静态站（零服务端也可用） | `src/web/webEntry.js` | IndexedDB（`linyu-fs/fs-blobs`），失败降级 sessionStorage |
| 微信小程序 | 原生 WXML/WXSS/JS，无构建链 | `miniprogram/app.js` | `wx.storage` |

> 桌面与安卓共用同一份渲染层 `src/renderer/`（Vue 3），只是 `window.api` 的来源不同：桌面来自 preload 的 IPC，安卓来自 `src/mobile/api.js` 的本地实现。

## 2. 分层视图

```
┌──────────────────────────────────────────────────────────────┐
│ 渲染 / 页面层                                                 │
│  src/renderer/(index.html + app.js + style.css)  ← 桌面 / 安卓 / Web │
│  miniprogram/(pages + components + services)     ← 微信小程序   │
└───────────────▲──────────────────────────────▲───────────────┘
                │ window.api.*                  │ require()
┌───────────────┴──────────────┐  ┌────────────┴───────────────┐
│ 宿主适配层                   │  │ 小程序服务层 services/*     │
│  src/main/(main+preload)     │  │ content / lore / history    │
│  src/mobile/(entry+api+fs)   │  │ prefs / sec / musicFav ...  │
│  src/web/(webEntry+idb+...)  │  └────────────┬───────────────┘
└───────────────▲──────────────┘               │
                │ 统一调用                     │ 直接 require
┌───────────────┴──────────────────────────────┴───────────────┐
│ 平台无关业务层  src/core/service.js                           │
│ 开发者门禁 / 登录锁定 / 撤销槽位 / 导入暂存 / 五板块 CRUD     │
└───────────────▲──────────────────────────────────────────────┘
                │
┌───────────────┴──────────────────────────────────────────────┐
│ 核心能力层 src/core/                                          │
│  translator + tokenizer + variant   翻译链路                  │
│  db.js (sql.js)                    数据与持久化               │
│  auth.js                          开发者账号                 │
│  llm-polish.js                    LLM 润色后处理              │
│  lore.js + lore-extraN.js          词卡/名言/人物内容         │
│  seed.json                         词库 + 句式               │
│  music.js / music-douyin.json      音乐板块静态数据           │
│  changelog.js / deprecated.js      版本公告 / 废弃条目        │
└──────────────────────────────────────────────────────────────┘
```

## 3. 目录职责

```
src/
├── core/            纯逻辑，四端共用（Node 走 require，浏览器/小程序走 window 全局）
├── main/            Electron 主进程：IPC 转发 + 平台能力（对话框、media、日志、窗口）
├── mobile/          Capacitor WebView：fsAdapter / scrypt / api / entry
├── web/             第四端适配：IndexedDB、Web 入口、云同步、版本自检、样式补丁
├── renderer/        Vue 3 界面（桌面 / 安卓 / Web 共用）
└── core/dist/       core 的 .d.ts 类型声明产物
miniprogram/         微信小程序（core/ 与 data/ 是生成物，禁止手改）
server/              润色代理：Node 零依赖版 / Vercel 函数 / Cloudflare Worker
linyu-server/        Web 一体化服务（静态站 + /polish）
scripts/             构建、采集、校验、发布脚本（工具脚本，多数为一次性）
test/                Node 原生断言测试
docs/                版本报告与本 Code Wiki
corpus/ evidence/    语料与采集证据（内容溯源用）
```

## 4. 关键约定

### 4.1 双端导出（UMD 风格）

`src/core/*.js` 每个文件末尾都写成：

```js
if (typeof module === 'object' && module.exports) module.exports = { ... };
else if (typeof window !== 'undefined') window.LINYU_XXX = { ... };
```

- 桌面主进程 / Node 测试走 `require()`。
- 浏览器 / Capacitor / Web 走 `<script>` 注入的 `window.*` 全局。
- 小程序走 `require()`，由构建脚本复制到 `miniprogram/core/`。

### 4.2 成功返回数据，失败一律 throw

`service.js` 的接口约定：成功返回数据，失败 `throw Error`。宿主层负责包装成统一形状：

- 桌面：`main.js` 的 `wrap()` → `{ ok: true, data }` / `{ ok: false, error }`
- 移动 / Web：`api.js` 的 `safe()` → 同样的 `{ ok, data|error }`

渲染层因此不需要判断自己跑在哪一端。

### 4.3 内容版本迁移

每个版本首次启动都会做一次内容迁移（`db.upgradeSeed()`）：只补缺失内容、只删废弃名单、只回填空字段，不覆盖用户改过的行。桌面用版本号触发，移动 / Web 额外用 `content.hash`（构建指纹）触发。

## 5. 核心数据流

### 5.1 翻译

```
用户输入
  → window.api.translate(text[, 'preview'])
  → service.translate()
      ├─ db.getWords() / db.getRules()
      ├─ translator.translateText({ words, rules, disambiguate, trace })
      │     ├─ compileRules()  句式正则按内容签名缓存编译
      │     ├─ buildTokenizer() 最大正向匹配分词（按内容签名缓存）
      │     ├─ applyRules()    句式按声明顺序串行套用
      │     ├─ wordPass()      查 Map<zh, linyu> 或语境选变体
      │     └─ 语气后缀（噜/惹/厚/♥）
      ├─ （非 preview）db.addHistory(src, dst)
      └─ 返回 { dst, preview, trace, uncovered }
  → 可选：window.api.polish(source, draft) → service.polishDraft()
      └─ llm-polish 客户端（Ollama / 智谱 / 代理 / 内置云通道）
```

### 5.2 启动初始化

桌面：

```
app.whenReady()
  → initStore(): 读 seed.json → createDb()
  → createAuth(ensureInit)
  → upgradeContent()（content.version 变化时 upgradeSeed）
  → createService({ db, auth, translator, polish })
  → registerIpc() + createWindow()
```

移动 / Web：

```
占位 window.api Proxy（排队所有调用）
  → 选择 fsAdapter（Capacitor / IndexedDB / sessionStorage）
  → 等待 sql.js → createDb()
  → 按 content.version + content.hash 迁移内容
  → createAuth + createApi() 替换占位
  → 派发 linyu-ready / linyu-db-ready
```

### 5.3 内容构建链路

```
CHANGELOG.md ──build-changelog.mjs──→ src/core/changelog.js + miniprogram/data/changelog.js
music-douyin.json ──build-music.mjs──→ src/core/music.js + miniprogram/data/music.js
seed.json + lore*.js ──build-weapp-data.mjs──→ miniprogram/data/*.js（列式编码压包）
src/renderer + src/core + src/mobile ──build-mobile.mjs──→ www/
同上 + src/web ──build-web.mjs──→ www-web/
```

## 6. 相关文件

- 应用入口：[main.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/main/main.js)
- 渲染层入口：[app.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/renderer/app.js)
- 业务层：[service.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/service.js)
- 数据层：[db.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/db.js)
- 翻译器：[translator.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/translator.js)
