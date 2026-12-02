// 第二十八轮配图抓取：为「巴啦啦小摸仙」30 位新英雄找真实网络图片。
// 来源优先级（按序取第一个可用，全部为真实网络图片，不使用 AI 生成 / 不自绘）：
//   1. 百度百科该人物词条的概述图（走移动端 wapbaike.baidu.com，桌面版 403）
//   2. B 站「巴啦啦小魔仙 + 角色名」检索结果里的视频封面（标题需含角色名，避免张冠李戴）
//   3. 未露脸的 UP 主 → 其 B 站账号头像
// 用法：node scripts/fetch-bxmx28-hero-img.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const OUT = path.join(ROOT, '.tmp', 'bxmx28-img');
fs.mkdirSync(OUT, { recursive: true });

const UA_PC =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const UA_M =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

// 每位英雄：百科检索候选（按序）+ B 站检索词 + 分组
const HEROES = [
  ['游乐王子', ['游乐王子', '游乐 巴啦啦小魔仙'], '游乐王子 巴啦啦小魔仙'],
  ['魔仙小蓝', ['小蓝 巴啦啦小魔仙', '廖景萱'], '小蓝 巴啦啦小魔仙'],
  ['凌美琪', ['凌美琪'], '凌美琪 巴啦啦小魔仙'],
  ['凌美雪', ['凌美雪'], '凌美雪 巴啦啦小魔仙'],
  ['魔仙女王', ['魔仙女王'], '魔仙女王 巴啦啦小魔仙'],
  ['占星魔仙', ['占星魔仙'], '占星魔仙 巴啦啦小魔仙'],
  ['古娜拉黑暗之神', ['古娜拉黑暗之神'], '古娜拉 巴啦啦小魔仙'],
  ['黑魔仙小月', ['小月 巴啦啦小魔仙', '周娇'], '黑魔仙小月 巴啦啦小魔仙'],
  ['严莉莉', ['严莉莉'], '严莉莉 巴啦啦小魔仙'],
  ['玲珑', ['玲珑 巴啦啦小魔仙'], '玲珑 巴啦啦小魔仙 李云龙'],
  ['贝贝', ['贝贝 巴啦啦小魔仙', '贝贝公主'], '贝贝 巴啦啦小魔仙'],
  ['哈莱王后', ['哈莱王后'], '哈莱王后 巴啦啦小魔仙'],
  ['绿魔仙', ['绿魔仙'], '绿魔仙 巴啦啦小魔仙'],
  ['魔仙彩石', ['魔仙彩石'], '魔仙彩石 巴啦啦小魔仙'],
  ['雪菲菲', ['雪菲菲 巴啦啦小魔仙'], '雪菲菲 巴啦啦小魔仙'],
  ['乌芝芝', ['乌芝芝'], '乌芝芝 巴啦啦小魔仙'],
  ['石小龙', ['石小龙'], '石小龙 巴啦啦小魔仙'],
  ['袁奇峰', ['袁奇峰'], '袁奇峰 游乐王子'],
  ['孙侨潞', ['孙侨潞'], '孙侨潞 凌美琪'],
  ['廖景萱', ['廖景萱'], '廖景萱 小蓝'],
  ['刘美含', ['刘美含'], '刘美含 严莉莉'],
  ['周娇', ['周娇'], '周娇 黑魔仙小月'],
  ['王慧', ['王慧 演员'], '王慧 魔仙女王'],
  ['项洪', ['项洪 演员'], '占星魔仙 项洪'],
  ['曾挚', ['曾挚'], '石小龙 曾挚'],
  ['孙蕊', ['孙蕊 演员'], '绿魔仙 孙蕊'],
  ['陈瑶', ['陈瑶 演员'], '陈瑶 魔仙堡女王'],
  ['拉宏桑', ['拉宏桑'], '拉宏桑 魔仙堡女王'],
  ['黄灿灿', ['黄灿灿'], '黄灿灿 小魔仙'],
  ['曼多拉', ['曼多拉', '曼多拉 叶罗丽'], '曼多拉 叶罗丽'],
];

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

const isImage = (buf) => {
  if (!buf || buf.length < 4000) return false;
  const b = buf;
  const jpg = b[0] === 0xff && b[1] === 0xd8;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b.slice(8, 12).toString() === 'WEBP';
  return jpg || png || webp;
};

const download = async (url, headers) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA_PC, Referer: 'https://www.bilibili.com/', ...headers } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (!isImage(buf)) throw new Error('不是图片或体积过小 ' + buf.length);
  return buf;
};

// 1) 百度百科移动端概述图
const baikeMainImg = async (title) => {
  const url = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(title);
  const r = await fetch(url, { headers: { 'User-Agent': UA_M, Accept: 'text/html' }, redirect: 'follow' });
  if (!r.ok) throw new Error('wapbaike HTTP ' + r.status);
  const html = await r.text();
  if (/百度百科错误页|抱歉，没有找到/.test(html)) throw new Error('百科无此词条');
  const m = html.match(/https:\/\/bkimg\.cdn\.bcebos\.com\/pic\/[0-9a-z]+/i);
  if (!m) throw new Error('概述图未找到');
  const real = r.url || url;
  return {
    imgUrl: m[0] + '?x-bce-process=image/resize,m_lfit,w_900,limit_1/quality,Q_85',
    pageUrl: real,
  };
};

// 2) B 站检索封面（标题必须含关键词，避免张冠李戴）
const biliCover = async (kw, mustHave) => {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' +
    encodeURIComponent(kw) +
    '&order=totalrank&page=1&page_size=30';
  const r = await fetch(url, { headers: { 'User-Agent': UA_PC, Referer: 'https://www.bilibili.com/' } });
  const j = await r.json();
  const list = (j.data && j.data.result) || [];
  const hit = list.find((v) => {
    const t = String(v.title || '').replace(/<[^>]+>/g, '');
    return v.pic && (!mustHave || t.includes(mustHave));
  });
  if (!hit) throw new Error('B 站无匹配封面');
  return {
    imgUrl: (hit.pic.startsWith('//') ? 'https:' + hit.pic : hit.pic).replace(/@.*$/, ''),
    pageUrl: 'https://www.bilibili.com/video/' + hit.bvid,
    title: String(hit.title).replace(/<[^>]+>/g, ''),
  };
};

// 3) UP 主头像
const upAvatar = async (kw) => {
  const url =
    'https://api.bilibili.com/x/web-interface/search/type?search_type=bili_user&keyword=' +
    encodeURIComponent(kw) +
    '&page=1&page_size=10';
  const r = await fetch(url, { headers: { 'User-Agent': UA_PC, Referer: 'https://www.bilibili.com/' } });
  const j = await r.json();
  const hit = ((j.data && j.data.result) || [])[0];
  if (!hit) throw new Error('无 UP 主');
  return {
    imgUrl: hit.upic.startsWith('//') ? 'https:' + hit.upic : hit.upic,
    pageUrl: 'https://space.bilibili.com/' + hit.mid,
    title: hit.uname,
  };
};

const manifest = [];
for (const [name, wikiCands, biliKw] of HEROES) {
  const rec = { name, source: '', sourceType: '', pageUrl: '', imgUrl: '', fetchedAt: new Date().toISOString(), tries: [] };
  const fileName = name + '.img';
  const save = (buf) => fs.writeFileSync(path.join(OUT, fileName), buf);

  // 1 百科
  for (const cand of wikiCands) {
    try {
      const got = await baikeMainImg(cand);
      const buf = await download(got.imgUrl, { Referer: 'https://wapbaike.baidu.com/' });
      save(buf);
      Object.assign(rec, {
        source: '百度百科',
        sourceType: 'wapbaike-overview',
        pageUrl: got.pageUrl,
        imgUrl: got.imgUrl,
        bytes: buf.length,
      });
      rec.tries.push('baike:' + cand + ':ok');
      break;
    } catch (e) {
      rec.tries.push('baike:' + cand + ':' + e.message);
    }
    await sleep(300);
  }

  // 2 B 站封面
  if (!rec.sourceType) {
    try {
      const kw = biliKw.split(' ')[0];
      const got = await biliCover(biliKw, kw);
      const buf = await download(got.imgUrl, { Referer: got.pageUrl });
      save(buf);
      Object.assign(rec, {
        source: '哔哩哔哩视频封面',
        sourceType: 'bili-cover',
        pageUrl: got.pageUrl,
        imgUrl: got.imgUrl,
        title: got.title,
        bytes: buf.length,
      });
    } catch (e) {
      rec.tries.push('bili:' + e.message);
    }
    await sleep(340);
  }

  // 3 UP 主头像
  if (!rec.sourceType) {
    try {
      const got = await upAvatar(biliKw.split(' ')[0]);
      const buf = await download(got.imgUrl, { Referer: got.pageUrl });
      save(buf);
      Object.assign(rec, {
        source: '哔哩哔哩 UP 主头像',
        sourceType: 'bili-avatar',
        pageUrl: got.pageUrl,
        imgUrl: got.imgUrl,
        title: got.title,
        bytes: buf.length,
      });
    } catch (e) {
      rec.tries.push('avatar:' + e.message);
    }
  }

  console.log(rec.sourceType ? 'OK  ' : 'FAIL', name.padEnd(10), rec.sourceType || rec.tries.slice(-2).join(' ; '));
  manifest.push(rec);
  await sleep(300);
}

fs.writeFileSync(path.join(ROOT, 'evidence', 'bxmx28-hero-img-raw.json'), JSON.stringify(manifest, null, 1), 'utf8');
const ok = manifest.filter((m) => m.sourceType).length;
console.log(`\n抓取完成：${ok}/${manifest.length} 成功`);
