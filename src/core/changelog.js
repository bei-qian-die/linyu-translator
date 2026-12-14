// @ts-check
'use strict';

// 版本公告数据 —— 当前版本 1.44.0（2026-12-14）
//
// 生成物：由 `npm run changelog:build` 从根目录 CHANGELOG.md 解析生成，不要手改这个文件。
// 只保留**最新一条**：公告栏只展示当前版本，不做历史版本列表。
// 版本号与 package.json 的 version 强绑定（脚本里是门禁），升版本只改 package.json + CHANGELOG.md。
//
// 双端导出：Node/打包器走 module.exports，浏览器走 window.CHANGELOG_DATA，小程序 require。
const __export = {
  version: "1.44.0",
  date: "2026-12-14",
  summary: "音乐板块 batch 7 增量补货：四平台新增 69 条（QQ音乐 54 / B站 6 / 抖音 5 / 网易云 4），二创示例 347 → 416 条，四端同步。",
  items: [
    "本轮重心 QQ 音乐：它是 batch 6 唯一没碰过的平台（25 条，明显落后于抖音 77 / B站 83 / 网易云 56）。36 组关键词搜出去重 470 首，剔除基线 24 首与作者已满 29 首后，人工精选 56 首逐条开页核验全部通过，按作者上限再砍 2 首，25 → 79 条",
    "QQ 页面核验的坑：y.qq.com/n/ryqq/songDetail/<id> 的 title 是概率性注入（实测约一半请求返回空歌名），一度误判为「歌曲失效」；实际该地址会 302 到 /n/ryqq_v2/songDetail/，v2 页面 title 稳定，改走 v2 后 56/56 一次全绿",
    "示例必须同梗：首版落库把示例池按播放量排序，结果被杯糕 / jiafei 系占满，「野花香」条目配到了不相干的混音。改为只从「真实标题含野花香/家花」且核验通过的作品里取示例，池子不够就少收条目——最终 69 条新增的示例标题 100% 含野花香/家花，没有一条凑数",
    "B 站：32 关键词 × 2 排序（totalrank / click）× 2 页 → 1867 条去重视频，并入 batch 6 未用的 592 条后 union 2310；两轮送核验 180 条（96 条按播放 + 84 条纯野花香系），view 接口 180/180 通过；合规剔除 32 条（露骨标题 11 + 影视剪辑/广场舞教学/车载串烧/素材搬运 21），定稿 6 条音源条目，其余通过的作品转为新增条目的二创示例",
    "抖音：站内搜索依然不可用，离线池复挖 1738 条作品 / 1600 个 music_id，从 batch 6 残留的 36 条候选里选 6 条，音乐页拦 music/detail、作品页拦 aweme/detail 全部 6/6 通过；其中 野花香（DJ何鹏版）（82904 赞）核验发现真实作者是「莫斯满/老猫」，该作者已达 2 条上限，按门禁未收",
    "网易云：10 关键词 175 首，基线外相关 39 首，只收被当二创 BGM 用的 DJ 版本（原唱「莫斯满/老猫」已满 2 条），4/4 开页核验通过",
    "19 位 id 的坑复现：这次栽在 JS 对象字面量的数字键上——{6912131275763484686: ...} 的键会被转成双精度浮点丢精度，查不到；必须写成字符串键",
    "门禁零改动：scripts/music-platforms.js 与 scripts/build-music.mjs 一行没动（qqmusic 早已注册：musicUrlRe / idField: platform_id / musicIdPolicy: copy / usageUnit: 播放）",
    "交付物：docs/音乐板块-batch7-增量清单.md（四平台三列表格 + 共通套路 + 可复用玩法 + 二次挖掘入口 + 分平台去重报告）",
  ],
};

if (typeof module === 'object' && module.exports) module.exports = __export;
else if (typeof window !== 'undefined') window.CHANGELOG_DATA = __export;
