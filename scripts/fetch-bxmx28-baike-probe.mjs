// 巴啦啦小摸仙（第 28 轮）人物配图候选抓取：百度百科移动端（桌面版 403）。
// 只抓取、不改写、不生成：每条记录保留「候选词 → 最终词条 URL → 词条简介 → 主图 URL」，
// 供人工核对是否张冠李戴。输出 scripts/curated-bxmx28-baike-probe.json。
// 用法：node scripts/fetch-bxmx28-baike-probe.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const NAMES = JSON.parse(process.argv[2] || '[]');

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

const out = [];
for (const name of NAMES) {
  const url = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(name);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
    const html = await r.text();
    const eff = r.url;
    const desc = (html.match(/name="description" content="([^"]*)"/) || [])[1] || '';
    const pics = [...html.matchAll(/https:\/\/bkimg\.cdn\.bcebos\.com\/pic\/([A-Za-z0-9]+)/g)].map((m) => m[1]);
    const uniq = [...new Set(pics)];
    out.push({ name, status: r.status, eff: decodeURIComponent(eff), desc: desc.slice(0, 120), imgHash: uniq[0] || '', alt: uniq.slice(0, 3) });
    console.log(String(name).padEnd(12), r.status, '|', desc.slice(0, 40), '|', uniq[0] ? 'IMG' : '无图', '|', decodeURIComponent(eff).slice(0, 70));
  } catch (e) {
    out.push({ name, status: 0, err: e.message });
    console.log(String(name).padEnd(12), 'ERR', e.message);
  }
  await new Promise((s) => setTimeout(s, 400));
}

fs.writeFileSync(path.join(ROOT, 'scripts', 'curated-bxmx28-baike-probe.json'), JSON.stringify(out, null, 1), 'utf8');
