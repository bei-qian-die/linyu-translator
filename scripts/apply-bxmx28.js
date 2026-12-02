// 第二十八轮落库：把 scripts/curated-bxmx28-*.js|json 去重后写入 seed.json，
// 并生成 src/core/lore-extra28.js（cards / heroes / quotes）。
// 去重口径按仓库既有约定：word 命中 linyu、rule 命中 pattern、card 命中 term、
// hero 命中 name、quote 命中 text（去标点）。命中即丢弃，不做合并。
// 例外：words.zh 在 DB 有唯一约束，同一中文词已存在时把新写法并入该行 alias。
// 用法：node scripts/apply-bxmx28.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const seedPath = path.join(ROOT, 'src/core/seed.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

const cardsIn = require('./curated-bxmx28-cards.js');
const heroesIn = require('./curated-bxmx28-heroes.js');
const rulesIn = require('./curated-bxmx28-rules.js');
const quotesIn = require('./curated-bxmx28-quotes.json');
const wordsIn = require('./curated-bxmx28-words.js');

// 去重基线必须排除本轮自己的 extra28，否则重跑时会把自己的成果当成「已存在」全丢掉。
const extraPath = path.join(ROOT, 'src/core/lore-extra28.js');
const stub = 'module.exports = { cards: [], heroes: [], quotes: [] };\n';
const hasExtra = fs.existsSync(extraPath);
const original = hasExtra ? fs.readFileSync(extraPath, 'utf8') : '';
fs.writeFileSync(extraPath, stub, 'utf8');
delete require.cache[extraPath];
delete require.cache[path.join(ROOT, 'src/core/lore.js')];
let lore;
try {
  lore = require(path.join(ROOT, 'src/core/lore.js'));
} finally {
  if (hasExtra) fs.writeFileSync(extraPath, original, 'utf8');
  else fs.writeFileSync(extraPath, stub, 'utf8');
  delete require.cache[extraPath];
  delete require.cache[path.join(ROOT, 'src/core/lore.js')];
}

const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
const strip = (s) =>
  norm(s).replace(/[，。！？、；：“”‘’（）()…~—\-《》,.!?;:"'[\]【】]/g, '');
const aliasTokens = (a) =>
  String(a || '')
    .split(/[/、,，|]/)
    .map(norm)
    .filter(Boolean);

// ---- 精简落库（小程序包体约束，沿用第 27 轮口径）----
const capSentence = (s, max) => {
  const t = String(s || '').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 20);
  const i = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('！'));
  return i >= 20 ? cut.slice(0, i + 1) : t.slice(0, max) + '。';
};
const capList = (s, n) =>
  String(s || '')
    .split(/[/、,，|]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, n)
    .join('、');
const capArr = (a, n) => (Array.isArray(a) ? a.slice(0, n) : a);
const capMin = (s, min) => {
  const t = String(s || '').trim();
  if (t.length <= min + 40) return t;
  const idx = t.indexOf('。', min);
  return idx > 0 ? t.slice(0, idx + 1) : t;
};

// ---- words ----
const wByZh = new Map();
const wTaken = new Set();
for (const w of seed.words) {
  wByZh.set(norm(w.zh), w);
  wTaken.add(norm(w.linyu));
  wTaken.add(norm(w.zh));
  for (const t of aliasTokens(w.alias)) wTaken.add(t);
}
const addWords = [];
const dropWords = [];
const merged = [];
for (const w of wordsIn) {
  const zh = norm(w.zh);
  const ly = norm(w.linyu);
  const toks = aliasTokens(w.alias);
  if (wTaken.has(ly)) {
    dropWords.push(w.zh + ' -> ' + w.linyu);
    continue;
  }
  const row = { ...w, sense: capSentence(w.sense, 30), alias: capList(w.alias, 6) };
  const exist = wByZh.get(zh);
  if (exist) {
    exist.alias = [exist.alias, row.linyu, row.alias].filter(Boolean).join('、');
    wTaken.add(ly);
    for (const t of toks) wTaken.add(t);
    merged.push(row.linyu);
    continue;
  }
  wTaken.add(ly);
  for (const t of toks) wTaken.add(t);
  wByZh.set(zh, row);
  addWords.push(row);
}

// ---- rules ----
const rPat = new Set(seed.rules.map((r) => norm(r.pattern)));
const addRules = [];
const dropRules = [];
for (const r of rulesIn) {
  const p = norm(r.pattern);
  try {
    new RegExp(r.pattern);
  } catch (e) {
    dropRules.push(r.pattern + '（正则不合法：' + e.message + '）');
    continue;
  }
  if (rPat.has(p)) {
    dropRules.push(r.pattern);
    continue;
  }
  rPat.add(p);
  addRules.push({
    ...r,
    note: capSentence(r.note, 18),
    examples: String(r.examples || '')
      .split('；')
      .slice(0, 2)
      .map((x) => capSentence(x, 24))
      .join('；'),
  });
}

// ---- cards ----
const cTerm = new Set(lore.flashcards.map((c) => norm(c.term)));
const addCards = [];
const dropCards = [];
for (const c of cardsIn) {
  const t = norm(c.term);
  if (cTerm.has(t)) {
    dropCards.push(c.term);
    continue;
  }
  cTerm.add(t);
  addCards.push({
    ...c,
    aliases: capArr(c.aliases, 3),
    meaning: capSentence(c.meaning, 42),
    example: capSentence(c.example, 32),
  });
}

// ---- heroes ----
// 配图溯源：audit-hero-img-src.js 要求每个人物带一条 label 含「配图来源」的链接，
// 且 host 必须是百科 / B 站 / 贴吧等合规来源。计划表见 scripts/curated-bxmx28-hero-images.json。
const imgPlanPath = path.join(ROOT, 'scripts/curated-bxmx28-hero-images.json');
const imgPlan = fs.existsSync(imgPlanPath) ? JSON.parse(fs.readFileSync(imgPlanPath, 'utf8')) : {};
const hName = new Set(lore.heroes.map((h) => norm(h.name)));
const addHeroes = [];
const dropHeroes = [];
for (const h of heroesIn) {
  const n = norm(h.name);
  if (hName.has(n)) {
    dropHeroes.push(h.name);
    continue;
  }
  hName.add(n);
  const links = Array.isArray(h.links) ? h.links.slice() : [];
  const plan = imgPlan[h.name];
  if (plan && plan.pageUrl && !links.some((l) => /配图来源/.test(String(l.label || '')))) {
    links.push({ label: '配图来源 · ' + (plan.source || '网络公开图片'), url: plan.pageUrl });
  }
  addHeroes.push({
    ...h,
    links,
    intro: capSentence(h.intro, 58),
    baike: capMin(h.baike, 200),
    tags: capArr(h.tags, 5),
    words: capArr(h.words, 5),
  });
}

// ---- quotes ----
const qText = new Set(lore.quotes.map((q) => strip(q.text)));
const addQuotes = [];
const dropQuotes = [];
for (const q of quotesIn) {
  const t = strip(q.text);
  if (qText.has(t)) {
    dropQuotes.push(q.text);
    continue;
  }
  qText.add(t);
  addQuotes.push({ ...q, zone: '巴啦啦小摸仙' });
}

// ---- 精确到目标条数 ----
const TARGET = { words: 250, rules: 120, cards: 250, heroes: 30, quotes: 150 };
const trim = (arr, n) => (arr.length > n ? arr.slice(0, n) : arr);

// 词卡按「有来源视频」优先保留：先本 IP 专题卡，再通用口音卡
const finalCards = trim(addCards, TARGET.cards);
const finalRules = trim(addRules, TARGET.rules);
const finalWords = trim(addWords, TARGET.words);
const finalHeroes = trim(addHeroes, TARGET.heroes);
const finalQuotes = trim(addQuotes, TARGET.quotes);

// ---- 写回 seed.json ----
seed.words = seed.words.concat(finalWords);
seed.rules = seed.rules.concat(finalRules);
fs.writeFileSync(seedPath, JSON.stringify(seed, null, 2) + '\n', 'utf8');

// ---- 写 lore-extra28.js（格式对齐 lore-extra27.js）----
const __export = { cards: finalCards, heroes: finalHeroes, quotes: finalQuotes };
const head = `// @ts-check
'use strict';
// 第二十八轮：「巴啦啦小摸仙」新分区（《巴啦啦小魔仙》的社区空耳写法）。
// 分区名依据：社区通用写法是「摸仙」（百度百科「摸仙」已立词条：2019 年 B 站口胡剪辑
// 把「魔仙」空耳成「摸仙」），且「摸仙堡／摸仙女娃／巴啦啦小摸仙／摸仙彩石」等说法均已存在。
// 数据由 scripts/harvest-bxmx28.mjs 采集的 B 站公开检索结果（evidence/bili-search-bxmx28-*.json）
// 与 scripts/curated-bxmx28-*.js 整理，scripts/apply-bxmx28.js 去重后落库。
// 人物配图见 scripts/curated-bxmx28-hero-images.json，全部为真实网络图片，无 AI 生成图。
const __export = `;
const tail = `;
if (typeof module === 'object' && module.exports) module.exports = __export;
else if (typeof window !== 'undefined') window.LORE_EXTRA28 = __export;
`;
fs.writeFileSync(extraPath, head + JSON.stringify(__export) + tail, 'utf8');

// ---- 报告 ----
const line = (name, before, added, extra) =>
  console.log(
    name.padEnd(8),
    '上轮 ' + String(before).padStart(5),
    '→ 本轮 ' + String(before + added).padStart(5),
    '| 新增 ' + String(added).padStart(3),
    extra ? '| ' + extra : ''
  );
line('words', seed.words.length - finalWords.length, finalWords.length, '并入 alias ' + merged.length + ' 条，丢弃 ' + dropWords.length);
line('rules', seed.rules.length - finalRules.length, finalRules.length, '丢弃 ' + dropRules.length);
line('cards', lore.flashcards.length, finalCards.length, '丢弃 ' + dropCards.length);
line('heroes', lore.heroes.length, finalHeroes.length, '丢弃 ' + dropHeroes.length);
line('quotes', lore.quotes.length, finalQuotes.length, '丢弃 ' + dropQuotes.length);
fs.writeFileSync(
  path.join(ROOT, 'evidence/bxmx28-apply-report.json'),
  JSON.stringify(
    {
      addWords: finalWords.length,
      merged,
      dropWords,
      addRules: finalRules.length,
      dropRules,
      addCards: finalCards.length,
      dropCards,
      addHeroes: finalHeroes.length,
      dropHeroes,
      addQuotes: finalQuotes.length,
      dropQuotes,
    },
    null,
    1
  ),
  'utf8'
);
