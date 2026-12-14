// 音乐板块 batch 7 · B 站增量采集
// 与 batch 6 的区别：换关键词（b6 的 40 个已吃干）+ 换排序（click / pubdate）+ 打到第 4-5 页，
// 目的只是「捞到 b6 候选池里没有的 BV」，不做合规判定。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const KW = [
  // 野花香 · 版本 / 场景向（b6 没覆盖的角度）
  '野花香 完整版', '野花香 慢摇', '野花香 车载', '野花香 广场舞', '野花香 现场',
  '野花香 合唱', '野花香 女声', '野花香 男声', '野花香 变装', '野花香 表情包',
  '野花香 舞蹈', '野花香 卡点 变装', '野花香 剪辑', '野花香 梗',
  '莫斯满 野花香', '老猫 野花香', '野花香 莫斯满 老猫', '家花没有野花香 翻唱',
  // Gulp · 音效 / 使用场景向
  'gulp 音效 素材', 'gulp 舞蹈', 'gulp 翻唱', 'gulp 配音', 'gulp 表情包',
  'moonwalk 卡点', 'moonwalk 舞蹈', '吞咽 音效梗', '杯糕 音效', '杯糕 二创',
  // 淋语 / 通讯录圈层交叉
  '野花香 淋语', '野花香 通讯录', 'gulp 淋语', '杯糕 淋语',
];

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

const fetchPage = async (kw, page, order) => {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
    encodeURIComponent(kw) + '&order=' + order + '&page=' + page + '&page_size=30';
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: H });
      if (r.status !== 200) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      if (!t.startsWith('{')) throw new Error('非 JSON（疑似 412）');
      const j = JSON.parse(t);
      if (j.code !== 0) throw new Error('code=' + j.code);
      return (j.data && j.data.result) || [];
    } catch (e) {
      if (i === 3) throw e;
      await sleep(2200 + i * 2200);
    }
  }
  return [];
};

const all = new Map();
const log = [];
let calls = 0;

for (const kw of KW) {
  for (const order of ['totalrank', 'click']) {
    for (const page of [1, 2]) {
      let list;
      try {
        list = await fetchPage(kw, page, order);
      } catch (e) {
        log.push(`${kw} ${order} p${page} -> ${e.message}`);
        continue;
      }
      calls += 1;
      for (const v of list) {
        const bv = v.bvid;
        if (!bv) continue;
        if (!all.has(bv)) {
          all.set(bv, {
            bvid: bv,
            title: String(v.title || '').replace(/<[^>]+>/g, ''),
            author: v.author || '',
            mid: v.mid || null,
            play: v.play || 0,
            danmaku: v.video_review || 0,
            duration: v.duration || '',
            pubdate: v.pubdate || 0,
            desc: String(v.description || '').slice(0, 200),
            kw: [kw + '/' + order],
          });
        } else {
          const rec = all.get(bv);
          const tag = kw + '/' + order;
          if (!rec.kw.includes(tag)) rec.kw.push(tag);
        }
      }
      if (list.length < 30) break;
      await sleep(420);
    }
  }
  if (calls % 12 === 0) await sleep(1200);
}

const rows = [...all.values()];
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'work/douyin-yehua/baseline-b7.json'), 'utf8'));
const used = new Set([...base.biliBv, ...base.exampleIds].map(String));
const fresh = rows.filter((r) => !used.has(r.bvid));

// 复用 b6 已筛出的候选池，避免重复劳动
let b6 = [];
try {
  b6 = JSON.parse(fs.readFileSync(path.join(ROOT, 'work/douyin-yehua/b6-bili-cand.json'), 'utf8'));
} catch { /* 没有就算了 */ }
const b6fresh = b6.filter((x) => !used.has(x.bvid) && !all.has(x.bvid));

fs.writeFileSync(path.join(ROOT, 'work/douyin-yehua/b7-bili-raw.json'), JSON.stringify(rows, null, 1), 'utf8');

console.log('关键词', KW.length, '| 请求', calls, '| 去重视频', rows.length);
console.log('命中基线', rows.filter((r) => used.has(r.bvid)).length, '| 基线外本批新增', fresh.length);
console.log('b6 候选池未用', b6fresh.length, '（已并入 union 供挑选）');
const union = [...fresh, ...b6fresh];
fs.writeFileSync(path.join(ROOT, 'work/douyin-yehua/b7-bili-union.json'), JSON.stringify(union, null, 1), 'utf8');
console.log('union 合计', union.length);

// 只打印和梗真相关的，去掉泛梗百科 / ASMR / 伴奏 等
const GOOD = /野花香|家花没有野花香|jiafei|嘉菲|gulp|杯糕|cupcak|moonwalk|蒙沃克|吞咽/i;
const BAD = /梗百科|十万个梗|梗指南|豆指南|ASMR|asmr|助眠|胃镜|科普|简谱|伴奏|KTV|ktv|尚硅谷|睡觉|催眠|新闻|辟谣/i;
const rel = union.filter((v) => GOOD.test(v.title + ' ' + (v.desc || '')) && !BAD.test(v.title));
console.log('梗相关且非泛梗百科', rel.length);
rel.sort((a, b) => (b.play || 0) - (a.play || 0));
rel.slice(0, 30).forEach((v, i) =>
  console.log(`${i + 1}\t${v.bvid}\t${v.play}\t${String(v.author).slice(0, 14)}\t${v.title.slice(0, 52)}`));
if (log.length) console.log('异常：', log.slice(0, 6).join(' | '));
