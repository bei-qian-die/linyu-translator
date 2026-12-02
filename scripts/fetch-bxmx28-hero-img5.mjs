// 第二十八轮配图返工 2：联系表复检后仍不合格的 4 位（小蓝群像 / 玲珑错成游乐 / 孙蕊剪影 / 曼多拉错图）。
// 用法：node scripts/fetch-bxmx28-hero-img5.mjs
import fs from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const manPath = 'evidence/bxmx28-hero-img-raw.json';
const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
const isImg = (b) => b && b.length > 4000 && ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[3] === 0x47));
const dl = async (u, ref) => {
  const r = await fetch(u, { headers: { 'User-Agent': UA, Referer: ref } });
  if (!r.ok) throw new Error('HTTP' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!isImg(b)) throw new Error('not image');
  return b;
};
const bili = (pic, bvid, title) => ({
  imgUrl: 'https:' + pic.replace(/@.*$/, ''),
  pageUrl: 'https://www.bilibili.com/video/' + bvid,
  title,
  source: '哔哩哔哩视频封面',
  sourceType: 'bili-cover',
});

const PLAN = [
  // 小蓝：单人剧照（第 48 集小蓝中毒片段）
  ['魔仙小蓝', bili('//i0.hdslb.com/bfs/archive/36b8ba252ca4f5a1e5fe75a356c8c99368101a0e.jpg', 'BV1Xr4y1b7XV', '巴啦啦小魔仙第48集（小蓝中毒片段）')],
  // 玲珑：动画版白月光（第二部之后为动画形象，与贝贝/哈莱王后同属动画侧）
  ['玲珑', bili('//i1.hdslb.com/bfs/archive/6d198096be23513fa38fdf29afc9226c8064ee85.jpg', 'BV13c3y66Eiv', '动画 游乐对小蓝没有宛宛类卿，玲珑是白月光')],
  // 孙蕊：保留百度百科本人词条图（画质一般但非张冠李戴，报告里如实登记）
  // 曼多拉：换一只确有曼多拉出镜的封面
  ['曼多拉', bili('//i0.hdslb.com/bfs/archive/22b3e4c5f243127baa3f005a01f1716861c73496.jpg', 'BV1LU1yz7Ecy', '曼多拉真的是反派吗')],
];

for (const [name, got] of PLAN) {
  try {
    const b = await dl(got.imgUrl, got.pageUrl);
    fs.writeFileSync('.tmp/bxmx28-img/' + name + '.img', b);
    const rec = man.find((m) => m.name === name);
    Object.assign(rec, { ...got, bytes: b.length, fetchedAt: new Date().toISOString(), replaced: 2 });
    console.log('OK  ', name.padEnd(8), String(got.title).slice(0, 40));
  } catch (e) {
    console.log('FAIL', name, e.message);
  }
}
fs.writeFileSync(manPath, JSON.stringify(man, null, 1), 'utf8');
