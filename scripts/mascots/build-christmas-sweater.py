"""给圣诞版小人逐帧穿上毛衣：身体下半截换成绿底、白领口和下摆、白色折线加红点的针织花纹。
描边、手套、手臂、表情都不动。输入是已经换好圣诞帽的帧（build-christmas.py 的输出）。

用法（需要 numpy、pillow、scipy，以及带 libvpx 的 ffmpeg）：
  python scripts/mascots/build-christmas-sweater.py in out
  ffmpeg -framerate 24 -i out/%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 20 \
    -auto-alt-ref 0 -an assets/videos/mascots/seasonal/makkie-christmas.webm
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

GREEN = np.array([52.0, 142.0, 94.0])
CREAM = np.array([255.0, 250.0, 240.0])
RED = np.array([206.0, 38.0, 44.0])
TOP = .64        # 毛衣从身体高度的这个比例开始（脸颊下面）


def body_mask(rgb, alpha):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # 饼干色：正面一片偏橙，后面几层偏浅，都算身体。
    tan = (alpha > 60) & (r > 165) & (r - b > 20) & (g > 115) & (r - g < 95) & (r - g > -6)
    tan = ndimage.binary_opening(tan, iterations=1)
    labels, count = ndimage.label(tan)
    if not count:
        return None, None
    sizes = ndimage.sum(tan, labels, range(1, count + 1))
    big = [i + 1 for i, size in enumerate(sizes) if size > sizes.max() * .004]
    # 正面那片（最大的一块）用来定位，位置稳；整个身体（含后面几层）用来上色。
    front = (alpha > 60) & (r > 170) & (r - b > 45) & (g > 120) & (r - g < 95) & (r - g > 8)
    front = ndimage.binary_opening(front, iterations=2)
    flabels, fcount = ndimage.label(front)
    if not fcount:
        return None, None
    fsizes = ndimage.sum(front, flabels, range(1, fcount + 1))
    return np.isin(labels, big), flabels == (1 + int(np.argmax(fsizes)))


def convert(frame):
    a = np.asarray(frame).astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    mask, front = body_mask(rgb, alpha)
    if mask is None:
        return frame
    ys, xs = np.where(front)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    hgt, wid = y1 - y0 + 1, x1 - x0 + 1
    yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
    v = (yy - y0) / hgt
    u = (xx - x0) / wid

    region = ndimage.binary_fill_holes(ndimage.binary_closing(mask, iterations=5))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lum = rgb.mean(axis=2)
    # 只换饼干色：深色描边和手臂（暗）、蓝手套（偏蓝）保持原样。
    keep = np.clip((lum - 70) / 40, 0, 1) * np.clip((r - b + 6) / 16, 0, 1)
    soft = ndimage.gaussian_filter(region.astype(np.float64), 1.0)
    top = TOP - .022 * (1 - (2 * u - 1) ** 2)                # 领口中间略高一点
    edge = np.clip((v - top) / .012, 0, 1)
    t = (keep * soft * edge)[..., None]

    shade = np.clip(lum / 215.0, .78, 1.06)[..., None]      # 留一点饼干原有的明暗，像针织的起伏
    rib = (.95 + .05 * np.cos(u * np.pi * 2 * 22))[..., None]  # 竖向罗纹
    col = np.empty_like(rgb)
    col[...] = GREEN
    # 白色折线
    zig = np.abs(((u * 9) % 1.0) - .5) * 2                   # 0..1 三角波
    line = np.abs(v - (.775 + (zig - .5) * .05)) < .011
    col[line] = CREAM
    # 一排红点
    du = ((u * 9 + .5) % 1.0) - .5
    dot = (du / 9 * wid) ** 2 + ((v - .865) * hgt) ** 2 < (hgt * .017) ** 2
    col[dot] = RED
    col = col * rib
    # 领口和下摆：白色罗纹
    band = (v < top + .05) | (v > .935)
    trim = CREAM * (.92 + .08 * np.cos(u * np.pi * 2 * 28))[..., None]
    col = np.where(band[..., None], trim, col)

    out = rgb * (1 - t) + col * shade * t
    return Image.fromarray(np.dstack([out, alpha]).clip(0, 255).astype(np.uint8), 'RGBA')


def main(src, dst):
    Path(dst).mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(src).glob('*.png')):
        convert(Image.open(path).convert('RGBA')).save(Path(dst) / path.name)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
