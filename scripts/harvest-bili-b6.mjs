// batch 6 · B 站采集：野花香 / Gulp 二创，40 关键词 × 3 页。
// 只取公开检索接口返回的标题 / 作者 / BV / 播放 / 简介，落 corpus 与 evidence。
// 用法：node scripts/harvest-bili-b6.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const KW = [
  // 野花香系
  '野花香', '野花香 DJ', '野花香 二创', '野花香 抽象', '野花香 卡点', '野花香 加速',
  '野花香 remix', '野花香 恶搞', '野花香 翻唱', '野花香 鬼畜', '野花香 meme',
  '野花香 手书', '野花香 动画', '野花香 混剪', '野花香 魔性', 'jiafei',
  'jiafei 野花香', '嘉菲', '野花香 通讯录', '野花香 淋语',
  // Gulp 系
  'gulp', 'gulp 二创', 'gulp 音效', 'gulp 卡点', 'gulp 梗', 'gulp gulp gulp',
  '吞咽音', '吞咽梗', 'gulp roblox', 'gulp meme', 'cupcakKe', 'cupcakKe remix',
  'Moonwalk cupcakKe', '蒙沃克', 'gulp 字幕梗', 'gulp 抽象', 'gulp 通讯录',
  // 双音源
  '野花香 gulp', '野花香 吞咽', 'jiafei gulp', '杯糕姐',
];

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

const fetchPage = async (kw, page) => {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
    encodeURIComponent(kw) +
    '&order=totalrank&page=' + page + '&page_size=30';
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: H });
      if (r.status !== 200) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      if (!t.startsWith('{')) throw new Error('非 JSON（疑似 412）');
      const j = JSON.parse(t);
      if (j.code !== 0) throw new Error('code=' + j.code);
      return (j.data && j.data.result) || [];
    } catch (e) {
      if (i === 3) throw e;
      await sleep(2000 + i * 2000);
    }
  }
  return [];
};

const out = {};
const seen = new Set();
let lines = [];
for (const kw of KW) {
  out[kw] = [];
  for (let pg = 1; pg <= 3; pg++) {
    try {
      const res = await fetchPage(kw, pg);
      for (const v of res) {
        const rec = {
          bvid: v.bvid,
          title: String(v.title || '').replace(/<[^>]+>/g, ''),
          author: v.author,
          mid: v.mid,
          play: v.play,
          pic: v.pic,
          desc: String(v.description || '').slice(0, 200),
          pubdate: v.pubdate,
        };
        out[kw].push(rec);
        if (!seen.has(v.bvid)) {
          seen.add(v.bvid);
          lines.push(`${kw}\t${rec.title}\t${rec.author}\t${rec.play}\t${rec.bvid}\t${rec.pubdate}`);
        }
      }
      console.log(kw.padEnd(16), 'p' + pg, '=>', res.length, '| 去重累计', seen.size);
    } catch (e) {
      console.log(kw.padEnd(16), 'p' + pg, 'ERR', e.message);
    }
    await sleep(450);
  }
}

fs.mkdirSync(path.join(ROOT, 'corpus'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'evidence'), { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
fs.writeFileSync(
  path.join(ROOT, 'evidence', `bili-search-b6-${stamp}.json`),
  JSON.stringify({ stamp, kw: KW, data: out }, null, 1),
  'utf8'
);
fs.writeFileSync(path.join(ROOT, 'corpus', `corpus-bili-b6-${stamp}.txt`), lines.join('\n') + '\n', 'utf8');
console.log('DONE 去重视频', seen.size);
