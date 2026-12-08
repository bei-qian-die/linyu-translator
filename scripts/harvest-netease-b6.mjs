// batch 6 · 网易云采集：野花香 / Gulp 梗 BGM 候选。
// 只收「在抖音 / B 站被大量用作搞怪二创 BGM」的曲目，不是热门歌榜。
// 落点 https://music.163.com/song?id=<歌曲id>，usage_count = 评论数（取得到才填）。
// 用法：node scripts/harvest-netease-b6.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const KW = ['野花香', '野花香 DJ', '家花没有野花香', 'cupcakKe', 'Moonwalk cupcakKe', 'jiafei', 'Gulp Gulp', '野花香 remix'];

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://music.163.com/',
};
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

const out = {};
const seen = new Set();
const all = [];
for (const kw of KW) {
  const url =
    'https://music.163.com/api/search/get/web?csrf_token=&s=' + encodeURIComponent(kw) + '&type=1&offset=0&limit=30';
  try {
    const r = await fetch(url, { headers: H });
    const j = await r.json();
    const songs = (j.result && j.result.songs) || [];
    out[kw] = songs.map((s) => ({
      id: s.id,
      name: s.name,
      artists: (s.artists || []).map((a) => a.name).join('/'),
      album: s.album && s.album.name,
      duration: s.duration,
      commentCount: s.commentCount,
    }));
    for (const s of out[kw]) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      all.push(s);
    }
    console.log(kw.padEnd(20), '=>', songs.length);
  } catch (e) {
    console.log(kw.padEnd(20), 'ERR', e.message);
  }
  await sleep(600);
}

fs.mkdirSync(path.join(ROOT, 'evidence'), { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
fs.writeFileSync(
  path.join(ROOT, 'evidence', `netease-search-b6-${stamp}.json`),
  JSON.stringify({ stamp, kw: KW, data: out, all }, null, 1),
  'utf8'
);
console.log('DONE 去重歌曲', all.length);
console.log('--- 候选（歌名 | 歌手 | id | 评论）---');
all.forEach((s) => console.log(s.name + ' | ' + s.artists + ' | ' + s.id + ' | ' + (s.commentCount ?? '-')));
