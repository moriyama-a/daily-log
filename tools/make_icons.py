"""アプリのアイコン（PNG）を生成する"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1])
font_path = "C:/Windows/Fonts/YuGothB.ttc"
for size in (180, 192, 512):
    s = 4  # 高解像度で描いて縮小（なめらかにする）
    W = size * s
    img = Image.new("RGB", (W, W), "#2f5d50")
    d = ImageDraw.Draw(img)
    r = W * 0.34
    cx, cy = W / 2, W * 0.53
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill="#f4f1ea")
    d.ellipse([W * 0.66, W * 0.16, W * 0.82, W * 0.32], fill="#c8803a")
    f = ImageFont.truetype(font_path, int(W * 0.40))
    d.text((cx, cy + W * 0.01), "お", font=f, fill="#2f5d50", anchor="mm")
    img.resize((size, size), Image.LANCZOS).save(out / f"icon-{size}.png")
print("ok")
