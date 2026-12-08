// batch 6 · B 站 view 接口核验：判 code === 0，并取真实标题 / UP 主 / 播放 / 发布时间。
// 用法：node scripts/verify-bili-b6.mjs
import fs from 'node:fs';

const H = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
};

// 人工精选：野花香侧 12 + Gulp/杯糕侧 9
const PICKS = [
  ['BV1NP411v7Vj', '野花香'],
  ['BV1fG41117w5', '野花香'],
  ['BV1Hu4y1V7CB', '野花香'],
  ['BV1CG4y187k5', '野花香'],
  ['BV1mG411j7gK', '野花香'],
  ['BV1oN4y1v7qW', '野花香'],
  ['BV1X24y1w7kW', '野花香'],
  ['BV1zS411N7gf', '野花香'],
  ['BV1nN4y1671z', '野花香'],
  ['BV1Hjp7evEUh', '野花香'],
  ['BV1u8tge3Eog', '野花香'],
  ['BV1Vm4y1M78p', '野花香'],
  ['BV1rpbWzdEAi', 'Gulp'],
  ['BV14EkBYYE69', 'Gulp'],
  ['BV1rTmcBWEGg', 'Gulp'],
  ['BV1kS4y1z7bP', 'Gulp'],
  ['BV1PAfEBgESk', 'Gulp'],
  ['BV1JkyeYEE8W', '野花香+Gulp'],
  ['BV1Q4421S7MM', 'Gulp'],
  ['BV1Jp421D76V', 'Gulp'],
  ['BV1rm411S7rh', 'Gulp'],
];

const out = [];
for (const [bv, tag] of PICKS) {
  let rec = { bv, tag, ok: false };
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + bv, { headers: H });
      const j = await r.json();
      if (j.code === 0 && j.data) {
        rec.ok = true;
        rec.title = j.data.title;
        rec.author = j.data.owner && j.data.owner.name;
        rec.mid = j.data.owner && j.data.owner.mid;
        rec.play = j.data.stat && j.data.stat.view;
        rec.pubdate = j.data.pubdate;
        rec.desc = String(j.data.desc || '').slice(0, 120);
        rec.duration = j.data.duration;
        break;
      }
      rec.err = 'code=' + j.code;
    } catch (e) {
      rec.err = e.message;
    }
    await new Promise((s) => setTimeout(s, 1200 * (i + 1)));
  }
  console.log(
    (rec.ok ? 'OK  ' : 'FAIL') + ' ' + bv + ' | ' + (rec.title || rec.err || '').slice(0, 46) + ' | ' +
      (rec.author || '') + ' | play ' + (rec.play ?? '-')
  );
  out.push(rec);
  await new Promise((s) => setTimeout(s, 400));
}

fs.writeFileSync('evidence/bili-verify-b6.json', JSON.stringify(out, null, 1), 'utf8');
console.log('通过', out.filter((o) => o.ok).length, '/', out.length);
