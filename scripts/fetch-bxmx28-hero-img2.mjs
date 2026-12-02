// 第二十八轮配图补抓：对首轮失败的英雄重试（B 站 412 限流后需要更长退避）。
// 用法：node scripts/fetch-bxmx28-hero-img2.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const OUT = path.join(ROOT, '.tmp', 'bxmx28-img');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' };

const TARGETS = [
  ['玲珑', '玲珑 李云龙 巴啦啦小魔仙', '玲珑'],
  ['陈瑶', '陈瑶 魔仙堡女王', '陈瑶'],
  ['王慧', '魔仙女王 演员 王慧', '王慧'],
];

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

const api = async (url) => {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url, { headers: H });
    if (r.status === 200) {
      const t = await r.text();
      if (t.startsWith('{')) return JSON.parse(t);
    }
    await sleep(4000 + i * 3000);
  }
  throw new Error('B 站接口持续 412');
};

const isImage = (buf) => buf && buf.length > 4000 && ((buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[3] === 0x47));

const manifestPath = path.join(ROOT, 'evidence', 'bxmx28-hero-img-raw.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

for (const [name, kw, mustHave] of TARGETS) {
  await sleep(2500);
  let done = false;
  try {
    const j = await api(
      'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
        encodeURIComponent(kw) +
        '&order=totalrank&page=1&page_size=30'
    );
    const list = (j.data && j.data.result) || [];
    const hit = list.find((v) => String(v.title || '').replace(/<[^>]+>/g, '').includes(mustHave));
    if (hit) {
      const imgUrl = (hit.pic.startsWith('//') ? 'https:' + hit.pic : hit.pic).replace(/@.*$/, '');
      const pageUrl = 'https://www.bilibili.com/video/' + hit.bvid;
      const r = await fetch(imgUrl, { headers: { ...H, Referer: pageUrl } });
      const buf = Buffer.from(await r.arrayBuffer());
      if (!isImage(buf)) throw new Error('封面不是有效图片');
      fs.writeFileSync(path.join(OUT, name + '.img'), buf);
      const rec = manifest.find((m) => m.name === name);
      Object.assign(rec, {
        source: '哔哩哔哩视频封面',
        sourceType: 'bili-cover',
        pageUrl,
        imgUrl,
        title: String(hit.title).replace(/<[^>]+>/g, ''),
        bytes: buf.length,
        fetchedAt: new Date().toISOString(),
      });
      console.log('OK  ', name, '|', rec.title);
      done = true;
    }
  } catch (e) {
    console.log('ERR ', name, e.message);
  }
  if (!done) console.log('FAIL', name);
}

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1), 'utf8');
console.log('剩余缺图：', manifest.filter((m) => !m.sourceType).map((m) => m.name).join('、') || '无');
