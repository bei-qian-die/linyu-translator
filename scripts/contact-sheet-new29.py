#!/usr/bin/env python3
"""第二十九轮配图：把 .tmp/new29-img 下的原图统一切成 256x256，并生成联系表供人工抽检。

  python scripts/contact-sheet-new29.py

输出：
  .tmp/new29-out/hero-{序号}.png   规范图（256x256 RGB PNG）
  .tmp/new29-contact.png           带名字的联系表（6 列），人工核对用
"""

import json
import os

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, ".tmp", "new29-img")
OUT = os.path.join(ROOT, ".tmp", "new29-out")
SIZE = 256
START = 1044  # 接在现有最大序号 hero-1043 之后

# 与 src/core/lore-extra28.js 中 heroes 的顺序一致
NAMES = [
    "龙科", "灯", "瑟莉姆", "雪薇", "大至冬娜娜", "安娜丝塔夏",
    "米提亚", "薇斯纳", "冰婆", "莱菲法", "哈德逊", "摩西",
    "花男", "星熊", "刻世命", "祸津神", "小丑亚特", "米娜",
    "我律", "大乔", "西西莉亚", "妃纱儿", "挽普蕾", "羊幕",
    "腐蚀小姐", "七友人", "佩施塔", "我奚", "甄姬", "妲己",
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
    sheet.save(os.path.join(ROOT, ".tmp", "new29-contact.png"), "PNG", optimize=True)
    print("规范图", len(tiles), "张 →", OUT)
    print("联系表 →", os.path.join(ROOT, ".tmp", "new29-contact.png"))


if __name__ == "__main__":
    main()
