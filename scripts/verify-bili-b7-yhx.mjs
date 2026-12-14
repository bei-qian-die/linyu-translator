// batch 7 追加核验：只取「标题就是野花香系」的 B 站作品当示例池。
// 起因：第一轮 96 条按播放量排序，被杯糕 / jiafei 系占满，导致野花香条目配到不相干的示例。
import fs from 'node:fs';

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pool = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-bili-pickpool.json', 'utf8'));
const base = JSON.parse(fs.readFileSync('work/douyin-yehua/baseline-b7.json', 'utf8'));
const prev = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-bili-verify.json', 'utf8'));
const used = new Set([...base.biliBv, ...base.exampleIds].map(String));
const done = new Set(prev.filter((x) => x.ok).map((x) => x.bvid));

const BANNED =
  /裸|床戏|吻戏|魅魔|诱惑|擦边|性暗示|亲热|出轨|身材|黑历史|八卦|暴露|性感|内衣|夜店|酒吧|怀孕|同居|Pornstar|Pussy|PUSSY|Pu\$\$|Cum|Sex|SEX|Ass\b|Smack My|Nude|OnlyFans|媚|骚|欲\b/;
// 串烧 / 合辑 / 教学 / 广场舞分解 都不是二创作品，不能当示例
const BADTYPE = /串烧|合辑|精选|教学|分解|健身操|广场舞教学|车载DJ串烧|字幕|歌词版|纯享/;

const rows = pool
  .filter((v) => !used.has(v.bvid) && !done.has(v.bvid))
  .filter((v) => /野花香|家花没有野花香|家花不如野花香|野Flower香/i.test(v.title))
  .filter((v) => !BANNED.test(v.title) && !BADTYPE.test(v.title))
  .sort((a, b) => (b.play || 0) - (a.play || 0));

console.log('野花香系待核验', rows.length);
const picked = rows.slice(0, 84);

const out = [];
for (const v of picked) {
  const rec = { bvid: v.bvid, source: 'pool', ok: false };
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
      } else rec.err = 'code=' + j.code;
    } catch (e) {
      rec.err = String(e.message || e).slice(0, 40);
    }
    if (!rec.ok) await sleep(1300 * (i + 1));
  }
  // 真实标题不带野花香的一律不要（防标题党）
  if (rec.ok && !/野花香|家花/.test(rec.realTitle)) rec.ok = false, rec.err = '真实标题不含梗';
  out.push(rec);
  process.stdout.write((rec.ok ? 'ok ' : 'XX ') + v.bvid + ' ' + String(rec.realTitle || rec.err).slice(0, 42) + '\n');
  await sleep(330);
}

fs.writeFileSync('work/douyin-yehua/b7-bili-verify-yhx.json', JSON.stringify(out, null, 1), 'utf8');
console.log('---');
console.log('送核验', out.length, '| 通过', out.filter((o) => o.ok).length);
