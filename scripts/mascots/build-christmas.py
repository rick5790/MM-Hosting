"""把默认挥手小人逐帧改成圣诞版：只把厨师帽换成红色圣诞帽（白帽檐 + 冬青），
手脚、线条和清晰度保持与默认视频一致。

用法（需要 numpy、pillow、scipy，以及带 libvpx 的 ffmpeg）：
  ffmpeg -c:v libvpx-vp9 -i assets/videos/mascots/default/makkie-waving-fixed.webm -pix_fmt rgba in/%04d.png
  python scripts/mascots/build-christmas.py in out
  ffmpeg -framerate 24 -i out/%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 18 \
    -auto-alt-ref 0 -an assets/videos/mascots/seasonal/makkie-christmas.webm
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HAT_FILL = np.array([190.0, 228.0, 248.0])   # 默认厨师帽的浅蓝
RED = np.array([206.0, 38.0, 44.0])
BRIM = np.array([255.0, 252.0, 246.0])
OUTLINE = (74, 38, 20, 255)
SS = 4  # 冬青超采样倍数


def hat_mask(rgb, alpha):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    blue = (alpha > 40) & (b - r > 18)
    blue[330:, :] = False  # 手套和鞋也是蓝的，只在头顶找帽子
    labels, count = ndimage.label(blue)
    if not count:
        return None
    sizes = ndimage.sum(blue, labels, range(1, count + 1))
    return labels == (1 + int(np.argmax(sizes)))


def holly(size):
    """两片冬青叶 + 三颗红果，按默认小人的手绘描边风格画。"""
    s = size * SS
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w = max(2, round(s * .035))

    def leaf(cx, cy, angle):
        pts = []
        for i in range(48):
            t = i / 48 * 2 * np.pi
            rad = (.30 + .07 * np.cos(4 * t)) * s * (1 if np.cos(t) ** 2 > .2 else .8)
            x, y = rad * np.cos(t), rad * .66 * np.sin(t)
            ca, sa = np.cos(angle), np.sin(angle)
            pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
        d.polygon(pts, fill=(58, 140, 78, 255), outline=OUTLINE, width=w)
        ca, sa = np.cos(angle), np.sin(angle)
        d.line([(cx - .22 * s * ca, cy - .22 * s * sa), (cx + .22 * s * ca, cy + .22 * s * sa)],
               fill=(36, 96, 54, 255), width=w)

    leaf(.30 * s, .42 * s, np.deg2rad(-28))
    leaf(.70 * s, .42 * s, np.deg2rad(208))
    for bx, by in ((.42, .62), (.58, .62), (.50, .76)):
        rad = .105 * s
        d.ellipse([bx * s - rad, by * s - rad, bx * s + rad, by * s + rad],
                  fill=(214, 40, 46, 255), outline=OUTLINE, width=w)
        d.ellipse([bx * s - rad * .5, by * s - rad * .6, bx * s - rad * .1, by * s - rad * .2],
                  fill=(255, 190, 190, 255))
    return im.resize((size, size), Image.LANCZOS)


def convert(frame):
    a = np.asarray(frame).astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    mask = hat_mask(rgb, alpha)
    if mask is None:
        return frame
    ys, xs = np.where(mask)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    height = y1 - y0 + 1

    # 帽子区域（含描边和帽檐竖纹）：把蓝色主体膨胀后填洞。
    region = ndimage.binary_fill_holes(ndimage.binary_dilation(mask, iterations=3))
    # t：这个像素有多“帽子蓝”。描边是深棕，t≈0，保持原样。
    blueness = np.clip((rgb[..., 2] - rgb[..., 0]) / (HAT_FILL[2] - HAT_FILL[0]), 0, 1)
    soft = ndimage.gaussian_filter(region.astype(np.float64), 1.2)
    t = (blueness * soft)[..., None]
    shade = np.clip(rgb.max(axis=2) / HAT_FILL.max(), 0, 1.05)[..., None]

    # 帽檐：帽子底部约四分之一，过渡带柔化。
    rel = (np.arange(rgb.shape[0])[:, None] - y0) / height
    brim = np.clip((rel - .72) / .05, 0, 1)[..., None] * np.ones((1, rgb.shape[1], 1))
    target = (RED * (1 - brim) + BRIM * brim) * shade
    rgb = rgb * (1 - t) + target * t

    out = Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8), 'RGBA')
    size = int(round(height * .58))
    sprite = holly(size)
    out.alpha_composite(sprite, (int(x0 + (x1 - x0) * .33 - size / 2), int(y0 + height * .75 - size / 2)))
    return out


def main(src, dst):
    Path(dst).mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(src).glob('*.png')):
        convert(Image.open(path).convert('RGBA')).save(Path(dst) / path.name)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
