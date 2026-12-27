// 第二十九轮配图返工：对百科误配（灯/雪薇/哈德逊/摩西/花男/米娜/西西莉亚/佩施塔/甄姬/妲己）
// 与替换后的两位英雄（大乔/挽普蕾）改取窗口内 B 站视频封面；雪薇/摩西标题不含名字，用简介命中。
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FORCE = ['灯', '雪薇', '哈德逊', '摩西', '花男', '米娜', '西西莉亚', '佩施塔', '甄姬', '妲己', '大乔', '挽普蕾'];
const recent = JSON.parse(fs.readFileSync('evidence/bili-search-new29-recent.json', 'utf8'));
let raw = JSON.parse(fs.readFileSync('evidence/new29-hero-img-raw.json', 'utf8'));

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const isImg = (b) => b && b.length > 3000 && ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50));

function pick(name) {
  const inTitle = recent.filter((v) => String(v.title || '').includes(name));
  if (inTitle.length) return inTitle.sort((a, b) => (b.play || 0) - (a.play || 0))[0];
  const inDesc = recent.filter((v) => String(v.desc || '').includes(name));
  return inDesc.sort((a, b) => (b.play || 0) - (a.play || 0))[0] || null;
}

for (const name of FORCE) {
  const v = pick(name);
  if (!v || !v.pic) {
    console.log('MISS', name);
    continue;
  }
  const imgUrl = String(v.pic).startsWith('//') ? 'https:' + v.pic : v.pic;
  const page = 'https://www.bilibili.com/video/' + v.bvid;
  let ok = false;
  for (let i = 0; i < 3 && !ok; i++) {
    try {
      const r = await fetch(imgUrl, { headers: { 'User-Agent': UA, Referer: page } });
      const b = Buffer.from(await r.arrayBuffer());
      if (!isImg(b)) throw new Error('not image');
      fs.writeFileSync(`.tmp/new29-img/${name}.img`, b);
      const rec = raw.find((x) => x.name === name);
      const meta = {
        name,
        file: `${name}.img`,
        bytes: b.length,
        source: '哔哩哔哩视频封面',
        sourceType: 'bili-cover',
        pageUrl: page,
        imgUrl,
        title: String(v.title).slice(0, 80),
        bvid: v.bvid,
        fetchedAt: new Date().toISOString(),
      };
      if (rec) Object.assign(rec, meta);
      else raw.push(meta);
      ok = true;
      console.log('OK  ', name.padEnd(8), v.bvid, String(v.title).slice(0, 34));
    } catch (e) {
      await sleep(800 * (i + 1));
    }
  }
  if (!ok) console.log('FAIL', name);
  await sleep(350);
}

fs.writeFileSync('evidence/new29-hero-img-raw.json', JSON.stringify(raw, null, 1), 'utf8');
console.log('done', raw.length);
