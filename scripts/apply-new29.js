// 第二十九轮落库：把 scripts/curated-new29-*.js|json 去重后写入 seed.json，
// 并生成 src/core/lore-extra29.js（cards / heroes / quotes）。
// 去重口径按仓库既有约定：word 命中 linyu、rule 命中 pattern、card 命中 term/aliases、
// hero 命中 name、quote 命中 text（去标点）。命中即丢弃，不做合并。
// 例外：words.zh 在 DB 有唯一约束，同一中文词已存在时把新写法并入该行 alias。
// 用法：node scripts/apply-new29.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const seedPath = path.join(ROOT, 'src/core/seed.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

const cardsIn = require('./curated-new29-cards.js');
const heroesIn = require('./curated-new29-heroes.js');
const rulesIn = require('./curated-new29-rules.js');
const quotesIn = require('./curated-new29-quotes.json');
const wordsIn = require('./curated-new29-words.js');

// 去重基线必须排除本轮自己的 extra29，否则重跑时会把自己的成果当成「已存在」全丢掉。
const extra29Path = path.join(ROOT, 'src/core/lore-extra29.js');
const stub = 'module.exports = { cards: [], heroes: [], quotes: [] };\n';
const hasExtra = fs.existsSync(extra29Path);
const original = hasExtra ? fs.readFileSync(extra29Path, 'utf8') : '';
fs.writeFileSync(extra29Path, stub, 'utf8');
delete require.cache[extra29Path];
delete require.cache[path.join(ROOT, 'src/core/lore.js')];
let lore;
try {
  lore = require(path.join(ROOT, 'src/core/lore.js'));
} finally {
  if (hasExtra) fs.writeFileSync(extra29Path, original, 'utf8');
  else fs.writeFileSync(extra29Path, stub, 'utf8');
  delete require.cache[extra29Path];
  delete require.cache[path.join(ROOT, 'src/core/lore.js')];
}

const BV = (v) => (/^https?:\/\//.test(String(v || '')) ? v : 'https://www.bilibili.com/video/' + v);
const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
const strip = (s) =>
  norm(s).replace(/[，。！？、；：""''‘“（）()…~—\-《》,.!?;:"'[\]【】]/g, '');
const aliasTokens = (a) =>
  String(a || '')
    .split(/[/、,，|]/)
    .map(norm)
    .filter(Boolean);

// ---- 精简落库（包体约束）----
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
  const row = { ...w, sense: capSentence(w.sense, 28), alias: capList(w.alias, 6) };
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
    src: BV(r.src),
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
for (const c of lore.flashcards) for (const a of c.aliases || []) cTerm.add(norm(a));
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
    freshness: c.freshness || 'new',
    aliases: capArr(c.aliases, 3),
    meaning: capSentence(c.meaning, 42),
    example: capSentence(c.example, 32),
  });
}

// ---- heroes ----
const IMG_META = fs.existsSync(path.join(__dirname, 'curated-new29-hero-images.json'))
  ? require('./curated-new29-hero-images.json')
  : {};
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
  const imgMeta = IMG_META[h.name] || {};
  const links = (h.links || []).map((l) =>
    /配图来源/.test(String(l.label || '')) ? { label: '配图来源 · ' + (imgMeta.source || '网络图片'), url: imgMeta.pageUrl || l.url || '' } : l
  );
  addHeroes.push({
    ...h,
    links,
    freshness: h.freshness || 'new',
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
  addQuotes.push({ ...q, freshness: q.freshness || 'new', zone: capSentence(q.zone, 12) });
}

// ---- 精确到目标条数 ----
const TARGET = { words: 250, rules: 120, cards: 250, heroes: 30, quotes: 150 };
const trim = (arr, n) => (arr.length > n ? arr.slice(0, n) : arr);
const finalWords = trim(addWords, TARGET.words);
const finalRules = trim(addRules, TARGET.rules);
const finalCards = trim(addCards, TARGET.cards);
const finalHeroes = trim(addHeroes, TARGET.heroes);
const finalQuotes = trim(addQuotes, TARGET.quotes);

// ---- 写回 seed.json ----
seed.words = seed.words.concat(finalWords);
seed.rules = seed.rules.concat(finalRules);
fs.writeFileSync(seedPath, JSON.stringify(seed, null, 2) + '\n', 'utf8');

// ---- 写 lore-extra29.js（格式对齐 lore-extra28.js）----
const __export = { cards: finalCards, heroes: finalHeroes, quotes: finalQuotes };
const head = `// @ts-check
'use strict';
// 第二十九轮：近 30 天（2026-11-27 ～ 2026-12-27）新梗增量。
// 数据由 scripts/harvest-new29.mjs 采集的 B 站公开检索结果（evidence/bili-search-new29-*.json）
// 与 scripts/curated-new29-*.js 整理，scripts/apply-new29.js 去重后落库。
// 本轮新开分区（β坏3 / 淋明杀机 / 淋者万象棋 / 阴淋十三声 / 重返未淋 / 欢乐斗地才 / 淋幕之下 等）
// 均来自主窗口内社区标题实际写法，非自造；「淋明杀机」「淋明杀鸡」两种写法并存。
// 人物配图见 scripts/curated-new29-hero-images.json，全部为真实网络图片，无 AI 生成图。
const __export = `;
const tail = `;
if (typeof module === 'object' && module.exports) module.exports = __export;
else if (typeof window !== 'undefined') window.LORE_EXTRA29 = __export;
`;
fs.writeFileSync(extra29Path, head + JSON.stringify(__export) + tail, 'utf8');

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
console.log(
  'freshness: cards new', finalCards.filter((c) => c.freshness === 'new').length,
  '| heroes new', finalHeroes.filter((h) => h.freshness === 'new').length,
  '| quotes new', finalQuotes.filter((q) => q.freshness === 'new').length,
  '| words new', finalWords.filter((w) => w.freshness === 'new').length
);
fs.writeFileSync(
  path.join(ROOT, 'evidence/new29-apply-report.json'),
  JSON.stringify({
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
  }, null, 1),
  'utf8'
);
