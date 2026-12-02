# 05 · 平台宿主适配层

四端共享 `src/core/`，本文件只描述「平台特有的那一半」。

| 宿主 | 目录 | 核心职责 |
|---|---|---|
| Electron 桌面 | `src/main/` | 窗口、IPC、文件对话框、media 目录、日志、窗口几何 |
| Capacitor 安卓 | `src/mobile/` | WebView 入口、`window.api` 本地实现、文件/分享/方向、scrypt |
| Web 静态站 | `src/web/` | IndexedDB 持久化、Web 入口、云同步、版本自检 |
| 服务端 | `server/`、`linyu-server/` | LLM 润色代理（多部署形态） |

---

## 1. 桌面 Electron

### 1.1 [main.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/main/main.js)

启动链：

```
app.requestSingleInstanceLock()   // 只允许单实例，避免两个进程互相整库覆盖
app.whenReady()
  → initStore()
      logDir = userData/logs
      读 src/core/seed.json
      createDb({ filePath: userData/linyu.db, seed, lore, onPersistError })
      createAuth(...).ensureInit()
      upgradeContent(s)            // content.version 变化时 upgradeSeed
      createService({ ..., polish: makePolish() })
  → registerIpc()
  → createWindow()
  → store.recoveryInfo() 非空则弹恢复提示
```

关键职责：

| 功能 | 实现 |
|---|---|
| 日志 | `logLine / logError`，写 `userData/logs/app.log`，超过 512KB 轮转为 `.1` |
| 人物图 | `userData/media`；库里只存 `media:<随机名>`；`collectMedia/restoreMedia` 导入导出 |
| 窗口几何 | `savedBounds()` 校验坐标是否在屏幕内；resize/move 防抖 800ms 落盘；关闭时 `svc.lockDev()` |
| 安全 | `contextIsolation: true`、`nodeIntegration: false`；`will-navigate` 拦截；`openExternal` 只允许 http/https |
| 密码重置 | `--reset-dev-password` 启动参数 |
| LLM 润色 | `readPolishConfig()` + `buildPolishClient()`：Ollama / 智谱 / 代理；`probePolish()` 供设置页测试连接 |

### 1.2 [preload.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/main/preload.js)

通过 `contextBridge.exposeInMainWorld('api', {...})` 暴露渲染层 API，全部映射到 `ipcRenderer.invoke`。IPC 通道命名：

| 前缀 | 通道 |
|---|---|
| `ly:translate` / `ly:polish` / `ly:polish:probe` | 翻译与润色 |
| `ly:auth:*` | status / login / logout / changePassword |
| `ly:meta` | 版本与默认账号 |
| `ly:words:*` / `ly:rules:*` / `ly:cards:*` / `ly:quotes:*` / `ly:heroes:*` | 五板块 list/add/update/delete |
| `ly:undo:*` | delete / state |
| `ly:data:*` | syncSeed / inspect / cleanHeroWords / export / pickImport / replan / applyImport / cancelImport |
| `ly:backups:*` | list / restore / restoreBefore |
| `ly:history:*` / `ly:prefs:*` | 历史与偏好 |
| `ly:music:*` | favs / toggleFav / seen / markSeen |
| `ly:media:*` / `ly:logs:open` / `ly:openExternal` | 桌面独有 |

`wrap(fn)` 把异常转成 `{ ok:false, error }`，成功转成 `{ ok:true, data }`。

桌面还提供与移动端**同名的空实现**（`orientationState` 等），让渲染层不用到处判平台。

---

## 2. 安卓 Capacitor

### 2.1 [entry.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/mobile/entry.js)

WebView 初始化顺序：

1. **桌面守卫**：若检测到 preload 已挂真 `window.api`（非 stub、非 thenable），直接返回，不覆盖 IPC。
2. **占位 `window.api`**：用 `Proxy` 让所有调用返回 pending Promise，DB 就绪后 `__replaceApi(realApi)` 统一 resolve。`appendLog / onIoChange / onUndoChange` 等注册类调用直接返回空函数。
3. 选择 `fsAdapter`：Capacitor → `linyuFsAdapter.makeCapacitor()`；否则 sessionStorage 兜底。
4. 等待 `initSqlJs`。
5. 读 seed：优先内联 `window.__SEED_DATA`（`seed-data.js`），否则 `fetch('seed.json')`。
6. `createDb()` → 按 `content.version` + `content.hash` 调 `upgradeSeed()`。
7. `createAuth().ensureInit()`。
8. `createApi()` 生成真实 `window.api`，派发 `linyu-ready` / `linyu-db-ready`。
9. 把 `console.error/warn`、`window.error`、`unhandledrejection` 透到 `api.appendLog`。

### 2.2 [api.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/mobile/api.js)

`createApi({ db, auth, lore, translator, version })`：与桌面 preload **一一对位**的 `window.api`。

- 业务规则全部转调 `window.LINYU_SERVICE.createService`，本文件只留 Capacitor 部分。
- `safe(fn)` 把所有结果包成 `{ ok, data|error }`。
- `pickFile()`：隐藏 `<input type="file">` + 30s 超时兜底；用于导入。
- 平台插件：`Filesystem`（导入导出/媒体）、`Share`（分享）、`Browser`（打开外链）、`ScreenOrientation`（横竖屏）。
- 润色来源三种：智谱直连、云端代理、**内置 WorkBuddy 云通道**（免 Key，`cloudPolish()`，15s 超时，结果缓存 `linyu.polish.cache.v1`）。
- `nativeFetch()`：Capacitor 原生 HTTP 通道绕开 CORS（浏览器没有该插件则退回 fetch）。

### 2.3 [fsAdapter.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/mobile/fsAdapter.js)

统一文件系统接口，`db.js` 只调用这些原子操作：

```
exists / read / write / unlink / rename / copy / readdir / stat / mkdirp
+ 同步变体（仅 Node）
+ dirOf / basenameOf
```

两种后端：

| 后端 | 说明 |
|---|---|
| `makeNode()` | Electron 主进程；`node:fs` + `node:path`；写用 `.tmp` + rename 原子替换 |
| `makeCapacitor()` | Android WebView；`@capacitor/filesystem`，`Directory.Data`；无 rename，用 read+write+unlink；同步方法直接 throw |

第三/四种后端由 Web / 浏览器入口注入：

- `src/web/idbAdapter.js`（IndexedDB）
- `entry.js` / `webEntry.js` 内的 sessionStorage 兜底

### 2.4 [scrypt.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/mobile/scrypt.js)

UMD：
- Node 分支：`crypto.scryptSync(pw, salt, 64).toString('hex')`
- 浏览器分支：`scrypt-js` 的 `scrypt.syncScrypt(toUtf8(pw), toUtf8(salt), 16384, 8, 1, 64)` 后转 hex

两端输出格式一致，`auth.js` 不关心跑在哪。

---

## 3. Web 静态站

### 3.1 [webEntry.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/webEntry.js)

与 `entry.js` 同构，差异：

1. 选择 `fsAdapter`：`linyuIdbAdapter` 优先，probe 失败降级 sessionStorage。
2. `window.__IS_WEB = true`。
3. 音乐用户态改走 `localStorage`（`linyu.music.favs` / `linyu.music.seen`），DB 未就绪时也能直接读写。
4. 占位 Proxy 里 `setPref/getPrefs` 直接写 `localStorage`（键前缀 `linyu.pref.`），不依赖库初始化。
5. 持久化探测失败时加 `body.persistence-fallback` 并显示提示条。
6. DOMContentLoaded 后才启动初始化（等待脚本按序加载）。

### 3.2 [idbAdapter.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/idbAdapter.js)

- DB 名 `linyu-fs`，Object Store `fs-blobs`（单 store，key = 路径）。
- 整库 `linyu.db` 存为一个 Blob key，与 `db.js`「内存库 + 整库落盘」模型吻合。
- `media/` 下文件也存同一 store。
- 提供 `probe()` 验证读写；无同步 API（同步方法 throw）。

### 3.3 [patch-app.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/patch-app.js)

渲染层 Web 适配：

- hash 路由
- `?t=` 分享链接
- 主题跟随系统
- `/` 键聚焦搜索

### 3.4 [cloudSync.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/cloudSync.js)

WorkBuddy Cloud SDK 接入：

- 初始化（endpoint / oauthRelayBaseUrl / publishableKey）
- 手机号验证码 / 微信网页授权登录
- 云端词库（公开读 + 属主写）、历史与设置（用户私有）
- 云端角色是「跨设备持久化 + 备份」，本地 SQLite/IndexedDB 仍是工作库

### 3.5 [versionCheck.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/versionCheck.js)

解决「发布后手机浏览器缓存旧 HTML/JS」：

- 构建时资源 URL 带 `?v=<buildTag>`，`<html data-build>` 写入指纹。
- 拉 `version.json` 比对；不一致则带 `_v` 参数重载一次，`sessionStorage` 按目标版本去重防死循环。

### 3.6 其他

- [mobileUI.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/web/mobileUI.js)：移动 Web 适配。
- `web.css / mobile.css / cloud.css`：Web 专属样式。
- 产物目录 `www-web/`（`npm run web:build` 生成，零构建依赖可直接打开）。

---

## 4. 微信小程序

见 [06-ui-and-miniprogram.md](./06-ui-and-miniprogram.md)。

---

## 5. 服务端润色代理

Web / 小程序没有本地模型，把「规则引擎草稿」发给代理，由代理调用大模型润色后回传 `{ text }`。**API Key 只在服务端。**

| 形态 | 文件 | 说明 |
|---|---|---|
| 零依赖 Node | [server/polish-proxy.cjs](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/server/polish-proxy.cjs) | `POST /polish {source,draft}`、`GET /healthz`；支持 OpenAI 兼容 / Ollama |
| 提示词真源 | [server/prompt.mjs](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/server/prompt.mjs) | 与各部署共用同一份提示词与护栏 |
| Vercel 函数 | `server/api/polish.mjs` | Serverless 部署 |
| Cloudflare Worker | `server/cloudflare/worker.js` | `wrangler` 部署 |
| Web 一体化 | [linyu-server/index.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/linyu-server/index.js) | 同时托管 `public/`（www-web 同步产物）与 `POST /polish`，智谱 Key 只在该进程 |

环境变量（零依赖版）：`PORT / LLM_API_KIND / LLM_API_BASE / LLM_API_KEY / LLM_MODEL / LLM_TIMEOUT_MS`。

## 6. 宿主层修改原则

- 新增业务能力：先改 `src/core/service.js`，再在各宿主加转发；不要在 `main.js` / `api.js` 各写一份规则。
- 新增持久化后端：实现 `fsAdapter` 同款接口即可，`db.js` 不需要改动。
- 桌面 IPC 通道新增后，记得同步 `preload.js` 与移动 `api.js`（方法同名同语义）。
