// 第二十八轮配图落位：把 .tmp/bxmx28-out 下的 256x256 规范图同步到五处 img 目录，
// 并写 scripts/curated-bxmx28-hero-images.json（来源 URL + 来源类型 + 获取时间，供溯源审计）。
// 用法：node scripts/apply-bxmx28-hero-img.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const ROOT = path.join(import.meta.dirname, '..');
const SRC = path.join(ROOT, '.tmp', 'bxmx28-out');
// 小程序端不放 PNG：pkg-hero 分包只收 112px webp（由 scripts/build-weapp-hero-img.py 生成），
// 这里只同步四个 PNG 目录，避免把 90KB 的 PNG 塞进 2MB 分包。
const DIRS = [
  'src/renderer/img',
  'www/img',
  'www-web/img',
  'linyu-server/public/img',
];

const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', 'bxmx28-hero-img-raw.json'), 'utf8'));
const heroes = requireHeroes();
function requireHeroes() {
  const p = path.join(ROOT, 'src/core/lore-extra28.js');
  delete require.cache[p];
  return require(p).heroes;
}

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
  path.join(ROOT, 'scripts', 'curated-bxmx28-hero-images.json'),
  JSON.stringify(plan, null, 1),
  'utf8'
);
console.log('配图落位完成：', n, '张 ×', DIRS.length, '处目录');

// 体积检查（小程序分包上限 2MB，这里只看本批新增）
const outBytes = fs.readdirSync(SRC).reduce((s, f) => s + fs.statSync(path.join(SRC, f)).size, 0);
console.log('本批图片总字节：', (outBytes / 1024).toFixed(0), 'KB');
