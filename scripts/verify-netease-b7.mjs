// batch 7 网易云核验：开 song 页，判 title ===「歌名 - 歌手 - 单曲 - 网易云音乐」，
// 顺带取评论数当 usage_count（取不到填 null，不估算）。
import fs from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const PICKS = [
  { id: '2001418570', name: '野花香（DJ版）', artists: '梦玲儿' },
  { id: '3448828473', name: '野花香-DJ', artists: '天天開心' },
  { id: '3396579341', name: '野花香(Dj版）', artists: '小奶狼' },
  { id: '3395707623', name: '家花没有野花香', artists: 'DJ阿布' },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const out = [];
for (const p of PICKS) {
  const rec = { ...p, ok: false };
  for (let i = 0; i < 3 && !rec.ok; i++) {
    try {
      const r = await fetch('https://music.163.com/song?id=' + p.id, {
        headers: { 'User-Agent': UA, Referer: 'https://music.163.com/' },
        redirect: 'follow',
      });
      const html = await r.text();
      const tm = html.match(/<title>([^<]*)<\/title>/);
      rec.title = tm ? tm[1].trim() : '';
      // 判据：title 里同时出现歌名主名与歌手的第一个
      const mainName = p.name.replace(/[（(][^）)]*[）)]/g, '').trim();
      const firstSinger = p.artists.split('/')[0];
      rec.ok = r.status === 200 && rec.title.includes(mainName) && rec.title.includes(firstSinger);
      if (!rec.ok) rec.err = 'title 不匹配';
    } catch (e) {
      rec.err = String(e.message || e).slice(0, 50);
    }
    if (!rec.ok) await sleep(1500 * (i + 1));
  }
  // 评论数
  try {
    const c = await fetch(
      'https://music.163.com/api/v1/resource/comments/R_SO_4_' + p.id + '?limit=1&offset=0',
      { headers: { 'User-Agent': UA, Referer: 'https://music.163.com/' } }
    );
    const cj = await c.json();
    rec.commentCount = typeof cj.total === 'number' ? cj.total : null;
  } catch {
    rec.commentCount = null;
  }
  out.push(rec);
  console.log((rec.ok ? 'OK  ' : 'FAIL') + '\t' + p.id + '\t' + String(rec.title || rec.err).slice(0, 50) + '\t评论 ' + rec.commentCount);
  await sleep(1200);
}

fs.writeFileSync('work/douyin-yehua/b7-ne-verify.json', JSON.stringify(out, null, 1), 'utf8');
console.log('通过', out.filter((o) => o.ok).length, '/', out.length);
