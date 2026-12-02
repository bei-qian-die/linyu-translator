# 03 · 数据层

核心文件：[db.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/db.js)（约 1500 行，含建表、播种、迁移、CRUD、备份、导入导出）。

数据来源：

- [seed.json](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/seed.json)：词库 + 句式（当前 4601 词 / 1108 句式）。
- [lore.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/lore.js) + `lore-extra3..28.js`：词卡 / 名言 / 人物传。
- [music.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/music.js)：音乐板块静态数据（**不入库**）。
- [changelog.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/changelog.js)：版本公告（生成物）。
- [deprecated.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/deprecated.js)：已确认要剔除的内置条目名单。

---

## 1. 数据库表结构

sql.js 是「整库读入内存 → 修改 → 整库落盘」模型。表定义见 `db.js` 顶部 `SCHEMA`：

| 表 | 关键字段 | 说明 |
|---|---|---|
| `words` | `zh`(UNIQUE) · `linyu` · `alias` · `sense` · `source` · `pop` · `rel`(JSON) · `slot` | 词库 |
| `rules` | `pattern`(UNIQUE) · `template` · `note` · `scene` · `examples` · `src` | 句式（顺序即优先级） |
| `history` | `src` · `dst` · `created_at` | 翻译历史 |
| `cards` | `term`(UNIQUE) · `type` · `meaning` · `example` · `source` · `hero` · `aliases`(JSON) · `detail` · `rel`(JSON) | 词卡 |
| `quotes` | `body` · `author` · `hero` · `src` · `scene` · `rel`(JSON) | 名言 |
| `heroes` | `name`(UNIQUE) · `alias` · `rank` · `intro` · `baike` · `tags`(JSON) · `works`(JSON) · `words`(JSON) · `img` · `grp` · `links`(JSON) | 人物传 |
| `settings` | `k`(PK) · `v` | 键值：开发者凭据、内容版本、偏好 |
| `deleted` | `kind` · `key`(复合 PK) | 记录被删内置条目，防止重新播种加回 |
| `music_favs` | `id`(PK) · `platform` · `created_at` | 音乐收藏（用户态） |
| `music_seen` | `id`(PK) · `seen_at` | 音乐最近浏览（用户态） |

偏好白名单 `PREF_KEYS`：`win.bounds / win.maximized / last.view / history.limit / ui.theme / ui.live / ...`。**开发者账号凭据也在 `settings`，因此渲染层只能通过白名单读写偏好。**

`history.limit` 默认 200，`clampLimit()` 限制在 50–2000。

---

## 2. 启动与可靠性

### `createDb({ filePath, seed, lore, onPersistError, version }) → Promise<api>`

1. `initSqlJs(sqlJsOptions())`：浏览器端按 `<script src*="sql-wasm.js">` 定位 wasm；分享链接部署会自动给 wasm URL 补 `sharecode`（否则平台返回 403 HTML）。Node 端不传配置，交给 sql.js 用 `__dirname`。
2. 读库前**滚动备份**：`linyu.db.bak1` → `bak2`，再把当前文件复制成 `bak1`。顺序是「先确认当前文件可用，再滚动」，避免坏文件覆盖唯一好备份。
3. 当前库读不通：
   - 把原件复制成 `linyu.db.broken-<时间戳>` 隔离；
   - 依次尝试 `bak1`、`bak2`；
   - 都失败则新建空库，并通过 `recoveryInfo()` 把现场交给宿主提示用户。
4. `CREATE TABLE IF NOT EXISTS` + `ensureColumns()`：老库缺列时逐列 `ALTER TABLE`，补列失败（已存在）静默忽略。
5. 首次启动 / 空表时播种：`seedIfFresh()` → `seedWordsRules()` + `seedLore()`。
6. 返回 `api` 对象（见下）。

### 落盘 `persist()`

- 写操作后把 `db.export()` 写成 `Uint8Array`。
- Node 适配器用「写 `.tmp` → rename」原子替换；rename 失败（被索引器占用）退化为直接写。
- 通过 `_enqueuePersist()` 串行化，避免并发写。

---

## 3. 内容播种与升级

| 方法 | 行为 |
|---|---|
| `seedIfFresh()` | 仅当 `words` / `rules` 为空时播种，避免覆盖老库 |
| `topUpFromSeed()` | 把 seed / lore 中**库里不存在**的条目补进去；已存在的按主键跳过 |
| `syncFromSeed()` | 开发者手动触发 `topUpFromSeed()` |
| `upgradeSeed()` | 版本升级的一次性迁移，见下 |

### `upgradeSeed()` 的顺序

1. `drop()`：按 `deprecated.js` 与 `lore.pruned` 精确删除废弃条目。
2. `backfillHeroImg()`：只给内置人物补 `img` 为空的行。
3. `backfillHeroGroup()`：只把「库里是 real、seed 明确是 game/up」的内置人物改分组。
4. `backfillHero()`：按 `lore.inferCardHero / inferQuoteHero` 回填词卡/名言的 `hero`，只动空值或指向不存在英雄的行。
5. `backfillWordMeta()`：内置词条做**加法**——合并 alias / slot，`sense/source/pop` 仅在空时填，绝不覆盖用户改动。
6. `backfillCardType()`：把中文类型（俚语梗/网络梗/语气词/歌词典故）收敛成 `slang/meme/particle/lyric`。
7. `topUpFromSeed()`：补新增内容。
8. `reorderRules(ruleOrder)`：按 seed 顺序重排句式——新句式只会追加到末尾，而句式按 id 顺序取第一个命中，不重排会导致旧句式继续抢命中。

返回 `{ ok, removed, added, patched }`。

### 主键变更防回魂

`rememberDeletion(kind, key)` 把删除记录写进 `deleted` 表；`noteKeyChange()` 在改内置条目主键时把旧键记进去，避免下次空表播种又把它加回来。

---

## 4. 五板块 CRUD

返回对象上的方法：

| 板块 | 查询 | 新增 | 更新 | 删除 |
|---|---|---|---|---|
| 词库 | `getWords()` | `addWord(w)` | `updateWord(id,w)` | `deleteWord(id)` |
| 句式 | `getRules()` | `addRule(r)` | `updateRule(id,r)` | `deleteRule(id)` |
| 词卡 | `getCards()` | `addCard(c)` | `updateCard(id,c)` | `deleteCard(id)` |
| 名言 | `getQuotes()` | `addQuote(q)` | `updateQuote(id,q)` | `deleteQuote(id)` |
| 人物 | `getHeroes()` | `addHero(h)` | `updateHero(id,h)` | `deleteHero(id)` |

- 失败统一返回 `{ error }`（由 `service.ok()` 转成异常）。
- 删除前 `snapshot()` 存整行，返回 `{ ok, undo }`；`undoDelete({ undo })` 恢复。
- `reorderRules(patterns)` 按给定 pattern 顺序重排 id。
- 输入会做规范化：`normPop()`、`relList()`、`wordArgs()`、`ruleArgs()`、`cardArgs()`、`quoteArgs()`、`heroArgs()`。
- `dupOr(err, msg)` 把 SQLite UNIQUE 冲突翻译成可读错误。

---

## 5. 设置、偏好、历史、音乐用户态

| 方法 | 说明 |
|---|---|
| `getSetting(k)` / `setSetting(k,v)` | 任意键值（含凭据、content.version/hash） |
| `getPrefs()` / `setPref(k,v)` | 仅白名单键，返回 `{ error }` 表示被拒 |
| `addHistory(src,dst)` | 写历史，超 `history.limit` 自动裁掉最旧 |
| `getHistory()` / `clearHistory()` | 读取 / 清空（返回 undo） |
| `historyLimit()` | 当前上限 |
| `getMusicFavs()` / `toggleMusicFav(id, platform)` | 音乐收藏，四端同名同语义 |
| `getMusicSeen()` / `markMusicSeen(id)` | 音乐最近浏览（最多 50） |

---

## 6. 备份、导出与导入

### 备份

| 方法 | 说明 |
|---|---|
| `listBackups()` | 列出 `linyu.db.bak1/2`、`before-restore` 等 |
| `restoreBackup(name)` | 恢复指定备份；恢复前先把当前库另存为 `before-restore` |
| `restoreBefore()` | 回滚到「恢复前」状态 |

### 导出

`exportAll()` 生成：

```json
{
  "app": "linyu-translator", "kind": "backup", "format": 1,
  "exported_at": "...", "counts": { "words": 0, ... },
  "data": { "words": [], "rules": [], "cards": [], "quotes": [], "heroes": [] }
}
```

`service.exportPayload({ includeMedia })` 可追加 `media: [{ name, base64 }]`（人物图）。

### 导入（两步式）

1. `planImport(payload, strategy)`：
   - `checkPayload()` 校验结构与版本；
   - 逐条转成库行（`toRow()`），按主键分为 `add / update / skip`；
   - `strategy = 'merge'`（默认）或 `'add-only'`。
2. `applyImport(payload, strategy)`：
   - 先 `db.export()` 存内存快照；
   - `batch()` 内执行全部插入/更新；
   - 任一步失败：关闭当前库，用快照重建并重跑 `SCHEMA` + `ensureColumns`，整体回滚。

桌面端在落库前会先 `restoreMedia()` 把图片写回 `userData/media`；移动 / Web 不需要（媒体以 dataURL 或者 IndexedDB 管理）。

---

## 7. 静态内容模块

### `seed.json`

```json
{ "words": [ { "zh", "linyu", "alias", "sense", "source", "pop", "rel", "slot" } ],
  "rules": [ { "pattern", "template", "note", "scene", "examples", "src" } ] }
```

### `lore.js`

- 聚合 `lore-extra3..28.js`（`unpack()` 兼容小程序列式编码）。
- 导出 `flashcards / heroes / quotes / cardTypes / GAME_OF_ZONE / pruned / heroSourceRules` 等，以及：
  - `inferCardHero(card)` / `inferQuoteHero(quote)`：按「显式规则表 → 同来源已标注 → 留空」判定归属。
- `pruned` 是升级时要精确删除的名单。

### `music.js` / `music-douyin.json`

- 原始数据集：`music-douyin.json`（人工采集 + 逐条开页核验）。
- 生成物：`music.js`（`MUSIC_PLATFORMS / MUSIC_GROUPS / MUSIC_ITEMS`）。
- 平台注册表在 [music-platforms.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/scripts/music-platforms.js)：抖音 / 哔哩哔哩 / 网易云 / QQ 音乐，新增平台只改这张表。
- 音乐数据**不建表、不进导出/备份/云同步**；只有用户收藏与浏览记录进库。

### `changelog.js`

由根目录 `CHANGELOG.md` 生成，只保留最新一条，版本号与 `package.json` 强绑定。前端只读，不改。

---

## 8. 修改注意

- 表结构变更：更新 `SCHEMA` **并**在 `NEW_COLUMNS` 里登记，老库才能补列。
- 新增内置内容：加到 `seed.json` / `lore-extraN.js`，登记进 `lore.js` 合并链、`index.html`、`build-weapp-data.mjs`。
- 删除内置内容：写进 `deprecated.js` 或 `lore.pruned`，不要只在数据文件里删。
- 任何 `db.js` 改动必须跑 `node test/db.test.js` 与 `node test/service.test.js`。
