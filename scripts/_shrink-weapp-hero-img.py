#!/usr/bin/env python3
"""一次性：把 pkg-hero//img 下的 webp 按 112px / Q60 重编码，给小分包腾出 2MB 预算。

背景：第 28 轮新增 30 位人物配图后，pkg-hero 分包按「图片原始字节 + JS gzip」口径
到了 2.06MB，越过微信 2MB 硬限 65KB。这里只做重编码（保持 112px 尺寸、不改画面内容），
不裁切、不生成、不改文件名，跑完可复现。

    python scripts/_shrink-weapp-hero-img.py [--quality 60] [--size 112]
"""
import argparse
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "miniprogram", "pkg-hero", "img")

ap = argparse.ArgumentParser()
ap.add_argument("--quality", type=int, default=60)
ap.add_argument("--size", type=int, default=112)
args = ap.parse_args()

before = 0
after = 0
n = 0
for name in sorted(os.listdir(IMG_DIR)):
    if not name.endswith(".webp"):
        continue
    p = os.path.join(IMG_DIR, name)
    src = os.path.getsize(p)
    before += src
    im = Image.open(p).convert("RGB")
    if im.size != (args.size, args.size):
        im = im.resize((args.size, args.size), Image.LANCZOS)
    im.save(p, "WEBP", quality=args.quality, method=6)
    after += os.path.getsize(p)
    n += 1

print(f"重编码 {n} 张：{before // 1024}KB → {after // 1024}KB（省 {(before - after) // 1024}KB）")
