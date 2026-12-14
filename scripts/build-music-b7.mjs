// 音乐板块 batch 7 落库 v2：示例池按「同梗」严格配对。
// v1 的问题：示例池按播放量排序后被杯糕 / jiafei 系占满，野花香条目配到了不相干的视频。
// v2 规则：野花香系条目只用「真实标题含野花香/家花」且核验通过的作品；Gulp 条目只用 gulp 系。
// 池子不够就少收条目 —— 宁可不收，不配假示例。
import fs from 'node:fs';

const DATA = 'src/core/music-douyin.json';
const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const base = JSON.parse(fs.readFileSync('work/douyin-yehua/baseline-b7.json', 'utf8'));

const qqVerify = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-qq-verify.json', 'utf8'));
const biliVerify = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-bili-verify.json', 'utf8'));
const yhxVerify = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-bili-verify-yhx.json', 'utf8'));
const dyVerify = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-dy-verify.json', 'utf8'));
const neVerify = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-ne-verify.json', 'utf8'));
const dyPicks = JSON.parse(fs.readFileSync('work/douyin-yehua/b7-dy-picks.json', 'utf8'));

const TODAY = '2026-12-14';
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// 野花香系里不能当「二创示例」的类型：影视剪辑 / 广场舞教学 / 车载串烧 / 素材搬运 / 擦边
const REJECT_YHX = new Set([
  'BV1DL4y1b7UB', // 广场舞教学
  'BV1bh4y1H7Um', // 车载 DJ 串烧
  'BV1iG411F7Pc', // 糖豆广场舞
  'BV1ga411F7kn', // 广场舞教学
  'BV1z4411C78i', // 曳步舞教学
  'BV1xHStB1EYL', // DJ 舞曲串烧
  'BV1g1iDBHEZE', // 老猫成名曲串烧
  'BV1Ag4y1o7LJ', // 绿幕素材搬运
  'BV1ZP41127AS', // 随机舞蹈现场
  'BV14K4y1B7kd', // 广场舞合集
  'BV1Wjx6eyEXa', // 影视剧剪辑
  'BV1zQ4y1L7zV', // 广场舞
  'BV1Sf4y127Df', // 舞蹈教学
  'BV1qR4y1M7xP', // 广场舞
  'BV1j64y1V7zs', // 车载 DJ 串烧
  'BV1nu411f7P8', // 广场舞教学
  'BV1X7411u73i', // 广场舞
  'BV1B7LJ64EEq', // 梁朝伟电影剪辑
  'BV1TvJg6ZES5', // 影视剧剪辑
  'BV16m4y1C79Y', // 「美女热舞」擦边向
  'BV1Li4y1z7LW', // 车载 DJ 串烧
]);

// B 站条目自己占用的 BV
const BILI_ITEM_BV = [
  'BV16fcseYEzu', // 野花香但是还是会想你
  'BV13P411m7hX', // Flower+ikun+野花香
  'BV1jE421g7wX', // 野花香2.0
  'BV1XuPTzPEXR', // 三gulp演绎
  'BV1qM1bYFE4s', // 法语版野花香
  'BV1di4y1h7ah', // 野花香童谣
];

const mk = (v) => ({
  bvid: v.bvid,
  title: norm(v.realTitle),
  author: norm(v.realAuthor),
  play: v.realPlay || 0,
  duration: v.duration || null,
});

const usedBv = new Set([...base.exampleIds.filter((x) => /^BV/.test(x)), ...BILI_ITEM_BV]);

const yhxPool = yhxVerify
  .filter((v) => v.ok && !usedBv.has(v.bvid) && !REJECT_YHX.has(v.bvid))
  .map(mk)
  .sort((a, b) => b.play - a.play);
const gulpPool = biliVerify
  .filter((v) => v.ok && /gulp/i.test(v.realTitle) && !usedBv.has(v.bvid))
  .map(mk)
  .sort((a, b) => b.play - a.play);

console.log('野花香系示例池', yhxPool.length, '| gulp 示例池', gulpPool.length);

const takeYhx = () => yhxPool.shift() || null;
const takeGulp = () => gulpPool.shift() || null;

function mkExample(ex, musicName, isGulp) {
  const what = isGulp ? 'Gulp 吞咽音' : /家花/.test(musicName) ? '《家花没有野花香》' : '《野花香》';
  return {
    title: ex.title,
    author: ex.author,
    type: 'video',
    video_url: 'https://www.bilibili.com/video/' + ex.bvid,
    aweme_id: ex.bvid,
    play_count: ex.play,
    like_count: null,
    duration: ex.duration,
    meme_point: `${ex.title.slice(0, 26)}｜B 站「${ex.author}」用${what}当二创底料，播放 ${ex.play}`,
    music_used: musicName,
  };
}

const styleOf = (name) => {
  const s = [];
  if (/DJ|舞曲|弹鼓|劲爆|动感摇|慢摇|车载|律动/.test(name)) s.push('DJ版');
  if (/Remix|Rmx|混编|改编/.test(name)) s.push('Remix');
  if (/Live|现场/.test(name)) s.push('现场版');
  if (/翻唱|合唱|男声|女声/.test(name)) s.push('翻唱');
  if (/广场舞|吉特巴/.test(name)) s.push('广场舞');
  if (/国际版/.test(name)) s.push('跨界改编');
  if (/版$|版\)/.test(name)) s.push('版本变体');
  if (!s.length) s.push('翻唱');
  return s.slice(0, 3);
};

const newItems = [];

// ============ 1) B 站 6 条（先分配，保证有示例）============
const biliMeta = {
  BV16fcseYEzu: { name: '野花香但是还是会想你', style: ['缝合', '缝合双曲', '电音'] },
  BV13P411m7hX: { name: '《Flower+ikun+野花香》', style: ['缝合', '三曲缝合'] },
  BV1jE421g7wX: { name: '野花香2.0', style: ['续作', '二创'] },
  BV1XuPTzPEXR: { name: '三gulp演绎', style: ['Gulp', '鬼畜'] },
  BV1qM1bYFE4s: { name: '法语版《野花香》', style: ['外语翻唱', '空耳'] },
  BV1di4y1h7ah: { name: '野花香童谣（完整版）', style: ['Jiafei', '童谣改编'] },
};
for (const bv of BILI_ITEM_BV) {
  const srcRaw = biliVerify.find((v) => v.bvid === bv && v.ok);
  if (!srcRaw) throw new Error('B 站条目源数据缺失：' + bv);
  const src = mk(srcRaw);
  const meta = biliMeta[bv];
  const isGulp = /gulp/i.test(meta.name);
  const ex = isGulp ? takeGulp() || takeYhx() : takeYhx();
  if (!ex) throw new Error('示例池枯竭（B 站 ' + bv + '）');
  newItems.push({
    id: 'bili7_' + bv.toLowerCase(),
    source: 'bilibili',
    name: meta.name,
    author: src.author,
    en_name: null,
    type: 'video',
    tag: isGulp ? 'Gulp' : '野花香',
    style: meta.style,
    music_url: 'https://www.bilibili.com/video/' + bv,
    music_id: null,
    platform_id: bv,
    share_url: null,
    search_keyword: isGulp ? 'gulp 二创' : '野花香 二创',
    usage_count: String(src.play),
    verified_at: TODAY,
    examples: [mkExample(ex, meta.name, isGulp)],
  });
}

// ============ 2) 抖音 5 条 ============
const DY_META = {
  '7594962745863179051': { tag: '野花香', style: ['山歌改编', '口播'] },
  '7594670798721878820': { tag: '野花香', style: ['山歌改编', '翻唱'] },
  '7482374691840133915': { tag: '野花香', style: ['DJ版', '剪辑'] },
  '7270148189976595261': { tag: '野花香', style: ['Jiafei', '欧美梗'] },
  '7502723560088111908': { tag: '野花香', style: ['Jiafei', '真人模仿'] },
};
const DY_DROP = new Set(['6912131275763484686']); // 真实作者「莫斯满/老猫」已达 2 条上限
for (const p of dyPicks) {
  if (DY_DROP.has(p.mid)) continue;
  const mv = dyVerify.music[p.mid];
  const vv = dyVerify.videos[p.aweme];
  if (!mv || !mv.music_ok) continue;
  const realName = norm(mv.music_title) || p.music;
  const realAuthor = norm(mv.music_author) || p.author;
  newItems.push({
    id: 'yhx7_dy_' + p.mid.slice(-6),
    source: 'douyin',
    name: realName,
    author: realAuthor,
    en_name: null,
    type: 'music',
    tag: DY_META[p.mid].tag,
    style: DY_META[p.mid].style,
    music_url: 'https://www.douyin.com/music/' + p.mid,
    music_id: p.mid,
    platform_id: null,
    share_url: null,
    search_keyword: '野花香 二创',
    usage_count: (mv.usage_count === null || mv.usage_count === undefined) ? null : String(mv.usage_count),
    verified_at: TODAY,
    examples: [
      {
        title: norm(vv && vv.video_desc).slice(0, 60) || '该音源下的二创作品',
        author: realAuthor,
        type: 'video',
        video_url: 'https://www.douyin.com/video/' + p.aweme,
        aweme_id: p.aweme,
        play_count: null,
        like_count: String(p.digg),
        duration: null,
        meme_point: `${norm(p.desc).slice(0, 30) || '原声二创'}｜用「${realName}」当底料，该音源下作品 ${p.n} 条、最高点赞 ${p.digg}`,
        music_used: realName,
      },
    ],
  });
}

// ============ 3) 网易云 4 条 ============
for (const v of neVerify.filter((x) => x.ok)) {
  const isJhy = /家花没有野花香/.test(v.name);
  const ex = takeYhx();
  if (!ex) throw new Error('示例池枯竭（网易云 ' + v.id + '）');
  newItems.push({
    id: 'ne7_' + v.id,
    source: 'netease',
    name: norm(v.name),
    author: norm(v.artists),
    en_name: null,
    type: 'music',
    tag: '野花香',
    style: /DJ|Dj/i.test(v.name) ? ['DJ版'] : ['翻唱'],
    music_url: 'https://music.163.com/song?id=' + v.id,
    music_id: v.id,
    platform_id: v.id,
    share_url: null,
    search_keyword: isJhy ? '家花没有野花香 DJ' : '野花香 DJ',
    usage_count: (v.commentCount === null || v.commentCount === undefined) ? null : String(v.commentCount),
    verified_at: TODAY,
    examples: [mkExample(ex, norm(v.name), false)],
  });
}

// ============ 4) QQ 音乐（受示例池限制，池空即停）============
const QQ_DROP = new Set(['004BFB5o2DDfj8', '000P2eiY2jla29']); // 作者已达上限
const qqItems = qqVerify.filter((v) => v.ok && !QQ_DROP.has(v.mid));
let qqAdded = 0;
for (const v of qqItems) {
  const name = norm(v.expect.name);
  const isGulp = /gulp/i.test(name);
  const isJhy = /家花没有野花香|劝君莫贪/.test(name);
  const ex = isGulp ? takeGulp() || takeYhx() : takeYhx();
  if (!ex) { console.log('示例池用尽，QQ 停在', v.mid, name); break; }
  qqAdded += 1;
  newItems.push({
    id: 'qq_' + v.mid.toLowerCase(),
    source: 'qqmusic',
    name,
    author: norm(v.expect.singer),
    en_name: null,
    type: 'music',
    tag: isGulp ? 'Gulp' : '野花香',
    style: styleOf(name),
    music_url: 'https://y.qq.com/n/ryqq/songDetail/' + v.mid,
    music_id: v.mid,
    platform_id: v.mid,
    share_url: null,
    search_keyword: isGulp ? 'gulp' : isJhy ? '家花没有野花香' : '野花香',
    usage_count: null,
    verified_at: TODAY,
    examples: [mkExample(ex, name, isGulp)],
  });
}
console.log('QQ 实收', qqAdded, '/ 候选', qqItems.length);

// ============ 校验与写库 ============
const slugSet = new Set(data.items.map((i) => i.id));
for (const it of newItems) {
  if (slugSet.has(it.id)) throw new Error('slug 冲突：' + it.id);
  slugSet.add(it.id);
}
const exIdSet = new Set(base.exampleIds);
for (const it of newItems) {
  for (const e of it.examples) {
    if (exIdSet.has(e.aweme_id)) throw new Error('示例 id 与基线冲突：' + e.aweme_id);
    exIdSet.add(e.aweme_id);
  }
}
const ac = { ...base.authorCount };
for (const it of newItems) ac[it.author] = (ac[it.author] || 0) + 1;
const over = Object.entries(ac).filter(([, n]) => n > 2);
if (over.length) throw new Error('作者超限：' + over.map(([a, n]) => a + '×' + n).join(','));
const BANNED = ['擦边', '性暗示', '裸', '床', '魅魔', '诱惑'];
const dirty = newItems.filter((it) =>
  BANNED.some((w) => [it.name, it.search_keyword, ...it.examples.map((e) => e.title + e.meme_point)].join(' ').includes(w)));
if (dirty.length) throw new Error('擦边词命中：' + dirty.map((i) => i.id).join(','));

data.items = data.items.concat(newItems);
data.batch = 7;
data.collected_at = TODAY;
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + '\n', 'utf8');

const bySrc = {};
for (const it of newItems) bySrc[it.source] = (bySrc[it.source] || 0) + 1;
console.log('新增', newItems.length, JSON.stringify(bySrc));
console.log('数据集总量', data.items.length, '| 示例总数', data.items.reduce((n, i) => n + i.examples.length, 0));
console.log('示例池剩余：野花香', yhxPool.length, '| gulp', gulpPool.length);
