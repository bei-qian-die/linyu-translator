// @ts-check
'use strict';

// 版本公告数据 —— 当前版本 1.43.0（2026-12-08）
//
// 生成物：由 `npm run changelog:build` 从根目录 CHANGELOG.md 解析生成，不要手改这个文件。
// 只保留**最新一条**：公告栏只展示当前版本，不做历史版本列表。
// 版本号与 package.json 的 version 强绑定（脚本里是门禁），升版本只改 package.json + CHANGELOG.md。
//
// 双端导出：Node/打包器走 module.exports，浏览器走 window.CHANGELOG_DATA，小程序 require。
const __export = {
  version: "1.43.0",
  date: "2026-12-08",
  summary: "音乐板块 batch 6 增量补货：抖音 / 哔哩哔哩 / 网易云音乐三平台新增 60 条（24 / 20 / 16），二创示例 287 → 347 条，四端同步。",
  items: [
    "只收基线里没有的：存量 181 条（抖音 53 / B站 63 / 网易云 40 / QQ音乐 25）一条未改，只做追加；batch 升到 6",
    "抖音：站内搜索已废（验证码 / 无搜索框），改走离线池复挖——pool_login.json 1738 条作品 → 1600 个 music_id，剔除基线 53 个后得 1547 个基线外音源，按梗相关性筛到 1131 条，人工精选 25 个送核验",
    "抖音 19 位 id 的坑：直接 JSON.parse 会被双精度截断成 …000，导致 1547 个候选「看起来全新」；必须用 Node 22 reviver 第三参 context.source 取原文",
    "开页核验：Playwright + 本机 Chrome + state_login.json，音乐页拦 music/detail（25/25 通过，取到真实 music_info 与 usage_count），作品页拦 aweme/detail（24/25 通过，失败那条换同音源另一作品后补验通过）",
    "B 站：40 关键词 × 3 页 → 1913 条去重视频，剔除基线 161 条后在 772 条合规候选里人工精选 21 条，view 接口全部 code === 0；其中 1 条实际内容跑偏（标题挂梗、内容是可乐百事对比）已剔除",
    "网易云：8 关键词 → 195 条，只收「在抖音 / B 站被当二创 BGM 用」的曲目（野花香各 remix / 家花没有野花香改编 / Moonwalk 三版本）；cupcakKe 曲库里大量露骨标题（Va、Cumshot、Pedophile 等）与英国乐队 Gulp / The Wiggles 同名歌全部排除",
    "合规优先于扩量：「Gulp / 吞咽音」源于海外低俗梗，只保留搞笑 / 表情包 / 卡点 / 教学类用法；@一野百货创作的原声（百货号手势舞带货）按红线剔除；原曲 1377318781 因作者「莫斯满/老猫」已占 2 条被门禁挡下",
    "门禁零改动：scripts/music-platforms.js 与 scripts/build-music.mjs 一行没动，三平台都已注册；新增条目全部按注册表口径填 idField / musicIdPolicy",
    "交付物：docs/音乐板块-batch6-增量清单.md（分平台三列表格 + 共通套路 + 可复用玩法 + 二次挖掘入口 + 去重报告）",
  ],
};

if (typeof module === 'object' && module.exports) module.exports = __export;
else if (typeof window !== 'undefined') window.CHANGELOG_DATA = __export;
