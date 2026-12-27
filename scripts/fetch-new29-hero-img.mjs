// 第二十九轮配图抓取：只取真实公开图片，不生成、不绘制、不占位。
// 路径优先级：
//   1) B 站主窗口内标题含角色名的视频封面（evidence/bili-search-new29-recent.json 里的 pic）
//   2) 百度百科移动端词条主图（wapbaike，需页面正文命中角色名）
// 每张图登记 来源 URL + 类型 + 获取时间 -> evidence/new29-hero-img-raw.json
// 用法：node scripts/fetch-new29-hero-img.mjs
import fs from 'node:fs';

const RAW = '.tmp/new29-img';
fs.mkdirSync(RAW, { recursive: true });

const UA_D = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const UA_M = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

const heroes = JSON.parse(fs.readFileSync('.tmp/new29-heroes.json', 'utf8'));
const recent = JSON.parse(fs.readFileSync('evidence/bili-search-new29-recent.json', 'utf8'));

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const isImg = (b) => b && b.length > 3000 && ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50));

async function dl(url, ref) {
  const r = await fetch(url, { headers: { 'User-Agent': UA_D, Referer: ref || 'https://www.bilibili.com/' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!isImg(b)) throw new Error('not image ' + b.length);
  return b;
}

// 选一个标题含角色名的窗口视频（播放量降序）
function pickVideo(name) {
  const hits = recent.filter((v) => String(v.title || '').includes(name));
  hits.sort((a, b) => (b.play || 0) - (a.play || 0));
  return hits[0] || null;
}

async function fromBili(h) {
  const v = pickVideo(h.name);
  if (!v || !v.pic) return null;
  const imgUrl = String(v.pic).startsWith('//') ? 'https:' + v.pic : v.pic;
  const page = 'https://www.bilibili.com/video/' + v.bvid;
  for (let i = 0; i < 3; i++) {
    try {
      const buf = await dl(imgUrl, page);
      return { buf, meta: { source: '哔哩哔哩视频封面', sourceType: 'bili-cover', pageUrl: page, imgUrl, title: String(v.title).slice(0, 80), bvid: v.bvid } };
    } catch (e) {
      await sleep(800 * (i + 1));
    }
  }
  return null;
}

async function fromBaike(h) {
  const url = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(h.name);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA_M } });
    const html = await r.text();
    if (!html.includes(h.name)) return null;
    const m = html.match(/https:\/\/bkimg\.cdn\.bcebos\.com\/pic\/[0-9a-z]+/i);
    if (!m) return null;
    const imgUrl = m[0] + '?x-bce-process=image/resize,m_lfit,w_900,limit_1/quality,Q_85';
    for (let i = 0; i < 2; i++) {
      try {
        const buf = await dl(imgUrl, 'https://wapbaike.baidu.com/');
        return { buf, meta: { source: '百度百科', sourceType: 'wapbaike-overview', pageUrl: r.url, imgUrl, title: '', bvid: '' } };
      } catch (e) {
        await sleep(700);
      }
    }
  } catch (e) {
    /* fallthrough */
  }
  return null;
}

const rawMeta = [];
for (const h of heroes) {
  let got = await fromBaike(h);
  if (!got) got = await fromBili(h);
  if (got) {
    fs.writeFileSync(`${RAW}/${h.name}.img`, got.buf);
    rawMeta.push({ name: h.name, file: `${h.name}.img`, bytes: got.buf.length, ...got.meta, fetchedAt: new Date().toISOString() });
    console.log('OK  ', h.name.padEnd(8), got.meta.source, got.meta.bvid || '');
  } else {
    console.log('MISS', h.name);
  }
  await sleep(350);
}
fs.writeFileSync('evidence/new29-hero-img-raw.json', JSON.stringify(rawMeta, null, 1), 'utf8');
console.log('取到', rawMeta.length, '/', heroes.length);
