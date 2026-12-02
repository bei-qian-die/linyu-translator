# 08 · 代码参考（速查）

## 1. 核心模块与导出

| 文件 | 导出 | 说明 |
|---|---|---|
| `src/core/tokenizer.js` | `buildTokenizer(dictWords)` | 返回 `segment(text)`，最大正向匹配 |
| `src/core/translator.js` | `translateText(text, options)` | 主翻译入口 |
| `src/core/variant.js` | `buildVariantIndex / analyzeSource / createContext / chooseVariant / domainOf / mineFamilies` | 语境选变体 |
| `src/core/db.js` | `createDb(deps)` | 返回库 API（见第 3 节） |
| `src/core/auth.js` | `createAuth(store)`、`DEFAULT_USER`、`DEFAULT_PASSWORD` | 开发者账号 |
| `src/core/service.js` | `createService(deps)`、`DEV_GATE`、`SECTIONS` | 业务层 |
| `src/core/llm-polish.js` | `buildPolishMessages / cleanPolishOutput / retentionOk / stripThink / pickModel / listOllamaModels / createOllamaClient / createOpenAIChatClient / createHttpProxyClient` | LLM 润色 |
| `src/core/lore.js` | `LORE_DATA`：`flashcards / heroes / quotes / cardTypes / GAME_OF_ZONE / pruned / heroSourceRules / inferCardHero / inferQuoteHero` | 内置内容 |
| `src/core/music.js` | `MUSIC_PLATFORMS / MUSIC_GROUPS / MUSIC_ITEMS` | 音乐静态数据 |
| `src/core/changelog.js` | `{ version, date, summary, items }` | 版本公告 |
| `src/core/deprecated.js` | `{ words, rules }` | 废弃条目名单 |
| `src/mobile/fsAdapter.js` | `makeNode()` / `makeCapacitor()` | 文件系统适配 |
| `src/mobile/scrypt.js` | `hashPassword(password, salt)` | scrypt 双端实现 |
| `src/mobile/api.js` | `createApi(deps)` | 移动端 `window.api` |
| `src/web/idbAdapter.js` | `linyuIdbAdapter`（含 `probe()`） | IndexedDB 适配 |
| `src/web/webEntry.js` | 自执行初始化 | Web 入口 |
| `src/web/cloudSync.js` | `window.LINYU_CLOUD_CLIENT` 等 | 云同步 |
| `src/web/versionCheck.js` | 自执行 | 版本自检 |

## 2. `translateText` 选项

```ts
translateText(text: string, options: {
  words: Word[];
  rules: Rule[];
  trace?: TraceEntry[] | null;
  uncovered?: string[] | null;
  traceLimit?: number;        // 默认 240
  disambiguate?: boolean;     // 默认 false
}): string
```

`Word = { zh, linyu, alias?, slot?, sense?, rel? }`
`Rule = { pattern, template?, id?, note? }`

trace 条目：
- `{ kind:'rule', id, pattern, note, from }`
- `{ kind:'word', from, to, why? }`（`why` 仅消歧路径）

## 3. `createDb` 返回的 API

### 五板块 CRUD

```
getWords() / addWord(w) / updateWord(id,w) / deleteWord(id)
getRules() / addRule(r) / updateRule(id,r) / deleteRule(id) / reorderRules(patterns)
getCards() / addCard(c) / updateCard(id,c) / deleteCard(id)
getQuotes() / addQuote(q) / updateQuote(id,q) / deleteQuote(id)
getHeroes() / addHero(h) / updateHero(id,h) / deleteHero(id)
```

CRUD 失败返回 `{ error }`；删除成功返回 `{ ok, undo }`。

### 撤销 / 维护

```
undoDelete(payload)
inspect()
cleanHeroWords(list)
syncFromSeed()          → { ok, added }
upgradeSeed()           → { ok, removed, added, patched }
```

### 设置 / 偏好 / 历史

```
getSetting(k) / setSetting(k,v)
getPrefs() / setPref(k,v)
addHistory(src,dst) / getHistory() / clearHistory() / historyLimit()
```

### 音乐用户态

```
getMusicFavs() / toggleMusicFav(id, platform)
getMusicSeen() / markMusicSeen(id)
```

### 备份 / 导入导出 / 生命周期

```
listBackups() / restoreBackup(name) / restoreBefore()
exportAll()
sectionRows(key)
planImport(payload, strategy)
applyImport(payload, strategy)
recoveryInfo()
close()
adapter        // 底层 fsAdapter，供 mobile/api.js 使用
```

`SECTIONS` 配置（导入导出用）：`words / rules / cards / quotes / heroes`，各自有 `table / keyCol / label`。

## 4. `createService` 返回的 API

```
isDevUnlocked() / lockDev() / authStatus() / meta()
login(user,pass) / logout() / changePassword(old,next)

translate(text, mode?)            → { dst, preview, trace, uncovered }
polishDraft(source, draft)        → Promise<{ polished, text, available, error? }>

crud.words|rules|cards|quotes|heroes .list()/.add(row)/.update(id,row)/.remove(id)

undoDelete() / undoState() / rememberUndo(undo) / clearUndo() / onUndoChange(cb)

syncSeed() / inspect() / cleanHeroWords(list)
listBackups() / restoreBackup(name) / restoreBefore()

exportPayload(opts) / stashImport(payload,file) / peekImport()
planImport(payload,strategy) / replanImport(strategy)
applyImport(strategy) / cancelImport() / onIoChange(cb)

listHistory() / clearHistory()
getPrefs() / setPref(k,v) / readPref(k,fallback) / writePref(k,v)

getMusicFavs() / toggleMusicFav(id,platform)
getMusicSeen() / markMusicSeen(id)
```

## 5. `window.api`（桌面 preload 与移动 `api.js` 同名）

```
translate(text, mode)            polish(source, draft)      probePolish(opts)
authStatus() login(user,pass) logout() changePassword(old,next) meta()
syncSeed() undoDelete() undoState() inspect() cleanHeroWords(list)

exportData(opts) pickImport() replanImport(opts) applyImport(opts) cancelImport()
listBackups() restoreBackup(name) restoreBefore()

listWords() addWord(w) updateWord(id,w) deleteWord(id)
listRules() addRule(r) updateRule(id,r) deleteRule(id)
listCards() addCard(c) updateCard(id,c) deleteCard(id)
listQuotes() addQuote(q) updateQuote(id,q) deleteQuote(id)
listHeroes() addHero(h) updateHero(id,h) deleteHero(id)

pickImage() mediaData(ref)
listHistory() clearHistory()
getPrefs() setPref(key,value)

getMusicFavs() toggleMusicFav(id,platform) getMusicSeen() markMusicSeen(id)

openLogs() openExternal(url)
orientationState() initOrientation() setOrientation(...) setAutoRotate(...) onOrientationChange(cb)
```

桌面返回值均为 `{ ok, data|error }`；移动端由 `safe()` 包装成同形。

## 6. 数据库字段速查

```
words    id, zh(unique), linyu, alias, sense, source, pop, rel(JSON), slot
rules    id, pattern(unique), template, note, scene, examples, src
history  id, src, dst, created_at
cards    id, term(unique), type, meaning, example, source, hero, aliases(JSON), detail, rel(JSON)
quotes   id, body, author, hero, src, scene, rel(JSON)
heroes   id, name(unique), alias, rank, intro, baike, tags(JSON), works(JSON),
         words(JSON), img, grp, links(JSON)
settings k(PK), v
deleted  kind + key (复合 PK)
music_favs id(PK), platform, created_at
music_seen id(PK), seen_at
```

`cards.type` 合法值：`particle / slang / lyric / meme`（中文旧值升级时自动收敛）。

## 7. 当前内容规模（1.42.0）

| 板块 | 数量 |
|---|---|
| 词库 `words` | 4601 |
| 句式 `rules` | 1108 |
| 词卡 `cards` | ≈2759 |
| 人物传 `heroes` | ≈897 |
| 名言 `quotes` | ≈5249 |
| 音乐音源 | 181 条 / 287 条二创（抖音 53 · B站 63 · 网易云 40 · QQ音乐 25） |

数据分别来自 `seed.json`（词/句式）、`lore*.js`（卡/人/名言）、`music-douyin.json`（音乐）。

## 8. `scripts/` 目录分类

`scripts/` 下有 300+ 文件，多数是**一次性内容工程脚本**，不是运行期依赖。按用途归类：

| 类别 | 代表文件 | 说明 |
|---|---|---|
| 构建 | `build-changelog.mjs`、`prepare-desktop.mjs`、`build-mobile.mjs`、`build-weapp-data.mjs`、`build-web.mjs`、`build-music.mjs` | 见 07 |
| 校验 | `check.js`、`crud-check.js`、`attest.js`、`check-weapp-size.mjs`、`verify-weapp-parity.mjs`、`verify-cloud.mjs` | 质量门禁 |
| 采集 | `harvest-bili*.js`、`harvest-baike*.js`、`harvest-*` | B 站/百科公开接口抓语料 |
| 挖掘 | `mine-corpus.js`、`mine-linyu*.js`、`mine-quotes*.js`、`scan-corpus.js` | 从语料出候选 |
| 落库 | `apply-curated.js`、`apply-linyu*.js`、`apply-lore*.js`、`curated-*.js/json` | 人工审过的内容写进 lore-extra |
| 图片 | `fetch-hero-images*.js`、`pick-hero-images*.js`、`optimize-images.py`、`contact-sheet*.py` | 人物图采集、筛选、压缩、联系表 |
| 发布 | `gitee-release.js`、`_publish-*.mjs`、`_publish-release.mjs` | Gitee 发行版 |
| 调试 / 探测 | `probe-*.cjs`、`e2e-*.js`、`smoke-*.js`、`debug-db.cjs`、`verify-render.cjs` | 运行时排查 |
| 本地库 | `sync-seed.js`、`db-order-check.js`、`clean-dirs.js` | 直写 `%APPDATA%` 真实库（会检测 App 是否在跑） |

新增内容时优先使用编号脚本模式（`apply-*N.js`），保持可追溯；不要手改 `miniprogram/core` / `miniprogram/data` 与 `src/renderer/core` 等生成目录。

## 9. 常用排查入口

| 现象 | 先看 |
|---|---|
| 桌面白屏 / `{{ }}` 未渲染 | `scripts/prepare-desktop.mjs` 是否生成 `vendor/`、`src/renderer/index.html` 路径 |
| 浏览器里词库全空 | `db.js` 的 `window.fsAdapter` 是否在 initiate 后仍指向 Capacitor 版；IndexedDB probe |
| 移动端启动报 `Cannot read ... of undefined` | `entry.js` 的占位 Proxy 是否被正确替换 |
| 翻译结果每句都一样 / 很生硬 | `variant.js` 打分；`disambiguate` 偏好；trace |
| 升级后新内容没进来 | `content.version / content.hash`；`upgradeSeed()` 的 topUp 与 deleted 表 |
| 公告显示旧版本 | `package.json.version` 与 `CHANGELOG.md` 是否一致，重新 `changelog:build` |
| 人物图裂 | `img/thumb` 404 会回退原图；跑 `optimize-images.py` |
