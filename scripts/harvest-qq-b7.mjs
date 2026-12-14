// 音乐板块 batch 7 —— QQ 音乐采集（只读候选，不做合规判定，核验在 verify-qq-b7.mjs）
import fs from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const KEYWORDS = [
  // 野花香主线：原唱 / DJ / remix / 翻唱 / 广场舞 / 车载 / 慢摇
  '野花香', '野花香 DJ', '野花香 remix', '野花香 翻唱', '野花香 广场舞',
  '野花香 车载', '野花香 慢摇', '野花香 女声', '野花香 男声', '野花香 舞曲',
  '野花香 2020', '野花香 新版', '野花香 莫斯满', '野花香 老猫', '野花香 何鹏',
  '野花香 伴奏', '野花香 现场', '野花香 合唱', '野花香 弹唱', '野花香 铃声',
  // 家花没有野花香（同源变体）
  '家花没有野花香', '家花没有野花香 改编', '谁说家花没有野花香',
  // Gulp / Moonwalk / cupcakKe 方向
  'gulp', 'Gulp Gulp Gulp', 'Moonwalk cupcakKe', 'cupcakKe Moonwalk', 'cupcakKe',
  '蒙沃克', '吞咽音', '杯糕', 'Moonwalk 加速',
  // 交叉
  '野花香 gulp', 'jiafei', 'Jiafei 野花香', '嘉菲',
];

const BASE = JSON.parse(fs.readFileSync('work/douyin-yehua/baseline-b7.json', 'utf8'));
const baseQq = new Set(BASE.qqId.map((s) => String(s).toLowerCase()));
const baseAuthor = BASE.authorCount;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(kw, page = 1, n = 30) {
  const u =
    'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=' + page +
    '&n=' + n + '&w=' + encodeURIComponent(kw) + '&format=json';
  const r = await fetch(u, { headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/' } });
  const t = await r.text();
  let j;
  try {
    j = JSON.parse(t.replace(/^callback\(/, '').replace(/\)$/, ''));
  } catch {
    return { code: -1, raw: t.slice(0, 120) };
  }
  return j;
}

// 只按歌名/歌手判断与两个梗的相关性；不做合规，合规留给人工 + 核验
const NAME_HIT = /野花香|家花没有野花香/;
const GULP_HIT = /gulp|moonwalk|cupcak|杯糕|吞咽|蒙沃克/i;

const rows = [];
const seen = new Map();
let calls = 0;
const log = [];

for (const kw of KEYWORDS) {
  for (const page of [1, 2]) {
    const j = await search(kw, page, 30);
    calls += 1;
    if (j.code !== 0 || !j.data || !j.data.song) {
      log.push(`${kw} p${page} -> code=${j.code} ${j.raw || ''}`);
      await sleep(700);
      continue;
    }
    const list = j.data.song.list || [];
    for (const s of list) {
      const mid = String(s.songmid || '');
      if (!mid) continue;
      const name = String(s.songname || '');
      const singer = (s.singer || []).map((x) => x.name).filter(Boolean).join('/') || '未知歌手';
      if (!NAME_HIT.test(name) && !GULP_HIT.test(name) && !/jiafei|嘉菲/i.test(singer)) continue;
      const key = mid.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, {
          mid,
          name,
          singer,
          interval: s.interval || null,
          album: s.albumname || null,
          pubtime: s.pubtime || null,
          kw: [kw],
          pages: [page],
        });
      } else {
        const rec = seen.get(key);
        if (!rec.kw.includes(kw)) rec.kw.push(kw);
      }
    }
    if (list.length < 30) break;
    await sleep(650);
  }
  if (log.length && log.length % 5 === 0) await sleep(1200);
}

for (const v of seen.values()) rows.push(v);

const inBase = (m) => baseQq.has(String(m).toLowerCase());
const authorFull = (a) => (baseAuthor[a] || 0) >= 2;

const fresh = rows.filter((r) => !inBase(r.mid));
const blockedByAuthor = fresh.filter((r) => authorFull(r.singer));
const cand = fresh.filter((r) => !authorFull(r.singer));

fs.writeFileSync('work/douyin-yehua/b7-qq-raw.json', JSON.stringify(rows, null, 1), 'utf8');
fs.writeFileSync('work/douyin-yehua/b7-qq-cand.json', JSON.stringify(cand, null, 1), 'utf8');

console.log('关键词', KEYWORDS.length, '| 请求', calls);
console.log('去重后候选歌曲', rows.length);
console.log('命中基线（QQ 已有）', rows.filter((r) => inBase(r.mid)).length);
console.log('基线外', fresh.length, '| 作者已满 2 条剔除', blockedByAuthor.length, '| 可送核验', cand.length);
console.log('--- 作者已满 2 条被挡（抽样）---');
console.log(blockedByAuthor.slice(0, 12).map((r) => `${r.singer} | ${r.name}`).join('\n'));
console.log('--- 可送核验（前 60）---');
cand
  .slice(0, 60)
  .forEach((r, i) => console.log(`${i + 1}\t${r.mid}\t${r.name.slice(0, 34)}\t${r.singer.slice(0, 22)}\t${r.interval || '-'}s`));
