# 04 · 业务层与开发者认证

两份文件都在 `src/core/`，四端共用：

- [service.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/service.js)
- [auth.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/auth.js)
- scrypt 实现：[src/mobile/scrypt.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/mobile/scrypt.js)

---

## 1. `service.js · createService(deps)`

### 依赖

```js
createService({
  db,          // createDb() 返回的库
  auth,        // createAuth() 返回的认证
  translator,  // { translateText }
  version,     // 应用版本号
  config,      // 阈值覆盖（可选）
  polish,      // 可选：async (source, draft) => text
})
```

### 默认阈值（可用 `config` 覆盖）

| 常量 | 默认 | 含义 |
|---|---|---|
| `traceLimit` | 240 | 返回给开发者模式的命中 trace 上限 |
| `undoWindowMs` | 60000 | 删除后可撤销的时间窗 |
| `importStaleMs` | 10 分钟 | 导入暂存过期时间 |
| `attemptLimit` | 5 | 登录失败次数上限 |
| `lockMs` | 30000 | 达到上限后的锁定时长 |

### 内部状态

`devUnlocked`、`fails`、`lockUntil`、`pendingUndo`、`pendingImport`，以及撤销/IO 两组监听器。

### 开发者门禁

- `devOnly()`：未解锁抛 `DEV_GATE`（"请先在「设置 → 开发者模式」中登录开发者账号"）。
- 所有写操作（CRUD、改密码、同步内容、恢复备份、清历史、应用导入）都先过 `devOnly()`。
- `lockDev()`：桌面关窗 / 移动退后台时锁回开发者模式并清撤销槽位。

### 登录锁定

```
login(user, pass)
  ├─ 现在 < lockUntil → 抛「尝试过于频繁…」
  ├─ auth.verify 失败 → fails++；达到 5 次锁 30s，否则提示剩余次数
  └─ 成功 → 清零、devUnlocked = true、返回 authStatus()
```

### 接口清单

**状态 / 认证**

| 方法 | 说明 |
|---|---|
| `isDevUnlocked()` | 是否已解锁 |
| `authStatus()` | `{ unlocked, user, needsSetup, defaultPass, lockLeft }` |
| `meta()` | `{ defaultUser, defaultPassword, version, historyLimit }` |
| `login(user, pass)` / `logout()` / `changePassword(old, next)` | 认证 |

**翻译**

| 方法 | 说明 |
|---|---|
| `translate(text, mode)` | 截断到 5000 字；`mode==='preview'` 不写历史；开发者模式才回传 trace/uncovered；`disambiguate` 读偏好 |
| `polishDraft(source, draft)` | 异步；无 `polish` 注入或异常都回退草稿，返回 `{ polished, text, available, error? }` |

**五板块**

`crud` 对象，按 `SECTIONS` 生成：

```js
service.crud.words.list() / add(row) / update(id,row) / remove(id)
// 同理 rules / cards / quotes / heroes
```

删除成功会把 `undo` 放进撤销槽位并通知监听器。

**撤销**

| 方法 | 说明 |
|---|---|
| `undoDelete()` | 超时/无槽位抛错；成功调 `db.undoDelete(slot)` |
| `undoState()` | `{ available, label }` |
| `rememberUndo(undo)` / `clearUndo()` | 手动管理槽位 |
| `onUndoChange(cb)` | 订阅状态，返回取消函数 |

**导入导出**

| 方法 | 说明 |
|---|---|
| `exportPayload({ includeMedia, collectMedia })` | 生成导出 payload，可收集媒体 |
| `stashImport(payload, file)` | 暂存待导入文件 |
| `peekImport()` | 查看暂存（供桌面先写 media） |
| `planImport(payload, strategy)` / `replanImport(strategy)` | 生成导入计划 |
| `applyImport(strategy)` / `cancelImport()` | 应用 / 取消 |
| `onIoChange(cb)` | 暂存状态变化订阅 |

**数据维护 / 偏好 / 历史 / 音乐**

| 方法 | 说明 |
|---|---|
| `syncSeed()` / `inspect()` / `cleanHeroWords(list)` | 内容维护 |
| `listBackups()` / `restoreBackup(name)` / `restoreBefore()` | 备份 |
| `listHistory()` / `clearHistory()` | 历史 |
| `getPrefs()` / `setPref(k,v)` / `readPref(k,fallback)` / `writePref(k,v)` | 偏好（`readPref` 会尝试 JSON 解析） |
| `getMusicFavs()` / `toggleMusicFav(id,platform)` / `getMusicSeen()` / `markMusicSeen(id)` | 音乐用户态 |

### 为什么集中在这一份

桌面 `main.js` 与移动 `api.js` 以前各写一份门禁、锁定、撤销、导入暂存，加接口要改两处且容易漏。现在这些规则只在 `service.js`，宿主只保留平台能力：

- 桌面：文件对话框、`userData/media`、日志文件、窗口几何、外部链接。
- 移动：Capacitor 文件选择/分享/屏幕方向、内存日志缓冲。
- Web：IndexedDB、浏览器生命周期、`localStorage` 偏好与音乐用户态。

---

## 2. `auth.js · createAuth({ getSetting, setSetting })`

本地开发者账号，不接后端。**这不是安全边界，是防误改门禁**——拿到 `linyu.db` 的人本就能改数据，密码只是给界面操作多一道确认。

### 默认凭据

```js
DEFAULT_USER = 'linyu'
DEFAULT_PASSWORD = 'linyu130'
```

存于 `settings` 表：`dev_user` / `dev_salt` / `dev_hash`。密码用 scrypt 加盐哈希，输出 64 字节 hex。

### scrypt 可替换实现

```js
const scryptImpl = (typeof linyuScrypt !== 'undefined' && linyuScrypt)
  ? linyuScrypt
  : (typeof require === 'function' ? require('../mobile/scrypt') : null);
```

- Electron 主进程 / Node 测试 → `mobile/scrypt.js` 的 Node 分支（`crypto.scryptSync`）。
- 浏览器 / Capacitor → `scrypt-js` 的 UMD 全局 `scrypt.syncScrypt`，参数 `N=16384, r=8, p=1, dkLen=64`。

### 方法

| 方法 | 说明 |
|---|---|
| `ensureInit()` | 首次启动写入默认账号；已有 `dev_hash` 则跳过 |
| `status()` | `{ user, initialized }` |
| `verify(user, pass)` | 常量时间比较用户名与哈希（`safeEqual`） |
| `usesDefaultPassword()` | 当前哈希是否仍等于默认密码哈希（界面据此显示/隐藏默认密码提示） |
| `changePassword(old, next)` | 旧密码校验；新密码至少 6 位；换新盐重算哈希 |
| `resetToDefault()` | 重置为默认账号（桌面 `--reset-dev-password` 使用） |
| 常量 | `DEFAULT_USER` / `DEFAULT_PASSWORD` |

### 忘记密码

- 桌面：`淋语翻译器.exe --reset-dev-password` 只重置密码，不动词库。
- 其他端：清掉库文件（桌面 `%APPDATA%\linyu-translator\linyu.db`）重新走首次初始化。

---

## 3. 调用关系

```
main.js / mobile/api.js
   └─ createService({ db, auth, translator, polish })
         ├─ auth.*        认证
         ├─ db.*          数据
         └─ translator.*  翻译
```

渲染层 / 小程序只看到 `window.api.*`（宿主包装后的 `{ ok, data|error }`），不直接接触 `service`。

## 4. 修改注意

- `service.js` 是双端共用逻辑唯一的保护网，改动必须跑 `node test/service.test.js`。
- 新增业务接口时：先加 `service`，再在 `main.js` / `mobile/api.js` / `webEntry`（必要时）各加一层转发，不要在宿主里重写规则。
- `auth.js` 改动需同时验证 Node 与浏览器两条 scrypt 分支。
