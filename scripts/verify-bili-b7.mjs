// 音乐板块 batch 7 · B 站示例作品批量核验
// 用途：本轮 60+ 个新条目每个都要配 1 条全局唯一的二创示例（门禁：示例 id 全批唯一），
// 所以先把候选池里最相关的一批 BV 逐条过 view 接口，通过后才能进库。
import fs from 'node:fs';

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pool = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-bili-pickpool.json', 'utf8'));
const base = JSON.parse(fs.readFileSync('work/douyin-yehua/baseline-b7.json', 'utf8'));
const used = new Set([...base.biliBv, ...base.exampleIds].map(String));

// 合规：标题命中这些就整条丢弃（不因扩量放宽）
const BANNED =
  /裸|床戏|吻戏|魅魔|诱惑|擦边|性暗示|亲热|出轨|身材|黑历史|八卦|暴露|性感|内衣|夜店|酒吧|怀孕|同居|Pornstar|Pussy|PUSSY|Pu\$\$|Cum|Sex|SEX|Ass\b|Smack My|Nude|OnlyFans|媚|骚|擦|欲\b/;
// 类型：泛梗百科 / ASMR / 伴奏 / 教程 / 直播回放 一律不要
const BADTYPE = /梗百科|十万个梗|梗指南|豆指南|ASMR|asmr|助眠|胃镜|简谱|伴奏|KTV|ktv|尚硅谷|催眠|辟谣|报道|新闻|教学|教程|直播回放|reaction|REACTION/;
// 相关性：标题里必须出现梗本体词
const REL = /野花香|家花没有野花香|家花不如野花香|jiafei|嘉菲|gulp|杯糕|cupcak|蒙沃克|野Flower香|野花っぽいな/i;

const cands = pool
  .filter((v) => !used.has(v.bvid))
  .filter((v) => REL.test(v.title))
  .filter((v) => !BANNED.test(v.title) && !BADTYPE.test(v.title))
  .sort((a, b) => (b.play || 0) - (a.play || 0));

console.log('清洗后候选', cands.length);
const N = Math.min(96, cands.length);
const picked = cands.slice(0, N);
fs.writeFileSync('work/douyin-yehua/b7-bili-tov.json', JSON.stringify(picked, null, 1), 'utf8');

const out = [];
for (const v of picked) {
  const rec = { bvid: v.bvid, title: v.title, author: v.author, play: v.play, ok: false };
  for (let i = 0; i < 4 && !rec.ok; i++) {
    try {
      const r = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + v.bvid, { headers: H });
      const t = await r.text();
      if (!t.startsWith('{')) throw new Error('非 JSON');
      const j = JSON.parse(t);
      if (j.code === 0 && j.data) {
        rec.ok = true;
        rec.realTitle = j.data.title;
        rec.realAuthor = j.data.owner && j.data.owner.name;
        rec.realPlay = j.data.stat && j.data.stat.view;
        rec.duration = j.data.duration;
        rec.pubdate = j.data.pubdate;
      } else {
        rec.err = 'code=' + j.code;
      }
    } catch (e) {
      rec.err = String(e.message || e).slice(0, 40);
    }
    if (!rec.ok) await sleep(1300 * (i + 1));
  }
  out.push(rec);
  process.stdout.write((rec.ok ? 'ok ' : 'XX ') + v.bvid + ' ' + String(rec.realTitle || rec.err).slice(0, 40) + '\n');
  await sleep(380);
}

fs.writeFileSync('work/douyin-yehua/b7-bili-verify.json', JSON.stringify(out, null, 1), 'utf8');
console.log('---');
console.log('送核验', out.length, '| 通过', out.filter((o) => o.ok).length);
