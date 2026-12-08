// batch 6 · 网易云开页核验：歌曲页 SSR 里必须能查到歌名与歌手，同时取评论数。
// 用法：node scripts/verify-netease-b6.mjs
import fs from 'node:fs';

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://music.163.com/',
};

// 精选候选：野花香侧（原曲 / 各 remix / 家花没有野花香）+ Gulp 侧（Moonwalk 各版本）
const PICKS = [
  { id: '1377318781', kw: '野花香' },
  { id: '2731637283', kw: '野花香 remix' },
  { id: '3384812897', kw: '野花香 remix' },
  { id: '2731842931', kw: '野花香 remix' },
  { id: '2731640763', kw: '野花香 remix' },
  { id: '3389827607', kw: '野花香 DJ' },
  { id: '2160868800', kw: '野花香 DJ' },
  { id: '3368520225', kw: '野花香 DJ' },
  { id: '3386641943', kw: '野花香 DJ' },
  { id: '3404744619', kw: '野花香 remix' },
  { id: '2126739419', kw: '野花香' },
  { id: '3404893588', kw: '家花没有野花香' },
  { id: '3395946988', kw: '家花没有野花香' },
  { id: '1847901477', kw: 'Moonwalk cupcakKe' },
  { id: '2746861703', kw: 'Moonwalk cupcakKe' },
  { id: '2746861702', kw: 'Moonwalk cupcakKe' },
  { id: '2724142767', kw: 'cupcakKe' },
];

const out = [];
for (const p of PICKS) {
  const url = 'https://music.163.com/song?id=' + p.id;
  let rec = { ...p, url, ok: false };
  try {
    const r = await fetch(url, { headers: H });
    const html = await r.text();
    const t = (html.match(/<title>([^<]*)/) || [])[1] || '';
    // 形如「歌名 - 歌手 - 单曲 - 网易云音乐」
    const m = t.match(/^(.*) - (.*) - 单曲 - 网易云音乐$/);
    if (m) {
      rec.ok = true;
      rec.name = m[1].trim();
      rec.author = m[2].trim();
    }
    rec.title = t;
  } catch (e) {
    rec.err = e.message;
  }
  // 评论数
  try {
    const cr = await fetch(
      `https://music.163.com/api/v1/resource/comments/R_SO_4_${p.id}?limit=1&offset=0`,
      { headers: H }
    );
    const cj = await cr.json();
    rec.commentCount = typeof cj.total === 'number' ? cj.total : null;
  } catch {
    rec.commentCount = null;
  }
  console.log((rec.ok ? 'OK  ' : 'FAIL') + ' ' + p.id + ' | ' + (rec.name || rec.title || rec.err) + ' | ' + (rec.author || '') + ' | 评论 ' + rec.commentCount);
  out.push(rec);
  await new Promise((s) => setTimeout(s, 450));
}

fs.writeFileSync('evidence/netease-verify-b6.json', JSON.stringify(out, null, 1), 'utf8');
console.log('通过', out.filter((o) => o.ok).length, '/', out.length);
