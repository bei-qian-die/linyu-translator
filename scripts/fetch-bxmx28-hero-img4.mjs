// 第二十八轮配图返工：联系表人工抽检发现 7 位英雄的图不合格（张冠李戴 / 纯文字封面 / 与其他人重复），
// 逐张换成可核对的真实来源。全部为网络公开图片，不使用 AI 生成。
// 用法：node scripts/fetch-bxmx28-hero-img4.mjs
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

const baikeImg = async (title) => {
  const url = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(title);
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' },
    redirect: 'follow',
  });
  const html = await r.text();
  const m = html.match(/https:\/\/bkimg\.cdn\.bcebos\.com\/pic\/[0-9a-z]+/i);
  if (!m) throw new Error('无概述图');
  return { imgUrl: m[0] + '?x-bce-process=image/resize,m_lfit,w_900,limit_1/quality,Q_85', pageUrl: r.url, source: '百度百科', sourceType: 'wapbaike-overview' };
};

const bili = (t) => ({
  imgUrl: 'https:' + t.pic.replace(/@.*$/, ''),
  pageUrl: 'https://www.bilibili.com/video/' + t.bvid,
  title: t.title,
  source: '哔哩哔哩视频封面',
  sourceType: 'bili-cover',
});

// 换图清单：[英雄, 取图方式]
const PLAN = [
  ['魔仙小蓝', () => bili({ pic: '//i2.hdslb.com/bfs/archive/548daea6e20b91d2849453339c62b10645207e8a.jpg', bvid: 'BV1vytpeJE1v', title: '小魔仙：魔仙与黑魔仙首次碰头，小蓝一番话霸气' })],
  ['凌美雪', () => baikeImg('黄安仪')],
  ['黑魔仙小月', () => bili({ pic: '//i2.hdslb.com/bfs/archive/b59bc1ff2a7d91153ca4313313bb564300da6760.jpg', bvid: 'BV1mMMv6AE4u', title: '黑魔仙小月盗走魔仙彩石' })],
  ['玲珑', () => bili({ pic: '//i1.hdslb.com/bfs/archive/a2d26d0e1dfc0c4c28aaafdfc711c1ddbb4bdb55.jpg', bvid: 'BV1XL1qzdEpF', title: '巴啦啦小魔仙:玲珑被毒草刺伤,女王没解药看她死,游乐崩溃离开' })],
  ['项洪', () => baikeImg('项洪')],
  ['孙蕊', () => baikeImg('孙蕊')],
  ['曼多拉', () => bili({ pic: '//i1.hdslb.com/bfs/archive/96b07ebece2a5eaf70308a05eebaaa50b1ef2fe9.jpg', bvid: 'BV1Uz13z5Ehr', title: '曼多拉的权威我先知，这气场谁敢靠近她' })],
];

for (const [name, getter] of PLAN) {
  try {
    const got = await getter();
    const b = await dl(got.imgUrl, got.pageUrl);
    fs.writeFileSync('.tmp/bxmx28-img/' + name + '.img', b);
    const rec = man.find((m) => m.name === name);
    Object.assign(rec, { ...got, bytes: b.length, fetchedAt: new Date().toISOString(), replaced: true });
    console.log('OK  ', name.padEnd(8), got.sourceType, '|', String(got.title || got.pageUrl).slice(0, 46));
  } catch (e) {
    console.log('FAIL', name, e.message);
  }
}
fs.writeFileSync(manPath, JSON.stringify(man, null, 1), 'utf8');
