// batch 6 落库：把三平台核验通过的新增条目追加进 src/core/music-douyin.json。
// 只追加，存量 181 条一条都不改。
// 用法：node scripts/build-music-b6.mjs
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'src/core/music-douyin.json');
const WORK = path.join(ROOT, 'work/douyin-yehua');
const ds = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const baseIds = new Set(ds.items.map((i) => i.id));

const reviveBigId = (k, v, ctx) =>
  typeof v === 'number' && ctx && typeof ctx.source === 'string' && /^\d{16,}$/.test(ctx.source) ? ctx.source : v;
const pool = JSON.parse(fs.readFileSync(path.join(WORK, 'pool_login.json'), 'utf8'), reviveBigId);
const poolById = new Map(pool.map((r) => [String(r.id), r]));

const dyVerify = JSON.parse(fs.readFileSync(path.join(WORK, 'b6-verify.json'), 'utf8'));
const dyRetry = JSON.parse(fs.readFileSync(path.join(WORK, 'b6-verify-retry.json'), 'utf8'));
const biliVerify = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/bili-verify-b6.json'), 'utf8'));
const biliExtra = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/bili-verify-b6-extra.json'), 'utf8'));
const neVerify = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/netease-verify-b6.json'), 'utf8'));

const unesc = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// ---------- 抖音 ----------
// [music_id, slug, tag, style[], search_keyword, aweme_id, meme_point]
const DY = [
  ['7575320698923551539', 'yhx6_bamei_shange', '野花香', ['山歌改编', 'DJ', '土味'], '野花香 二创', '7587654403948055857',
    '把野花香改成山歌调，「是个男人他都想尝一尝」唱得一本正经'],
  ['7451102956444732170', 'gulp6_tinggeng_jiafei', 'Gulp', ['Jiafei', 'meme', '剪辑'], 'jiafei', '7453015121556704570',
    'cupcakke 的 gulp 卡点配上 jiafei 尖叫表情，一帧一个表情包'],
  ['7421879706227182372', 'gulp6_maowang_diwurenge', 'Gulp', ['第五人格', '游戏整活', 'gulp'], 'gulp 卡点', '7421879871888051475',
    '第五人格对局里硬塞 gulp 音效，人机队友的反应比音效还离谱'],
  ['7424100167262571283', 'gulp6_sunkaxi_shili', 'Gulp', ['Jiafei', '抽象', '字幕'], 'jiafei gulp', '7433769847806364940',
    '「疑似失去所有的力气和手段」配杯糕姐表情，摆烂专用字幕模板'],
  ['7079381666282834696', 'yg6_yanlili_bgm', '野花香+Gulp', ['巴啦啦小魔仙', '跨IP', '变身'], '野花香 gulp', '7693521272797985893',
    '严莉莉变身 BGM 被换成野花香×gulp，童年名场面当场变味'],
  ['7676766213434919716', 'gulp6_niumao_tianqi', 'Gulp', ['Jiafei', '卡点', '语病梗'], 'gulp 梗', '7680450304102291557',
    '「万里晴空，乌云密布」自相矛盾的文案配 gulp 三连拍'],
  ['7450730630112971572', 'yg6_jiafeijuice_meangirls', '野花香+Gulp', ['Jiafei', 'meme', '缝合'], 'jiafei gulp', '7455250507695738124',
    '野花香缝进 mean girls 台词，jiafei 式阴阳语气拉满'],
  ['7429947703389391625', 'gulp6_liupeilin_yansi', 'Gulp', ['Jiafei', '尖叫', '抽象'], 'gulp 二创', '7429947629271928102',
    'ID 自称「雅思750分」，配 jiafei 尖叫音当自嘲 BGM'],
  ['7456276942828931875', 'gulp6_floptok_official', 'Gulp', ['floptropica', '海外梗', '系列'], 'gulp meme', '7456277888724192572',
    'floptok 官方号把 jiafei 梗拍成连续短剧，一集一个尖叫'],
  ['7683863329521093422', 'gulp6_jiligulu_sanlian', 'Gulp', ['cupcakke', '卡点', '表情包'], 'gulp gulp gulp', '7683863389840800330',
    '一句「叽里咕噜」正好对上 gulp 的三连拍'],
  ['7299762202070993714', 'yhx6_shadoudongdian_zhenren', '野花香', ['Jiafei', '辟谣', '解说'], 'jiafei', '7299762118381833508',
    '「看了这么久 jiafei 居然是真人」的反差科普，野花香当背景音'],
  ['7447452969417067291', 'yhx6_nopeace_shishui', '野花香', ['Jiafei', '科普', 'meme'], '野花香', '7447452418813578537',
    '用野花香当 BGM 解释「jiafei 是谁」，一本正经跑题'],
  ['7154714465559497503', 'yhx6_jiafei_daihuo', '野花香', ['Jiafei', '二创账号', '表情包'], '嘉菲', '7154714442406628641',
    '把 jiafei 包装成带货主播，用直播口播腔念野花香歌词'],
  ['7297229735959350025', 'yhx6_hunhun_oumei', '野花香', ['Jiafei', '盘点', '欧美圈'], 'jiafei', '7297229704057146639',
    '「Jiafei 统领欧美圈」的伪乐评腔，配野花香 DJ 版'],
  ['7650477771977689906', 'gulp6_beatlaile_xiexiu', 'Gulp', ['杯糕姐', '解说', 'rapper'], 'cupcakKe', '7650477663072685348',
    '用「邪修女 rapper」形容 cupcakKe，正经解说配离谱比喻'],
  ['7609932155560561423', 'gulp6_choupi_junxun', 'Gulp', ['杯糕姐', '军训梗', '自嘲'], 'gulp 音效', '7609932207028699642',
    '「被杯糕军训了」形容被 gulp 洗脑循环一整天'],
  ['7445615377662708491', 'gulp6_yaogun_floptropica', 'Gulp', ['floptropica', '合集', '欧美圈'], 'gulp meme', '7445615456381062415',
    'floptropica 宇宙三件套打包出场，一个视频塞满三个梗'],
  ['7573164685273353011', 'gulp6_funnytings_huoni', 'Gulp', ['杯糕姐', '演唱会', '字幕梗'], 'cupcakKe', '7573164724771589875',
    '「霍尼到没法上字幕」成了杯糕姐现场的专用形容词'],
  ['7604237104167586610', 'gulp6_chengan_roblox', 'Gulp', ['roblox', '游戏', 'floptropica'], 'gulp roblox', '7604236948584107290',
    '把 floptropica 做成 Roblox 关卡，凌晨三点打完所有结局'],
  ['7581120719998307082', 'gulp6_nbns_shenmei', 'Gulp', ['杯糕姐', '审美梗', '混剪'], 'gulp 字幕梗', '7581120811698149812',
    'gulp 卡点配「审美」话题，把猎奇硬说成高级感'],
  ['7575589783544548139', 'gulp6_heipaopao_shuichang', 'Gulp', ['杯糕姐', '说唱解说', '正经胡说'], 'cupcakKe', '7575589838598966562',
    '「现场水位会上涨两米」的离谱比喻被当成正经乐评讲'],
  ['7490116585987394341', 'gulp6_floptoker_taoli', 'Gulp', ['floptok', '逃离学校', '剧情'], 'gulp meme', '7490116589249973555',
    'floptok 剧情向二创，gulp 当逃跑 BGM，越跑越急'],
  ['7675222797865863955', 'yg6_niugan_manduola', '野花香+Gulp', ['双人合唱', '曼多拉', '缝合'], '野花香 gulp', '7675222869961602815',
    '牛肝与「曼多拉」跨 IP 对唱，野花香被唱成二人转'],
  ['7586021617350626086', 'gulp6_dao_gulprepeat', 'Gulp', ['gulp', '卡点', '表情'], 'gulp gulp gulp', '7586019820676926774',
    '一整屏 gulp 表情重复到失控，越看越像邪教现场'],
];

const dyItems = [];
for (const [mid, slug, tag, style, kw, aweme, meme] of DY) {
  const mv = dyVerify.music[mid];
  if (!mv || !mv.music_ok) throw new Error('音乐页核验缺失：' + mid);
  const vvRaw = dyVerify.videos[aweme] || dyRetry[aweme];
  // b6-verify.json 用 video_ok，b6-verify-retry.json 用 ok，这里统一
  const vv = vvRaw
    ? { ...vvRaw, video_ok: vvRaw.video_ok === true || vvRaw.ok === true, video_desc: vvRaw.video_desc || vvRaw.desc }
    : null;
  if (!vv || !vv.video_ok) throw new Error('作品页核验缺失：' + aweme);
  const pr = poolById.get(aweme) || {};
  const name = unesc(mv.music_title);
  dyItems.push({
    id: slug,
    source: 'douyin',
    name,
    author: unesc(mv.music_author),
    en_name: null,
    type: 'music',
    tag,
    style,
    music_url: 'https://www.douyin.com/music/' + mid,
    music_id: mid,
    platform_id: null,
    share_url: null,
    search_keyword: kw,
    usage_count: mv.usage_count == null ? null : String(mv.usage_count),
    verified_at: '2026-12-08',
    examples: [
      {
        title: unesc(vv.video_desc || pr.desc || name).slice(0, 80),
        author: unesc(pr.author || ''),
        type: 'video',
        video_url: 'https://www.douyin.com/video/' + aweme,
        aweme_id: aweme,
        play_count: null,
        like_count: pr.digg == null ? null : String(pr.digg),
        duration: pr.duration || null,
        meme_point: meme,
        music_used: name,
      },
    ],
  });
}

// ---------- B 站 ----------
// [BV, slug, tag, style[], search_keyword, meme_point]
const BL = [
  ['BV1NP411v7Vj', 'bili6_maria_yhx', '野花香', ['Maria', '替换', '缝合'], '野花香 remix',
    '《Maria》的副歌整段换成野花香四拍，两首歌强行同调'],
  ['BV1fG41117w5', 'bili6_rvc_lois', '野花香', ['AI翻唱', 'RVC', '游戏角色'], '野花香 二创',
    '用 RVC 把野花香套到游戏角色音色上，口型对不上反而更好笑'],
  ['BV1Hu4y1V7CB', 'bili6_malaji_yanjiang', '野花香', ['麻辣鸡', '中文配音', '励志'], '野花香 恶搞',
    '把麻辣鸡的采访剪成「中文励志演讲」，配野花香当颁奖 BGM'],
  ['BV1CG4y187k5', 'bili6_karma_yhx', '野花香', ['Jiafei', 'Karma', '缝合'], 'jiafei 野花香',
    'Karma 的鼓点接野花香旋律，两个梗在同一拍上撞车'],
  ['BV1mG411j7gK', 'bili6_ladygaga_yhx', '野花香', ['ladygaga', 'AI', '缝合'], '野花香 翻唱',
    '把野花香做成 ladygaga 声线，土味情话一秒变欧美大歌'],
  ['BV1oN4y1v7qW', 'bili6_chasel_wangxiang', '野花香', ['Jiafei', '尖叫', '小剧场'], 'jiafei 野花香',
    '「被害妄想野花香女子」人设，一开口就是尖叫'],
  ['BV1X24y1w7kW', 'bili6_zhouyinting_fanchang', '野花香', ['周阴婷', '翻唱', '淋语'], '野花香 翻唱',
    '周阴婷式唱腔翻野花香，「绝美高阴」四个字写进标题'],
  ['BV1zS411N7gf', 'bili6_mingchao_zhenghuo', '野花香', ['鸣潮', '游戏整活', '卡点'], '野花香 卡点',
    '鸣潮战斗画面卡野花香副歌，出招和鼓点一起落'],
  ['BV1nN4y1671z', 'bili6_diwurenge_jianjiao', '野花香', ['第五人格', '缝合', '尖叫'], '野花香 二创',
    '把「尖叫婆」和野花香焊在一起，监管者出场自带 BGM'],
  ['BV1Hjp7evEUh', 'bili6_juequling_yhx', '野花香', ['绝区零', '鬼畜', '卡点'], '野花香 鬼畜',
    '绝区零连招剪成野花香节拍，鬼畜区标准流水线'],
  ['BV1u8tge3Eog', 'bili6_yuanyuan_shandian', '野花香', ['魔法少女小圆', '整活', '闪电'], '野花香 meme',
    '小圆变身配上「⚡野花香⚡」，魔法少女当场土味化'],
  ['BV1Vm4y1M78p', 'bili6_wuliquankai_xielou', '野花香', ['舞力全开', '假泄露', '调侃'], '野花香 二创',
    '假装《舞力全开》2024 曲目泄露，把野花香 P 进官方界面'],
  ['BV1rpbWzdEAi', 'yg6_beirugao_pianwei', '野花香+Gulp', ['巴啦啦小魔仙', '杯糕', 'remix'], '野花香 gulp',
    '小魔仙片尾曲被 cupcakke remix 成「快乐的扑say」，童年曲直接变味'],
  ['BV14EkBYYE69', 'gulp6_gaobaote_gong', 'Gulp', ['主题曲', 'remix', '缝合'], 'cupcakKe',
    '《糕宝特攻》主题曲用杯糕姐采样重做，片头曲变成 gulp 循环'],
  ['BV1rTmcBWEGg', 'gulp6_ufo_chaoxi', 'Gulp', ['cupcakke', 'UFO', '淋语'], 'cupcakKe',
    '标题直接写「超强吸力」，淋语式形容套在 cupcakKe 新歌上'],
  ['BV1kS4y1z7bP', 'yg6_jiafei_playlist', '野花香+Gulp', ['歌单', 'Jiafei', '循环'], 'jiafei',
    '把野花香、jiafei 尖叫、gulp 音效排成一份歌单，循环一小时'],
  ['BV1PAfEBgESk', 'gulp6_meme_sfx250', 'Gulp', ['音效合集', 'meme', '补档'], 'gulp 音效',
    '250 个 meme 音效打包，gulp 只是其中一排，二创素材库'],
  ['BV1JkyeYEE8W', 'yg6_jiafei_tongnian', '野花香+Gulp', ['巴啦啦小魔仙', 'Jiafei', 'remix'], 'jiafei gulp',
    '把巴啦啦小魔仙标成「Jiafei 童年作」，正片被 remix 成野花香'],
  ['BV1Q4421S7MM', 'gulp6_lisa_rockstar', 'Gulp', ['LISA', 'ROCKSTAR', 'remix'], 'cupcakKe',
    'ROCKSTAR 副歌插 cupcakKe 采样，K-pop 与 gulp 强行同框'],
  ['BV1Jp421D76V', 'gulp6_iluvit_remix', 'Gulp', ['卡妹', 'I Luv It', 'remix'], 'cupcakKe',
    '卡妹新曲被杯糕姐助阵，副歌换成 gulp 三连'],
];

const biliById = new Map(biliVerify.map((r) => [r.bv, r]));
const biliItems = [];
for (const [bv, slug, tag, style, kw, meme] of BL) {
  const v = biliById.get(bv);
  if (!v || !v.ok) throw new Error('B 站核验缺失：' + bv);
  const name = unesc(v.title);
  biliItems.push({
    id: slug,
    source: 'bilibili',
    name,
    author: unesc(v.author),
    en_name: null,
    type: 'video',
    tag,
    style,
    music_url: 'https://www.bilibili.com/video/' + bv,
    music_id: null,
    platform_id: bv,
    share_url: null,
    search_keyword: kw,
    usage_count: String(v.play),
    verified_at: '2026-12-08',
    examples: [
      {
        title: name,
        author: unesc(v.author),
        type: 'video',
        video_url: 'https://www.bilibili.com/video/' + bv,
        aweme_id: bv,
        play_count: v.play,
        like_count: null,
        duration: v.duration || null,
        meme_point: meme,
        music_used: name,
      },
    ],
  });
}

// ---------- 网易云 ----------
// [songId, slug, tag, style[], search_keyword, 示例 BV（从 biliExtra 里取）]
const NE = [
  ['2731637283', 'ne6_yhx_niuniu', '野花香', ['Remix', 'DJ'], '野花香 remix', 'BV1nv4y127b5'],
  ['3384812897', 'ne6_yhx_pax', '野花香', ['Remix', 'DJ'], '野花香 remix', 'BV1rV411V7Fp'],
  ['2731842931', 'ne6_yhx_dajin', '野花香', ['Remix', '男声'], '野花香 remix', 'BV11e4y1M7M1'],
  ['2731640763', 'ne6_yhx_achun', '野花香', ['Remix', 'DJ'], '野花香 remix', 'BV1ksypz8EFL'],
  ['3389827607', 'ne6_yhx_azhe', '野花香', ['DJ版', '加速'], '野花香 DJ', 'BV1dAyfznEEk'],
  ['2160868800', 'ne6_yhx_jianana', '野花香', ['DJ版', '广场舞'], '野花香 DJ', 'BV1xp4y1m7CQ'],
  ['3368520225', 'ne6_yhx_anerchen', '野花香', ['DJ版', '男女对唱'], '野花香 DJ', 'BV1L4421o7ce'],
  ['3386641943', 'ne6_yhx_chengxuexun', '野花香', ['DJ版', '男声合唱'], '野花香 DJ', 'BV12P4y1o7NG'],
  ['3404744619', 'ne6_yhx_huishouzhan', '野花香', ['缝合', 'Remix', '情绪回收站'], '野花香 remix', 'BV1Rm411S7rh'],
  ['2126739419', 'ne6_yhx_donghai', '野花香', ['私人笑声', '卡点', '鬼畜'], '野花香', 'BV1uL411U7XE'],
  ['3404893588', 'ne6_jiahuayeyou_lianzi', '野花香', ['山歌改编', '翻唱'], '家花没有野花香', 'BV1CB4y1G7rh'],
  ['3395946988', 'ne6_jiahuayeyou_yansang', '野花香', ['烟嗓版', '翻唱'], '家花没有野花香', 'BV1SM4y187py'],
  ['1847901477', 'gulp6_moonwalk', 'Gulp', ['Gulp 原曲', 'Moonwalk', 'cupcakKe'], 'Moonwalk cupcakKe', 'BV1K34y1W7SK'],
  ['2746861703', 'gulp6_moonwalk_sped', 'Gulp', ['加速版', 'Sped'], 'Moonwalk cupcakKe', 'BV19m4y1K7KB'],
  ['2746861702', 'gulp6_moonwalk_deephouse', 'Gulp', ['Deep House', 'Remix'], 'Moonwalk cupcakKe', 'BV1894y1v7zR'],
  ['2724142767', 'yg6_ribuluo_remix', '野花香+Gulp', ['缝合', 'Remix', '日不落'], 'jiafei gulp', 'BV1CM4y1s7L2'],
];

const neById = new Map(neVerify.map((r) => [r.id, r]));
const extraById = new Map(biliExtra.map((r) => [r.bv, r]));
const neItems = [];
for (const [sid, slug, tag, style, kw, exBv] of NE) {
  const v = neById.get(sid);
  if (!v || !v.ok) throw new Error('网易云核验缺失：' + sid);
  const ex = extraById.get(exBv);
  if (!ex || !ex.ok) throw new Error('示例作品核验缺失：' + exBv);
  const name = unesc(v.name);
  neItems.push({
    id: slug,
    source: 'netease',
    name,
    author: unesc(v.author),
    en_name: null,
    type: 'music',
    tag,
    style,
    music_url: 'https://music.163.com/song?id=' + sid,
    music_id: sid,
    platform_id: sid,
    share_url: null,
    search_keyword: kw,
    usage_count: v.commentCount == null ? null : String(v.commentCount),
    verified_at: '2026-12-08',
    examples: [
      {
        title: unesc(ex.title),
        author: unesc(ex.author),
        type: 'video',
        video_url: 'https://www.bilibili.com/video/' + exBv,
        aweme_id: exBv,
        play_count: ex.play,
        like_count: null,
        duration: ex.duration || null,
        meme_point:
          '网易云这条音源在 B 站被当作「' + name + '」的二创 BGM 使用，示例取该用法最典型的一条视频',
        music_used: name,
      },
    ],
  });
}

// ---------- 合并 ----------
const added = [...dyItems, ...biliItems, ...neItems];
const dupId = added.filter((i) => baseIds.has(i.id));
if (dupId.length) throw new Error('slug 与存量重复：' + dupId.map((i) => i.id).join(','));

ds.batch = 6;
ds.collected_at = '2026-12-08';
ds.items = ds.items.concat(added);

fs.writeFileSync(DATA, JSON.stringify(ds, null, 2) + '\n', 'utf8');
console.log('新增 抖音', dyItems.length, '| B站', biliItems.length, '| 网易云', neItems.length, '| 合计', added.length);
console.log('条目总数', ds.items.length);

// 示例 id 唯一性自检
const exIds = [];
for (const it of ds.items) for (const e of it.examples) exIds.push(String(e.aweme_id || e.platform_id));
const dupe = exIds.filter((v, i) => exIds.indexOf(v) !== i);
console.log('示例 id 总数', exIds.length, '| 重复', dupe.length, dupe.slice(0, 5).join(','));
