// 第二十九轮配图落位：把 .tmp/new29-out 下的 256x256 规范图同步到四处 PNG 目录
// （小程序端只收 112px webp，由 scripts/build-weapp-hero-img.py 统一生成，不放 PNG），
// 并写 scripts/curated-new29-hero-images.json（来源 URL + 来源类型 + 获取时间，供溯源审计）。
// 用法：node scripts/apply-new29-hero-img.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const SRC = path.join(ROOT, '.tmp', 'new29-out');
const DIRS = [
  'src/renderer/img',
  'www/img',
  'www-web/img',
  'linyu-server/public/img',
];

const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', 'new29-hero-img-raw.json'), 'utf8'));
const heroesPath = path.join(ROOT, '.tmp', 'new29-heroes.json');
const heroes = JSON.parse(fs.readFileSync(heroesPath, 'utf8'));

const plan = {};
let n = 0;
for (const h of heroes) {
  const file = path.basename(h.img || '');
  const src = path.join(SRC, file);
  if (!fs.existsSync(src)) {
    console.log('MISS', h.name, file);
    continue;
  }
  const meta = raw.find((m) => m.name === h.name) || {};
  for (const d of DIRS) {
    fs.mkdirSync(path.join(ROOT, d), { recursive: true });
    fs.copyFileSync(src, path.join(ROOT, d, file));
  }
  plan[h.name] = {
    img: h.img,
    source: meta.source || '',
    sourceType: meta.sourceType || '',
    pageUrl: meta.pageUrl || '',
    imgUrl: meta.imgUrl || '',
    title: meta.title || '',
    fetchedAt: meta.fetchedAt || '',
  };
  n++;
}

fs.writeFileSync(
  path.join(ROOT, 'scripts', 'curated-new29-hero-images.json'),
  JSON.stringify(plan, null, 1),
  'utf8'
);
console.log('配图落位完成：', n, '张 ×', DIRS.length, '处目录');
