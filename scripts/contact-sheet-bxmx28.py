#!/usr/bin/env python3
"""第二十八轮配图：把 .tmp/bxmx28-img 下的原图统一切成 256x256，并生成联系表供人工抽检。

  python scripts/contact-sheet-bxmx28.py

输出：
  .tmp/bxmx28-out/hero-{序号}.png   规范图（256x256 RGB PNG）
  .tmp/bxmx28-contact.png           带名字的联系表（6 列），人工核对用
"""

import json
import os

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, ".tmp", "bxmx28-img")
OUT = os.path.join(ROOT, ".tmp", "bxmx28-out")
SIZE = 256
START = 1014  # 接在现有最大序号 hero-1013 之后

# 与 src/core/lore-extra28.js 中 heroes 的顺序一致
NAMES = [
    "游乐王子", "魔仙小蓝", "凌美琪", "凌美雪", "魔仙女王", "占星魔仙",
    "古娜拉黑暗之神", "黑魔仙小月", "严莉莉", "玲珑", "贝贝", "哈莱王后",
    "绿魔仙", "魔仙彩石", "雪菲菲", "乌芝芝", "石小龙", "袁奇峰",
    "孙侨潞", "廖景萱", "刘美含", "周娇", "王慧", "项洪",
    "曾挚", "孙蕊", "陈瑶", "拉宏桑", "黄灿灿", "曼多拉",
]


def load_font(size):
    for p in (
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
    ):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def make_tile(name, idx):
    src = os.path.join(SRC, name + ".img")
    im = Image.open(src)
    im = ImageOps.exif_transpose(im).convert("RGB")
    w, h = im.size
    # 竖长立绘用 contain 会留黑边，人像/剧照统一 fit（居中偏上，保住人脸）
    im = ImageOps.fit(im, (SIZE, SIZE), method=Image.LANCZOS, centering=(0.5, 0.35))
    dst = os.path.join(OUT, f"hero-{idx}.png")
    im.save(dst, "PNG", optimize=True)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for i, name in enumerate(NAMES):
        idx = START + i
        tiles.append((name, idx, make_tile(name, idx)))

    cols, pad, label_h = 6, 8, 22
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (SIZE + pad) + pad, rows * (SIZE + label_h + pad) + pad), (245, 245, 245))
    draw = ImageDraw.Draw(sheet)
    font = load_font(15)
    for i, (name, idx, im) in enumerate(tiles):
        c, r = i % cols, i // cols
        x = pad + c * (SIZE + pad)
        y = pad + r * (SIZE + label_h + pad)
        sheet.paste(im, (x, y))
        draw.text((x + 2, y + SIZE + 3), f"{idx} {name}", fill=(20, 20, 20), font=font)
    sheet.save(os.path.join(ROOT, ".tmp", "bxmx28-contact.png"), "PNG", optimize=True)
    print("规范图", len(tiles), "张 →", OUT)
    print("联系表 →", os.path.join(ROOT, ".tmp", "bxmx28-contact.png"))


if __name__ == "__main__":
    main()
