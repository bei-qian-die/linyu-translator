# 02 · 翻译引擎

翻译分三层，任意一层都可单独关闭：

1. **默认路径** `translator.js`：`Map<zh, linyu>` 直查，最稳。
2. **语境选变体** `variant.js`：按 `slot / sense / rel` 打分选别名（`disambiguate` 开关，默认关）。
3. **LLM 润色** `llm-polish.js`：可选后处理，失败回退草稿（默认桌面关、移动/Web 开）。

涉及文件：

- [tokenizer.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/tokenizer.js)
- [translator.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/translator.js)
- [variant.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/variant.js)
- [llm-polish.js](file:///c:/Users/qiuzh/Documents/Qoder/2026-10-08/5bdd2127/src/core/llm-polish.js)

---

## 1. 分词器 `tokenizer.js`

### `buildTokenizer(dictWords) → segment(text)`

最大正向匹配分词，性能优化点是**按首字符分桶**：

- 输入：词库中文侧 `words[].zh` 的可迭代集合。
- 单字词直接跳过（走兜底逐字输出，行为与旧实现一致）。
- 每个桶内按词长降序排列。
- 返回的 `segment(text)` 从左到右扫描，只在「同首字」的少数候选里比较，避免 O(n × maxLen) 的反复字符串拼接。

---

## 2. 翻译器 `translator.js`

### 主要常量

| 常量 | 作用 |
|---|---|
| `END_FLAVOR = ['♥','惹♥','噜♥','厚♥']` | 默认路径的轮询语气后缀 |
| `SPLIT_RE = /([。！？!?；;]+)/` | 按句末标点切句，保留分隔符 |
| `PARTICLE_END` / `QUESTION_HINT` | 消歧路径判断是否已带语气词 / 是否疑问句 |

### `compileRules(rules) → compiled[]`

把句式规则编译成可复用对象：

- `pattern` → `new RegExp(pattern, 'g')`；**单条正则非法只跳过该条**，不影响整体翻译。
- `template` 中的 `$1/$2...` 解析成 `{ lit }` 与 `{ group }` 片段数组。
- 保存 `pattern / id / note` 供 trace 使用。

### `applyRules(text, compiled, ctx) → items[]`

- 规则按**声明顺序**串行套用，后一条在前一条的产物上继续匹配。
- 正则实例复用并显式清零 `lastIndex`（旧写法每条规则×每个片段都 `new RegExp`，一次翻译要编译几千次）。
- 命中片段变成 `{ parts, groups }`，未命中片段保持 `{ raw }`。
- 命中时向 `ctx.trace` 推一条 `{ kind:'rule', id, pattern, note, from }`。

### `wordPass(items, segment, lookup, ctx, disambiguate, vctx)`

- 对每个 `raw` 片段分词后逐 token 查词。
- 默认路径：`lookup` 是 `Map<zh, string>`，命中即替换。
- 消歧路径：`lookup` 是 `Map<zh, Entry>`，每个 token 调 `chooseVariant(entry, vctx)` 得到 `{ text, why }`。
- 连续未命中的 token 会拼成 run，交给 `collectUncovered()`：去掉标点后长度 ≥2 才提示「该补的词」，最多 40 条、去重。

### `translateText(text, options) → string`

`options`：`{ words, rules, trace?, uncovered?, traceLimit?, disambiguate? }`

处理流程：

1. 空输入返回空串。
2. 计算词库签名 `vsig = 全部 zh + 各字段长度总和`，变化才重建分词器与 `Map`（`tokCache`）。
3. 若开启消歧，用同一签名重建 `buildVariantIndex`（`tableCache`），并先做**文档级语境分析**（`analyzeSource`）。
4. 计算句式签名 `rsig`，变化才重编译规则（`ruleCache`）。
5. 逐行 → 按 `SPLIT_RE` 切成「内容 + 分隔符」对：
   - 消歧路径下把当前句喂给 `vctx.source`，句内线索可覆盖文档级领域/风格判断。
   - `applyRules` → `wordPass`。
   - 追加语气后缀：
     - 默认路径：按 `END_FLAVOR` 轮询（现有测试依赖该行为）。
     - 消歧路径：问句/疑问词/已带语气词不加；感叹句加 `♥`；陈述句按内容哈希从 `噜/惹/厚` 中选，制造自然变化。
6. 行间用 `\n` 原样保留。

默认路径不付出任何消歧开销；`variant` 模块缺失时自动降级为不开消歧。

---

## 3. 语境选变体 `variant.js`

### 为什么需要

一个中文词可能挂几十上百个淋语说法（如「我」）。选哪个取决于句子在说什么。该模块把词库的三个富字段变成**纯本地、零网络、零延迟**的语境信号：

| 字段 | 用法 |
|---|---|
| `slot` | `slot` 用 `/` 分段；首段含「淋」字视为**游戏领域**（淋安京 / 瓦罗淋特 / 守望淋锋…），保证同一场对局里说法一致 |
| `sense` | 用 `/([汉字]{1,4})系/` 挖出「本可系 / 本仙女系」等家族名，再读家族名后的描述词判风格（中性/卖萌/自嘲/清宫） |
| `rel` | 同义/相关词共现：同句「姐妹」已译成「集美」，「我们」的候选里带「集美」的优先 |

### 三条硬规则

1. 没有语境证据时一律回基准译法（primary），不为变化而变化。
2. 「我 X / 你 X」这类挂角色名的形态，只有源句真的提到该角色才启用。
3. 装饰越长惩罚越重，挡掉「本猪猪本可」这类堆叠形态。

### 打分权重 `W`

```js
primary 2.2 · styleHit 2.9 · styleMiss -1.2
domainHit 1.8 · domainMiss -1.4
relHit 2.4 · hookHit 6 · hookMiss -1.4
repeat -1
```

`primary 2.2` 在无明确风格语境下能压过 `styleHit 2.9`——这是故意的。同分时挑装饰更少的，再同分保持词库顺序。

### 函数

| 函数 | 说明 |
|---|---|
| `buildVariantIndex(words)` | 编译索引：`entries`（同 zh 合并 alias/rel）、`lexemeDomain`（词面→领域反查）、`hookIndex`（首/末字→领域词） |
| `domainOf(slot)` | 取 slot 首段，含「淋」即领域，否则 `''` |
| `mineFamilies(sense)` | 从释义挖家族名与风格标签 |
| `markerStyle(text)` | 按最长字面标记兜底判风格 |
| `familyOf(text, familyNames)` | 家族归属：优先 sense 家族名最长前缀，否则「本/我/你…」切两字 |
| `decoOf(text, baseLen)` | 装饰度：超出基准长度 0.55/字，超 4 字再加 0.9/字 |
| `scanDomain(text, index)` | 扫领域词（长词权重更高），返回得分最高领域 |
| `scanStyle(text)` | 源文风格线索（本宫/臣妾、猪/妞、嘤/啾/喵…） |
| `analyzeSource(text, index)` | 返回 `{ domain, style }` |
| `createContext(index)` | 会话级语境状态（domain/style/source/chosen/last/hookIndex） |
| `chooseVariant(entry, ctx)` | 逐候选打分，返回 `{ text, why }`，并更新 chosen/last |

`chooseVariant` 的 `why` 会进入 trace，开发者模式下能看到「为什么选了这个译法」（基准 / 风格meng / 领域淋安京 / 点名莫伊拉 / 呼应集美 / 无信号）。

---

## 4. LLM 润色 `llm-polish.js`

定位：只润色规则引擎产出的**草稿**，不重新翻译；任何失败都回退草稿。

### 提示词与护栏

| 函数/常量 | 作用 |
|---|---|
| `buildPolishMessages({ source, draft })` | 构造 system + user 消息，声明「只顺句子、保留淋语词根、不新增事实」 |
| `stripThink(s)` | 去掉 qwen3 等模型的思考链 |
| `linyuChars(draft, source)` | 统计草稿里的淋语特征字符 |
| `retentionOk(draft, polished, source)` | 护栏：润色后必须保留足够淋语词根、不能把「本可」等自称改回普通中文 |
| `cleanPolishOutput(raw)` | 清洗输出：去代码块、去前后缀、去多余人称解释 |
| `pickModel(available, wanted)` | 从 Ollama `/api/tags` 结果里挑模型 |

`SHOT_PAIRS` 提供少量 few-shot 示例；`LINYU_GLYPHS / LINYU_MARKERS / SELF_FORMS` 定义淋语特征。

### 客户端（统一 `polish(source, draft)` 接口）

| 工厂 | 场景 | 说明 |
|---|---|---|
| `createOllamaClient({ baseUrl, model })` | 桌面本机 Ollama | 走 `/api/chat`，关闭思考链 |
| `createOpenAIChatClient({ baseUrl, apiKey, model, strict })` | 智谱 GLM / OpenAI 兼容 | `strict=true` 时错误显式抛出，不静默回退 |
| `createHttpProxyClient({ baseUrl, strict })` | 云端代理 | 只把原文 + 草稿发给服务端，Key 留在服务端 |
| `listOllamaModels(baseUrl)` | 桌面设置页 | 列本机已安装模型 |

`wrapPolish(chat, opt)` 是共用包装：调用 chat → `stripThink` → `cleanPolishOutput` → `retentionOk` 不通过则返回草稿。

### 各端如何选客户端

- 桌面 `main.js`：`readPolishConfig()` 读偏好 → `buildPolishClient()` 按 `polishEngine`（`ollama` / `zhipu` / `proxy`）现建客户端；未指定模型时按本机实际安装的模型自动挑（60s 缓存）。
- 移动 / Web `mobile/api.js`：支持智谱直连、云端代理、**内置 WorkBuddy 云通道**（免 Key，15s 超时，结果缓存 `linyu.polish.cache.v1`）。

---

## 5. 修改指南

- 改翻译行为优先动 `translator.js` 的默认路径；`test/core.test.js` 有 15+ 条固定用例。
- 改选变体逻辑必须跑 `test/variant.test.js`，重点断言「哪些形态绝不能出现」。
- 改提示词或护栏必须跑 `test/polish.test.js`（假 fetch，不联网）。
- `src/core` 改动后需同步：`npm run mobile:build`、`npm run weapp:sync`、`npm run web:build`。
