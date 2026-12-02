// 第二十八轮采集：巴啦啦小魔仙（社区空耳写法「巴啦啦小摸仙」）相关公开视频。
// 只取 B 站公开检索接口返回的标题 / 简介 / 封面 / 发布时间 / UP 主，落 corpus 与 evidence，正文不改写。
// 关键词矩阵按三层梗源组织：A 空耳口音 / B 咒语体系 / C 角色与名场面，另加 D 游戏分区交叉检索。
// 用法：node scripts/harvest-bxmx28.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const KW = [
  // A. 空耳 / 塑料普通话口音
  '巴啦啦小摸仙', '摸仙堡', '魔仙堡口音', '雨女无瓜', '要泥寡', '摸仙彩石', '摸仙踩石',
  '摸仙女王', '小pong友', '游讷娃子', '至知之谜', '巴啦啦小魔仙 口胡', '巴啦啦小魔仙 空耳',
  '巴啦啦小魔仙 塑料普通话', '魔仙堡 方言', '扎心摸仙', '摸仙女娃', '巴啦啦小魔仙 鬼畜',
  // B. 咒语体系
  '巴啦啦能量', '巴啦啦能量 咒语', '古娜拉黑暗之神', '魔仙变身 咒语', '小魔仙全身变',
  '黑魔变身', '魔动枪 古他那', '巴啦啦小魔仙 咒语大全', '魔仙堡 咒语 合集',
  '巴啦啦小魔仙 变身', '双子变身 贝贝', '魔仙极光', '黑魔仙 咒语',
  // C. 角色与名场面
  '游乐王子', '魔仙小蓝', '凌美琪', '凌美雪', '魔仙女王', '占星魔仙', '古娜拉',
  '严莉莉', '黑魔仙小月', '哈莱王后', '贝贝 小魔仙', '玲珑 小魔仙', '石小龙',
  '程老师 小魔仙', '牛奶 小魔仙', '教学魔仙', '春风 秋雨 小魔仙', '曼多拉',
  '袁奇峰', '游乐王子 口胡', '游乐王子 茶包', '游乐王子 雨女无瓜', '魔仙堡女王 陈瑶',
  '巴啦啦小魔仙 名场面', '巴啦啦小魔仙 台词', '巴啦啦小魔仙 演员',
  // D. 游戏分区交叉（通讯录英雄常玩）
  '巴啦啦小魔仙 淋语', '摸仙堡 淋语', '雨女无瓜 淋语', '巴啦啦小魔仙 通讯录',
  '摸仙 阴阳师', '摸仙 原神', '小魔仙 王者荣耀', '巴啦啦小魔仙 二创',
];

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const out = {};
const lines = [];
const seen = new Set();

const fetchKw = async (kw, order) => {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
    encodeURIComponent(kw) +
    '&order=' + order + '&page=1&page_size=30';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: H });
      if (r.status === 412) throw new Error('412 banned');
      const j = await r.json();
      if (j.code === -412) throw new Error('412 banned');
      return (j.data && j.data.result) || [];
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((s) => setTimeout(s, 1500 * (attempt + 1)));
    }
  }
  return [];
};

for (const kw of KW) {
  const key = kw + '|' + 'pubdate';
  try {
    const res = await fetchKw(kw, 'pubdate');
    const resHot = await fetchKw(kw, 'totalrank');
    out[key] = res.map((v) => ({
      bvid: v.bvid,
      title: String(v.title || '').replace(/<[^>]+>/g, ''),
      author: v.author,
      mid: v.mid,
      play: v.play,
      pic: v.pic,
      desc: String(v.description || '').slice(0, 300),
      pubdate: v.pubdate,
    }));
    out[kw + '|totalrank'] = resHot.map((v) => ({
      bvid: v.bvid,
      title: String(v.title || '').replace(/<[^>]+>/g, ''),
      author: v.author,
      mid: v.mid,
      play: v.play,
      pic: v.pic,
      desc: String(v.description || '').slice(0, 300),
      pubdate: v.pubdate,
    }));
    const all = out[key];
    for (const v of all) {
      if (!v.title) continue;
      if (seen.has(v.bvid)) continue;
      seen.add(v.bvid);
      lines.push(`${kw}\t${v.title}\t${v.author}\t${v.play}\t${v.bvid}\t${v.pubdate}`);
      if (v.desc) lines.push(`${kw}\tDESC\t${v.desc.replace(/\s+/g, ' ')}`);
    }
    console.log(kw.padEnd(22), '=>', res.length, '| 累计', seen.size);
  } catch (e) {
    out[key] = [];
    console.log(kw.padEnd(22), 'ERR', e.message);
  }
  await new Promise((s) => setTimeout(s, 340));
}

fs.mkdirSync(path.join(ROOT, 'corpus'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'evidence'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'evidence', `bili-search-bxmx28-${stamp}.json`),
  JSON.stringify({ stamp, kw: KW, data: out }, null, 1),
  'utf8'
);
fs.writeFileSync(path.join(ROOT, 'corpus', `corpus-bili-bxmx28-${stamp}.txt`), lines.join('\n') + '\n', 'utf8');
console.log('DONE 去重视频', seen.size, '| 语料行', lines.length);
