// 把桌面/移动端共用的翻译引擎与内容数据同步进微信小程序目录。
// 小程序没有构建链，require 只认 JS，所以 seed.json 会被转成一个导出对象的模块。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_CORE = path.join(ROOT, 'src', 'core');
const OUT = path.join(ROOT, 'miniprogram');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const FILES = [
  ['tokenizer.js', 'core/tokenizer.js'],
  ['variant.js', 'core/variant.js'],
  ['translator.js', 'core/translator.js'],
  ['lore.js', 'pkg-hero/data/lore.js'],
  ['lore-extra3.js', 'pkg-hero/data/lore-extra3.js'],
  ['lore-extra4.js', 'pkg-hero/data/lore-extra4.js'],
  ['lore-extra5.js', 'pkg-hero/data/lore-extra5.js'],
  ['lore-extra6.js', 'pkg-hero/data/lore-extra6.js'],
  ['lore-extra7.js', 'pkg-hero/data/lore-extra7.js'],
  ['lore-extra8.js', 'pkg-hero/data/lore-extra8.js'],
  ['lore-extra9.js', 'pkg-hero/data/lore-extra9.js'],
  ['lore-extra10.js', 'pkg-hero/data/lore-extra10.js'],
  ['lore-extra11.js', 'pkg-hero/data/lore-extra11.js'],
  ['lore-extra12.js', 'pkg-hero/data/lore-extra12.js'],
  ['lore-extra13.js', 'pkg-hero/data/lore-extra13.js'],
  ['lore-extra14.js', 'pkg-hero/data/lore-extra14.js'],
  ['lore-extra16.js', 'pkg-hero/data/lore-extra16.js'],
  ['lore-extra18.js', 'pkg-hero/data/lore-extra18.js'],
  ['lore-extra19.js', 'pkg-hero/data/lore-extra19.js'],
  ['lore-extra20.js', 'pkg-hero/data/lore-extra20.js'],
  ['lore-extra21.js', 'pkg-hero/data/lore-extra21.js'],
  ['lore-extra23.js', 'pkg-hero/data/lore-extra23.js'],
  ['lore-extra24.js', 'pkg-hero/data/lore-extra24.js'],
  ['lore-extra25.js', 'pkg-hero/data/lore-extra25.js'],
  ['lore-extra26.js', 'pkg-hero/data/lore-extra26.js'],
  ['lore-extra15.js', 'pkg-hero/data/lore-extra15.js'],
  ['lore-extra28.js', 'pkg-hero/data/lore-extra28.js'],
  ['lore-extra29.js', 'pkg-hero/data/lore-extra29.js'],
  // 版本公告：小程序没有构建链，只能 require 同步文件；内容与 src/core/changelog.js 逐字一致，
  // 由 `npm run changelog:build` 从 CHANGELOG.md 生成，这里只做搬运。
  ['changelog.js', 'data/changelog.js'],
];

function writeIfChanged(file, content) {
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old === content) return false;
  fs.writeFileSync(file, content, 'utf8');
  return true;
}

fs.mkdirSync(path.join(OUT, 'core'), { recursive: true });
// 字符串表按归属拆成两张：seed 表留主包（翻译首页必需），lore 表放 pkg-hero 分包。
// 分包可以 require 主包资源，反过来不行；把 lore 专用的约 1MB 从主包挪走是主包瘦身的关键。
fs.mkdirSync(path.join(OUT, 'pkg-hero', 'data'), { recursive: true });

let changed = 0;

// ---- lore-extraN.js 走「列式编码」 ----
// 微信小程序主包有 2MB 硬上限。数据长到 1.23MB 的 lore 后，原样复制会直接超限。
// 这些文件都是纯数据，每条都重复写一遍 key 名（term/meaning/example/source…）非常浪费，
// 改成「列名表 + 值数组」后能省约 25% 体积；src/core/lore.js 里的 unpack() 负责还原，
// 上层代码完全感知不到差异。
// 列名不能写死：不同轮次的条目字段并不完全一致（有的带 detail / verify / rel，有的没有），
// 写死一份清单会把额外字段静默丢掉，导致「解码后深比较」必然失败。
// 改成按数组里实际出现过的 key 求并集，保持首次出现顺序。
const unionKeys = (arr) => {
  const keys = [];
  const seen = new Set();
  for (const x of arr) {
    for (const k of Object.keys(x)) {
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
  }
  return keys;
};

// ---- 全局字符串表（SST）----
// 列式编码之后，剩下的体积几乎全是「重复出现的同一串字」：
// 同一条 BV 链接在几十条名言里重复、`淋威争锋 / 标题` 这个 scene 重复、卡片 source 与 verify 完全相同。
// 把全项目出现过的字符串去重成一张表，表格单元只存下标，实测能再省 ~200KB。
// 编码约定（只在 __sst=1 的模块里生效）：
//   null            → null
//   string          → 整数下标
//   number/boolean  → {n: 值}
//   array/object    → {a: 值}
function makeStringTable() {
  const strings = [];
  const index = new Map();
  const put = (s) => {
    let i = index.get(s);
    if (i === undefined) {
      i = strings.length;
      strings.push(s);
      index.set(s, i);
    }
    return i;
  };
  const encCell = (v) => {
    if (v === null || v === undefined) return null;
    if (typeof v === 'string') return put(v);
    if (typeof v === 'number' || typeof v === 'boolean') return { n: v };
    return { a: v };
  };
  const packTable = (arr) => {
    const keys = unionKeys(arr);
    return { keys, rows: arr.map((x) => keys.map((kk) => encCell(x[kk]))) };
  };
  return { strings, packTable };
}

// 两张表完全独立：seed 表进主包，lore 表进 pkg-hero 分包。
// 之前共用一张表，分包专用的约 1MB 字符串全压在主包，把主包顶过了 2MB 红线。
// 拆开后各自的下标从 0 重新编号，解码方读各自包内那张表即可。
const SEED_SST = makeStringTable();
const LORE_SST = makeStringTable();

function packMod(mod) {
  // 先把所有非内容字段原样带过去（dropCards / dropQuotes / heroMerge / quoteMerge …），
  // 只把 cards / quotes / heroes 三张表转成列式——漏字段会让 lore.js 在聚合时直接崩。
  const out = { __col: 1, __sst: 1 };
  for (const [k, v] of Object.entries(mod)) {
    if (k === 'cards' || k === 'quotes' || k === 'heroes') continue;
    out[k] = v;
  }
  for (const k of ['cards', 'quotes', 'heroes']) {
    const arr = mod[k];
    if (!Array.isArray(arr)) continue;
    out[k] = LORE_SST.packTable(arr);
  }
  return out;
}

const require_ = createRequire(import.meta.url);

// 清掉可能被 lore.js 聚合时 mutate 过的模块缓存：pack 必须是磁盘上的原始内容，
// 否则小程序端会带上 aliasMerge 在运行时追加的别名，与源文件永久对不上。
for (const k of Object.keys(require_.cache)) {
  if (/lore-extra\d+\.js$/.test(k)) delete require_.cache[k];
}

for (const [from, to] of FILES) {
  const src = path.join(SRC_CORE, from);
  const dst = path.join(OUT, to);
  if (!fs.existsSync(src)) {
    // changelog.js 是 npm run changelog:build 的产物，npm 脚本里已串在前面；
    // 单独跑本脚本时给一句人话，而不是裸的 ENOENT
    throw new Error(`缺少 ${path.relative(ROOT, src)}，先跑 npm run changelog:build`);
  }
  if (/^lore-extra\d+\.js$/.test(from)) {
    delete require_.cache[require_.resolve(src)];
    const packed = packMod(require_(src));
    const banner =
      '// 由 scripts/build-weapp-data.mjs 从 src/core/' + from + ' 生成，勿手改。\n' +
      '// 列式编码（__col=1）：体积比重复 key 名小约 25%，由 src/core/lore.js 的 unpack() 还原。\n';
    if (writeIfChanged(dst, banner + 'module.exports = ' + JSON.stringify(packed) + ';\n')) changed += 1;
    continue;
  }
  let content = fs.readFileSync(src, 'utf8');
  // lore.js 里大段是「为什么这么写」的注释与归类表说明，主包吃紧时这些不参与运行。
  // 只在复制到小程序时裁掉「整行注释 + 纯空行」，主端 src/core/lore.js 保持原样。
  if (from === 'lore.js') {
    // 小程序端 lore.js 落在分包 pkg-hero/data/，与分包字符串表 _sst.js 同目录，
    // 主端写的 require('./_sst.js') 正好对上，不需要再改写路径。
    content = content
      .split('\n')
      .filter((line) => !/^\s*\/\//.test(line) && line.trim() !== '')
      .map((line) => line.replace(/^\s+/, ''))
      .join('\n');
    // 第二十七轮：extra27（近 30 天新梗）体量偏大，真实数据放主包（主包有 0.6MB 余量），
    // 分包这里留一个转发模块（见下方 shim），所以 lore.js 的 require 路径不用改。
  }
  if (writeIfChanged(dst, content)) changed += 1;
}

// ---- 第二十七轮：extra27 真实数据落主包，分包只留一个 ≤100 字节的转发模块 ----
// 原因：分包 pkg-hero 已经贴着 2MB 硬限，本轮 800+ 条目的中文正文放进去会直接超限。
// 微信允许「分包 require 主包」，反过来不行，所以把数据放主包、分包转发即可。
// unpack() 对没有 __col 的模块原样返回，两端都无需额外适配。
{
  const from = path.join(SRC_CORE, 'lore-extra27.js');
  const toMain = path.join(OUT, 'data', 'lore-extra27.js');
  const toSub = path.join(OUT, 'pkg-hero', 'data', 'lore-extra27.js');
  if (fs.existsSync(from)) {
    const body = fs.readFileSync(from, 'utf8');
    if (writeIfChanged(toMain, body)) changed += 1;
    const shim =
      "'use strict';\n" +
      '// 由 scripts/build-weapp-data.mjs 生成，勿手改。\n' +
      '// 第二十七轮数据体量较大，真实内容放在主包 data/lore-extra27.js，这里只做转发。\n' +
      "module.exports = require('../../data/lore-extra27.js');\n";
    if (writeIfChanged(toSub, shim)) changed += 1;
  }
}

// ---- 第二十八轮：extra28（巴啦啦小摸仙分区）同样走「主包实体 + 分包转发」----
// 分包 pkg-hero 已贴 2MB 硬限，本轮 400+ 条目的中文正文放进去会超限。
// 微信允许「分包 require 主包」，所以数据放主包、分包转发。unpack() 对无 __col 的模块原样返回。
{
  const from = path.join(SRC_CORE, 'lore-extra28.js');
  const toMain = path.join(OUT, 'data', 'lore-extra28.js');
  const toSub = path.join(OUT, 'pkg-hero', 'data', 'lore-extra28.js');
  if (fs.existsSync(from)) {
    const body = fs.readFileSync(from, 'utf8');
    if (writeIfChanged(toMain, body)) changed += 1;
    const shim =
      "'use strict';\n" +
      '// 由 scripts/build-weapp-data.mjs 生成，勿手改。\n' +
      '// 第二十八轮数据体量较大，真实内容放在主包 data/lore-extra28.js，这里只做转发。\n' +
      "module.exports = require('../../data/lore-extra28.js');\n";
    if (writeIfChanged(toSub, shim)) changed += 1;
  }
}

// ---- 第二十九轮：extra29（近 30 天新梗增量）同样走「主包实体 + 分包转发」----
{
  const from = path.join(SRC_CORE, 'lore-extra29.js');
  const toMain = path.join(OUT, 'data', 'lore-extra29.js');
  const toSub = path.join(OUT, 'pkg-hero', 'data', 'lore-extra29.js');
  if (fs.existsSync(from)) {
    const body = fs.readFileSync(from, 'utf8');
    if (writeIfChanged(toMain, body)) changed += 1;
    const shim =
      "'use strict';\n" +
      '// 由 scripts/build-weapp-data.mjs 生成，勿手改。\n' +
      '// 第二十九轮数据体量较大，真实内容放在主包 data/lore-extra29.js，这里只做转发。\n' +
      "module.exports = require('../../data/lore-extra29.js');\n";
    if (writeIfChanged(toSub, shim)) changed += 1;
  }
}

const seedPath = path.join(SRC_CORE, 'seed.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
if (!Array.isArray(seed.words) || !seed.words.length) throw new Error('seed.words 为空');
if (!Array.isArray(seed.rules) || !seed.rules.length) throw new Error('seed.rules 为空');

// seed 也做列式编码：词库 3851 条 + 句式 747 条，每条重复写 zh/linyu/alias/sense/source/pop/slot
// 这些 key 名本身就是大头。小程序端 services/content.js 的 decodeSeed() 负责还原。
// seed 用主包专属的 SEED_SST，与分包的 LORE_SST 互不干扰。
const packSeed = (obj) => {
  const out = { __col: 1, __sst: 1 };
  for (const k of ['words', 'rules']) out[k] = SEED_SST.packTable(obj[k]);
  return out;
};

const seedModule =
  '// 由 scripts/build-weapp-data.mjs 从 src/core/seed.json 生成，勿手改。\n' +
  '// 列式编码（__col=1）：由 services/content.js 的 decodeSeed() 还原。\n' +
  'module.exports = ' +
  JSON.stringify(packSeed(seed)) +
  ';\n';
if (writeIfChanged(path.join(OUT, 'data', 'seed.js'), seedModule)) changed += 1;

// 两张表必须在所有 pack 之后落盘（下标是追加式的，先写会漏后面新增的串）。
const writeSst = (file, table, note) => {
  const source =
    '// 由 scripts/build-weapp-data.mjs 生成，勿手改。\n' +
    `// ${note}\n` +
    'module.exports = ' +
    JSON.stringify(table.strings) +
    ';\n';
  if (writeIfChanged(path.join(OUT, file), source)) changed += 1;
  return source.length;
};
const seedSstBytes = writeSst(
  'data/_sst.js',
  SEED_SST,
  '主包字符串表：data/seed.js 的表格单元存的是这张表的下标。'
);
const loreSstBytes = writeSst(
  'pkg-hero/data/_sst.js',
  LORE_SST,
  '分包字符串表：pkg-hero/data/lore-extraN.js 的表格单元存的是这张表的下标。'
);
console.log(
  `[weapp] 字符串表 seed ${SEED_SST.strings.length} 条 / ${(seedSstBytes / 1024).toFixed(0)}KB（主包），` +
    `lore ${LORE_SST.strings.length} 条 / ${(loreSstBytes / 1024).toFixed(0)}KB（分包）`
);

const lore = await import(pathToFileURL(path.join(SRC_CORE, 'lore.js')).href);
const counts = {
  words: seed.words.length,
  rules: seed.rules.length,
  cards: lore.default.flashcards.length,
  quotes: lore.default.quotes.length,
  heroes: lore.default.heroes.length,
};
// 静态计数模块：app.js / 词库页 tab 计数不再需要 require 整个 lore（约 1.23MB）才能拿到数字。
const countsModule =
  '// 由 scripts/build-weapp-data.mjs 生成，勿手改。\n' +
  'module.exports = ' +
  JSON.stringify(counts, null, 2) +
  ';\n';
if (writeIfChanged(path.join(OUT, 'data', 'counts.js'), countsModule)) changed += 1;

// 版本号单一来源：about 页与 app.globalData.version 不再手写，避免数据升到 1.18 页面还显示 1.13
const versionModule =
  '// 由 scripts/build-weapp-data.mjs 从 package.json 生成，勿手改。\n' +
  'module.exports = ' +
  JSON.stringify(pkg.version) +
  ';\n';
if (writeIfChanged(path.join(OUT, 'data', 'version.js'), versionModule)) changed += 1;

console.log(`[weapp] 已同步 ${changed} 个文件`);
console.log(
  `[weapp] 词库 ${counts.words} / 句式 ${counts.rules} / 词卡 ${counts.cards} / 名言 ${counts.quotes} / 人物 ${counts.heroes}`
);
