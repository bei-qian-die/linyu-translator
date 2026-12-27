// 第二十九轮采集：近 30 天（2026-11-27 ～ 2026-12-27）淋语 / 通讯录 / 抽象新梗相关公开视频。
// 只取 B 站公开检索接口返回的标题 / 简介 / 封面 / 发布时间，落 corpus 与 evidence，正文不改写。
// 用法：node scripts/harvest-new29.mjs
import fs from 'node:fs';

const WIN_START = Date.UTC(2026, 10, 27) / 1000; // 2026-11-27
const WIN_END = Date.UTC(2026, 11, 28) / 1000; // 含 12-27 全天

const KW = [
  // A. 主题 tag
  '淋语', '通讯录 淋语', '高等淋语', '淋语八级', '淋语教程', '淋语试题', '淋语速成',
  '淋语 教学', '淋语 梗', '抽象文化', '淋语 新梗', '淋语 2027', '淋语 跨年', '淋语 圣诞',
  // B. 游戏分区谐音（含本轮新冒头的）
  '淋神', '英雄淋盟', '王者淋耀', '第五淋格', '瓦罗淋特', '守望淋锋', '淋物大战阴尸',
  '星淋铁道', '巴啦啦小摸仙', '淋安京', '阴淋师', '洛克淋国', '绝区淋', '淋可梦',
  '淋日方舟', '淋者万象棋', '欢乐斗地才', 'β坏3', '淋幕之下', '阴淋十三声', '淋昏的仙子',
  '淋者荣耀', '淋明杀机', '重返未来 淋', '无期迷途 淋语',
  // C. 通讯录 / 圈层
  '通讯录英雄', '通讯录 大合集', '通讯录 强度榜', '通讯录 女明星', '通讯录 梗',
  '淋语 买榜', '淋语 阴桃', '淋语 鸡笼', '淋语 吸入', '淋语 洗脚婢',
  // D. 新近热点
  '抽象 新梗', '抖音 淋语', '贴吧 淋语', '通讯录 整活', '淋语 圣诞', '淋语 元旦',
];

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const out = {};
const lines = [];
const recent = [];
const seen = new Set();
let total = 0;

for (const kw of KW) {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
    encodeURIComponent(kw) +
    '&order=pubdate&page=1&page_size=30';
  let res = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: H });
      if (r.status !== 200) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      if (!t.startsWith('{')) throw new Error('非 JSON（疑似 412）');
      const j = JSON.parse(t);
      res = (j.data && j.data.result) || [];
      break;
    } catch (e) {
      if (attempt === 2) console.log(kw.padEnd(18), 'ERR', e.message);
      await sleep(2200 + attempt * 2200);
    }
  }
  out[kw] = res.map((v) => ({
    bvid: v.bvid,
    title: String(v.title || '').replace(/<[^>]+>/g, ''),
    author: v.author,
    mid: v.mid,
    play: v.play,
    pic: v.pic,
    desc: String(v.description || '').slice(0, 300),
    pubdate: v.pubdate,
  }));
  for (const v of out[kw]) {
    if (!v.title) continue;
    if (!seen.has(v.bvid)) {
      seen.add(v.bvid);
      total++;
    }
    lines.push(`${kw}\t${v.title}\t${v.author}\t${v.play}\t${v.bvid}\t${v.pubdate}`);
    if (v.desc) lines.push(`${kw}\tDESC\t${v.desc.replace(/\s+/g, ' ')}`);
    if (v.pubdate >= WIN_START && v.pubdate <= WIN_END) recent.push({ kw, ...v });
  }
  console.log(
    kw.padEnd(18),
    '=>',
    String(res.length).padStart(2),
    '| 主窗口内',
    out[kw].filter((v) => v.pubdate >= WIN_START && v.pubdate <= WIN_END).length
  );
  await sleep(360);
}

fs.mkdirSync('evidence', { recursive: true });
fs.mkdirSync('corpus', { recursive: true });
fs.writeFileSync(`evidence/bili-search-new29-${stamp}.json`, JSON.stringify(out, null, 1));
fs.writeFileSync('evidence/bili-search-new29-recent.json', JSON.stringify(recent, null, 1));
fs.writeFileSync(`corpus/corpus-bili-new29-${stamp}.txt`, lines.join('\n'), 'utf8');
console.log('关键词', KW.length, '| 唯一视频', total, '| 语料行', lines.length, '| 主窗口内', recent.length, '| 时间戳', stamp);
