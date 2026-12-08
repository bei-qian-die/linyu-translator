// 生成 batch 6 交付物 A：分平台的「名称 + 作者 + 链接」Markdown 表格。
// 抖音条目链到作品页（原视频），B 站链到作品页，网易云链到歌曲页。
// 用法：node scripts/gen-music-b6-table.cjs
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const m = require(path.join(ROOT, 'src/core/music.js'));
const added = m.items.filter((i) => i.verifiedAt === '2026-12-08');

const esc = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

const section = (title, list, linkText, linkOf) => {
  if (!list.length) return `### ${title}\n\n本轮未采到。\n`;
  const rows = list.map((i) => `| ${esc(i.name)} | ${esc(i.author)} | [${linkText}](${linkOf(i)}) |`);
  return `### ${title}（${list.length} 条）\n\n| 名称 | 作者 | 链接 |\n|---|---|---|\n${rows.join('\n')}\n`;
};

const dy = added.filter((i) => i.source === 'douyin');
const bl = added.filter((i) => i.source === 'bilibili');
const ne = added.filter((i) => i.source === 'netease');

const md = `# 音乐板块 batch 6 增量清单（野花香 × Gulp）

采集日 2026-12-08 ｜ 三平台新增 **${added.length}** 条（抖音 ${dy.length} / B 站 ${bl.length} / 网易云 ${ne.length}）
｜ 数据集 ${m.items.length} 条、二创示例 ${m.items.reduce((n, i) => n + i.examples.length, 0)} 条

> 说明：抖音、B 站条目链到**作品页**（点开即是原视频）；网易云没有「作品页」这个概念，
> 链到的是**歌曲页**——那本身就是可试听的原音频落点，不是漏了视频。

${section('抖音', dy, '抖音原视频', (i) => i.examples[0].videoUrl)}
${section('哔哩哔哩', bl, 'B 站原视频', (i) => i.musicUrl)}
${section('网易云音乐', ne, '网易云原音频', (i) => i.musicUrl)}
## 共通套路

这批二创几乎都在做同一件事：**把一个音源钉死在一个固定画面上**——野花香副歌对「变身 / 卡点 / 出招」，
gulp 三连拍对「表情包 / 尖叫 / 军训」。第二个套路是**跨 IP 焊接**：巴啦啦小魔仙、第五人格、鸣潮、绝区零、
魔法少女小圆都被拉进来当画面，音源本身不动。第三个是**标题先写好梗，视频再凑画面**，
「超强吸力」「现场水位上涨两米」「霍尼到没法上字幕」这类淋语式形容，标题本身就是二次创作。

## 可复用玩法

1. **变身卡点模板**：取一段 8 秒内的变身 / 换装镜头，把野花香副歌第一句压在变身完成帧上，
   前后各留 0.5 秒静音制造落差；标题写「XX 的变身 BGM 被我换了」。
2. **gulp 三连字幕**：同一句话拆成三段，每段配一次 gulp 音效 + 一个夸张表情贴纸，
   第三段把字号放大到出血；适合任何「说了三遍还是很离谱」的台词。

## 二次挖掘入口

- 抖音音乐页（野花香 DJ 何鹏版）：https://www.douyin.com/music/6717476084788611843
- 抖音音乐页（严莉莉变身 BGM）：https://www.douyin.com/music/7079381666282834696
- B 站搜索（野花香）：https://search.bilibili.com/all?keyword=%E9%87%8E%E8%8A%B1%E9%A6%99
- B 站搜索（gulp）：https://search.bilibili.com/all?keyword=gulp
- B 站 UP 主「水溶性产品」：https://space.bilibili.com/3546801669933067
- B 站 UP 主「热的冰美式_」：https://space.bilibili.com/1559933904
- 网易云搜索（野花香）：https://music.163.com/#/search/m/?s=%E9%87%8E%E8%8A%B1%E9%A6%99&type=1
- 网易云 Moonwalk（Gulp 原曲）：https://music.163.com/song?id=1847901477
`;

fs.writeFileSync(path.join(ROOT, 'docs', '音乐板块-batch6-增量清单.md'), md, 'utf8');
console.log('写入 docs/音乐板块-batch6-增量清单.md');
console.log('抖音', dy.length, 'B站', bl.length, '网易云', ne.length);
