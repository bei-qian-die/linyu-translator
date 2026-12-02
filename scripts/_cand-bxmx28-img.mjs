// 候选封面拼图：把玲珑 / 凌美雪的若干张候选封面并排，人工挑一张真正有该角色的。
// 用法：node scripts/_cand-bxmx28-img.mjs
import fs from 'node:fs';
import path from 'node:path';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const outDir = path.join(process.cwd(), '.tmp', 'cand28');
fs.mkdirSync(outDir, { recursive: true });

const cands = [
  ['linglong', '//i0.hdslb.com/bfs/archive/42f1b4f817a5fc05e312fccd6e849deed8428b69.jpg', '玲珑现在开心了吧'],
  ['linglong', '//i2.hdslb.com/bfs/archive/672416cacbc75619fb101024cd8dc27af5c6a94a.jpg', '小月假扮李云龙的身份被美雪识破'],
  ['linglong', '//i1.hdslb.com/bfs/archive/d92e8600de8305fa444a74ec45dd97eb537081ed.jpg', '游乐王子和玲珑原视频'],
  ['linglong', '//i1.hdslb.com/bfs/archive/cba7d3d31398412506a7ea24b0cd290938075cb4.jpg', '【游勒娃子与李云龙的爱情】'],
  ['meixue', '//i2.hdslb.com/bfs/archive/23ee80ec8a5e792c988aed5e6886769ff1d80747.jpg', '美琪美雪得到女王认可'],
  ['meixue', '//i0.hdslb.com/bfs/archive/688c55084b01a878b8bf599a0924622815822e80.jpg', '美琪美雪在森林深处'],
  ['meixue', '//i1.hdslb.com/bfs/archive/f984722b26c77ee4608664f1c2f6a482b7e83fe2.jpg', '贝贝放技能太撩了'],
  ['meixue', '//i0.hdslb.com/bfs/archive/36b8ba252ca4f5a1e5fe75a356c8c99368101a0e.jpg', '第48集 小蓝中毒'],
];

let i = 0;
for (const [tag, pic, title] of cands) {
  const url = 'https:' + pic;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' } });
    const b = Buffer.from(await r.arrayBuffer());
    const f = path.join(outDir, `${String(i).padStart(2, '0')}-${tag}.img`);
    fs.writeFileSync(f, b);
    console.log(f, b.length, title.slice(0, 30));
  } catch (e) {
    console.log('ERR', i, e.message);
  }
  i++;
}
