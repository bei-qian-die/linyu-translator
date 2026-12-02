// 第二十八轮配图补抓（玲珑 / 陈瑶）：玲珑从已采集证据里的视频封面取，陈瑶走百科移动端概述图。
import fs from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const manPath = 'evidence/bxmx28-hero-img-raw.json';
const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
const isImg = (b) => b && b.length > 4000 && ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[3] === 0x47));
const dl = async (u, ref) => {
  const r = await fetch(u, { headers: { 'User-Agent': UA, Referer: ref || 'https://www.bilibili.com/' } });
  if (!r.ok) throw new Error('HTTP' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!isImg(b)) throw new Error('not image');
  return b;
};

const e = JSON.parse(fs.readFileSync('evidence/bili-search-bxmx28-20261201145349.json', 'utf8'));
let pick = null;
for (const kw of Object.keys(e.data)) {
  for (const v of e.data[kw] || []) {
    const t = String(v.title || '');
    if (t.includes('玲珑') && t.includes('游乐与玲珑')) pick = v;
  }
  if (pick) break;
}
if (!pick) {
  for (const kw of Object.keys(e.data)) {
    for (const v of e.data[kw] || []) {
      if (String(v.title || '').includes('玲珑')) {
        pick = v;
        break;
      }
    }
    if (pick) break;
  }
}
if (pick) {
  const imgUrl = 'https:' + pick.pic.replace(/@.*$/, '');
  const page = 'https://www.bilibili.com/video/' + pick.bvid;
  const b = await dl(imgUrl, page);
  fs.writeFileSync('.tmp/bxmx28-img/玲珑.img', b);
  const rec = man.find((m) => m.name === '玲珑');
  Object.assign(rec, {
    source: '哔哩哔哩视频封面',
    sourceType: 'bili-cover',
    pageUrl: page,
    imgUrl,
    title: pick.title,
    bytes: b.length,
    fetchedAt: new Date().toISOString(),
  });
  console.log('玲珑 OK |', String(pick.title).slice(0, 50));
} else console.log('玲珑 未找到封面');

// 陈瑶：百度百科移动端概述图
{
  const r = await fetch('https://wapbaike.baidu.com/item/' + encodeURIComponent('陈瑶'), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    },
    redirect: 'follow',
  });
  const html = await r.text();
  const m = html.match(/https:\/\/bkimg\.cdn\.bcebos\.com\/pic\/[0-9a-z]+/i);
  if (m) {
    const imgUrl = m[0] + '?x-bce-process=image/resize,m_lfit,w_900,limit_1/quality,Q_85';
    const b = await dl(imgUrl, 'https://wapbaike.baidu.com/');
    fs.writeFileSync('.tmp/bxmx28-img/陈瑶.img', b);
    const rec = man.find((x) => x.name === '陈瑶');
    Object.assign(rec, {
      source: '百度百科',
      sourceType: 'wapbaike-overview',
      pageUrl: r.url,
      imgUrl,
      bytes: b.length,
      fetchedAt: new Date().toISOString(),
    });
    console.log('陈瑶 OK');
  } else console.log('陈瑶 概述图未找到');
}

fs.writeFileSync(manPath, JSON.stringify(man, null, 1), 'utf8');
console.log('缺图：', man.filter((m) => !m.sourceType).map((m) => m.name).join('、') || '无');
