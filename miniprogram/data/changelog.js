// @ts-check
'use strict';

// 版本公告数据 —— 当前版本 1.45.0（2026-12-27）
//
// 生成物：由 `npm run changelog:build` 从根目录 CHANGELOG.md 解析生成，不要手改这个文件。
// 只保留**最新一条**：公告栏只展示当前版本，不做历史版本列表。
// 版本号与 package.json 的 version 强绑定（脚本里是门禁），升版本只改 package.json + CHANGELOG.md。
//
// 双端导出：Node/打包器走 module.exports，浏览器走 window.CHANGELOG_DATA，小程序 require。
const __export = {
  version: "1.45.0",
  date: "2026-12-27",
  summary: "近 30 天（2026-11-27 ～ 2026-12-27）新梗增量：五板块 +250 / +120 / +250 / +30 / +150，30 位新英雄全部补齐真实配图，四端同步。",
  items: [
    "窗口：主窗口 2026-11-27 ～ 2026-12-27（近 30 天首次出现/爆发/炒热的新梗），与第 27 轮（10-26 ～ 11-25）窗口不重叠；老梗翻新一律在 freshness: \"revived\" 条目里写清变化点",
    "规模：词库 4601 → 4851（+250，其中 2 条并入已有行 alias）、句式 1108 → 1228（+120）、词卡 2759 → 3009（+250）、英雄 897 → 927（+30）、名言 5249 → 5399（+150）",
    "本轮新冒头的分区（均为窗口内社区标题实际写法，非自造）：淋明杀机 / 淋明杀鸡（黎明杀机）、β坏3（崩坏3）、淋日方舟（明日方舟）、欢乐斗地才（欢乐斗地主）、淋者万象棋（王者万象棋）、阴淋十三声（燕云十六声）、重返未淋（重返未来1999）、淋幕之下、淋昏的仙子 —— GAME_OF_ZONE 新增 7 条映射",
    "新分区英雄 30 位：龙科 / 灯 / 瑟莉姆 / 雪薇 / 大至冬娜娜 / 安娜丝塔夏 / 米提亚 / 薇斯纳 / 冰婆 / 莱菲法 / 哈德逊 / 摩西 / 花男 / 星熊 / 刻世命 / 祸津神 / 小丑亚特 / 米娜 / 我律 / 大乔 / 西西莉亚 / 妃纱儿 / 挽普蕾 / 羊幕 / 腐蚀小姐 / 七友人 / 佩施塔 / 我奚 / 甄姬 / 妲己；人物传均 ≥200 字",
    "配图 30 张全部真实来源：百度百科主图 19 张 + B 站窗口内视频封面 11 张，无 AI 生成；联系表人工复核时返工 12 张（灯/雪薇/哈德逊/摩西/花男/米娜/西西莉亚/佩施塔/甄姬/妲己 百科命中了别的义项；花铁T/羊宫妃娜 与原条目共用同一封面），替换两位英雄并改取对应视频封面后通过",
    "采集：scripts/harvest-new29.mjs 55 关键词 × 主窗口 B 站公开检索，991 条唯一视频 / 主窗口 399 条；语料 corpus/corpus-bili-new29-*.txt，证据 evidence/bili-search-new29-*.json",
    "去重：词库按 linyu/zh/alias、句式按 pattern、词卡按 term/aliases、英雄按 name、名言按 text 去标点命中即丢弃；words.zh 唯一约束冲突的 2 条并入已有行 alias 不再新增行",
    "门禁：check（含语料溯源 unattested 0）、npm test 全绿、audit-hero-img-src/audit-hero-img-dup 通过、db-order-check 仅余存量「他就是直男」1 条；小程序分包 pkg-hero 1.98MB 通过（仍 < 2MB 上限）",
    "交付物：docs/1.45.0-近30天新梗扩充报告.md",
  ],
};

if (typeof module === 'object' && module.exports) module.exports = __export;
else if (typeof window !== 'undefined') window.CHANGELOG_DATA = __export;
