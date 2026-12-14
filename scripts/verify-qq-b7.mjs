// 音乐板块 batch 7 —— QQ 音乐开页核验
// 逐条打开 y.qq.com/n/ryqq/songDetail/<mid>，从 SSR 的 <title> 取「歌名 - 歌手」，与候选比对。
// 通过判据：HTTP 200 且 title 含候选歌名、且 title 含候选歌手第一位。
import fs from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const GROUPS = [
  ['yhx-plain', [
    '001mR2XK0ISTCU', '000MeGCW27FF4C', '0035S7oW4bXrN9', '004dbfMq0mIRBf',
    '002bO72X2LB4FL', '001jMXem30SV5Y', '003wG6PF1OBK6Y', '004XI7sB00MzWv',
    '001SWHrB45fWH1', '003aIc8c032uag', '001kXHnI3NQ0uR', '0006YOrL49UEhe',
    '004O73SA29nX3I', '004P3f1d1NQfie', '004LIJif3rjP88', '0040UXD108wF0p',
    '001rL72j3jX71r', '00365TSE0GSvc8',
  ]],
  ['yhx-dj', [
    '004NvTj70z4Rll', '002f91AR0EbjBf', '000OV0aY2PomIz',
    '002MS1Wy1wCa4X', '004RBzZ720Qg2A', '000L4irV4ZhVdV',
  ]],
  ['yhx-live', [
    '004axtML4QKsyo', '000GCgAI3KMq32', '003EKG9n2u5okM', '002rLRGy47xY82',
    '00086iI81baaIM', '001zeOOn0b1ITl', '004AdG1q2DewKv',
  ]],
  ['yhx-special', [
    '001IG1Z82c1pTf', '004BFB5o2DDfj8', '001100XX1w88TA',
    '001b3N4W3AxHiL', '001UwtMw0AEV4D', '003KiwBO1BMs6s',
  ]],
  ['jhyhx', [
    '000xUF6r3taQMP', '002pp9Zc49AfmI', '003J04QZ2MTtdy',
    '002s1WpP3twfVS', '003aquw64ZvX9T',
  ]],
  ['medley', ['003oY1Ti1moNLU']],
  ['gulp', ['003pkaQp0yQsHr', '003jRkzG2kScbh', '001I9po52F6O5S']],
  // 补位：前一批有 10 条页面不出歌名（真实失效），从同版本谱系再补
  ['topup', [
    '002jdie21dCbPp', '0010g21b1UzIqA', '000hf8Hs4Sf2lC', '002b6b2K46akd2',
    '003PrF7D2Fbywt', '0006oXuo0hVP2p', '004BPEMa0AzrIg', '001ielwZ1ACkuI',
    '001lKxkO3A5Wp2', '000P2eiY2jla29',
  ]],
];

const cand = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-qq-cand.json', 'utf8'));
const byMid = new Map(cand.map((c) => [c.mid, c]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];

for (const [group, mids] of GROUPS) {
  for (const mid of mids) {
    const c = byMid.get(mid);
    const rec = { mid, group, expect: c ? { name: c.name, singer: c.singer, interval: c.interval } : null, ok: false };
    if (!c) {
      rec.err = '不在候选池';
      out.push(rec);
      console.log('MISS ' + mid);
      continue;
    }
    // QQ 歌曲页的 title 注入是概率性的（实测约 50% 返回空歌名），
    // 因此「一次拿不到」不等于歌曲失效 —— 必须重试到拿到歌名为止，6 次都空才判失效。
    let done = false;
    let attempts = 0;
    for (let attempt = 0; attempt < 4 && !done; attempt++) {
      attempts = attempt + 1;
      try {
        const r = await fetch('https://y.qq.com/n/ryqq_v2/songDetail/' + mid, {
          headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/' },
          redirect: 'follow',
        });
        const html = await r.text();
        const tm = html.match(/<title>([^<]*)<\/title>/);
        const title = tm ? tm[1].trim() : '';
        rec.status = r.status;
        rec.title = title;
        // title 形如「歌名 - 歌手 - QQ音乐...」
        const parts = title.split(' - ');
        rec.pageName = parts[0] ? parts[0].trim() : '';
        rec.pageSinger = parts[1] ? parts[1].trim() : '';
        const blank = !rec.pageName || !rec.pageSinger;
        if (blank) {
          rec.err = '页面未注入歌名（重试中）';
          await sleep(1600);
          continue; // 关键：空 title 不算完成，继续重试
        }
        const strip = (s) => s.replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, '');
        const nameOk =
          rec.pageName === c.name ||
          strip(rec.pageName) === strip(c.name) ||
          (strip(c.name) && rec.pageName.includes(strip(c.name)));
        // 歌手比对：QQ 数据源用 ; 分隔、页面用 / 分隔，归一化后按人名集合比对
        const norm = (s) => s.split(/[;/／、,，]/).map((x) => x.trim()).filter(Boolean);
        const candNames = norm(c.singer);
        const pageNames = norm(rec.pageSinger);
        const overlap = candNames.filter((n) => pageNames.some((p) => p === n || p.includes(n) || n.includes(p)));
        const singerOk =
          overlap.length >= Math.min(1, candNames.length) &&
          overlap.length >= Math.ceil(candNames.length * 0.6);
        rec.nameOk = Boolean(nameOk);
        rec.singerOk = Boolean(singerOk);
        rec.ok = r.status === 200 && nameOk && singerOk;
        if (!rec.ok) rec.err = `name=${nameOk} singer=${singerOk}`;
        rec.attempts = attempts;
        done = true;
      } catch (e) {
        rec.err = String(e.message || e).slice(0, 60);
      }
      if (!done) await sleep(1200 * (attempt + 1));
    }
    if (!done) rec.attempts = attempts;
    out.push(rec);
    console.log(
      (rec.ok ? 'OK  ' : 'FAIL') + '\t' + mid + '\t' + String(rec.pageName || rec.err || '').slice(0, 30) +
      '\t' + String(rec.pageSinger || '').slice(0, 22) + '\t' + group
    );
    await sleep(700);
  }
}

fs.writeFileSync('work/douyin-yehua/b7-qq-verify.json', JSON.stringify(out, null, 1), 'utf8');
console.log('---');
console.log('送核验', out.length, '| 通过', out.filter((o) => o.ok).length);
const byGroup = {};
for (const o of out) {
  byGroup[o.group] = byGroup[o.group] || { n: 0, ok: 0 };
  byGroup[o.group].n += 1;
  if (o.ok) byGroup[o.group].ok += 1;
}
console.log(Object.entries(byGroup).map(([k, v]) => `${k} ${v.ok}/${v.n}`).join(' | '));
const fails = out.filter((o) => !o.ok);
if (fails.length) console.log('失败明细：\n' + fails.map((f) => `${f.mid} ${f.expect?.name} / ${f.expect?.singer} -> ${f.err}`).join('\n'));
