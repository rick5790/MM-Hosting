"""给圣诞版小人逐帧穿上风衣：脸以下换成卡其色风衣，V 字翻领、门襟、双排扣、腰带和带扣。
描边、手套、手臂、表情都不动。输入是已经换好圣诞帽的帧（build-christmas.py 的输出）。

用法（需要 numpy、pillow、scipy，以及带 libvpx 的 ffmpeg）：
  python scripts/mascots/build-christmas-coat.py in out
  ffmpeg -framerate 24 -i out/%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 20 \
    -auto-alt-ref 0 -an assets/videos/mascots/seasonal/makkie-christmas.webm
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

COAT = np.array([232.0, 214.0, 180.0])    # 卡其色风衣
GOLD = np.array([96.0, 60.0, 36.0])       # 扣子和带扣：深棕
INK = np.array([74.0, 38.0, 20.0])        # 和小人描边同色
BELT = .845                                # 腰带在身体高度上的位置
TOP = .60        # 毛衣从身体高度的这个比例开始（脸颊下面）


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
    edge = np.clip((v - TOP) / .012, 0, 1)
    t = (keep * soft * edge)[..., None]

    shade = np.clip(lum / 215.0, .95, 1.02)[..., None]       # 留一点饼干原有的明暗，像布料的起伏
    px, py = (u - .5) * wid, v * hgt                         # 以身体中线为零点的像素坐标
    lw = max(1.2, hgt * .009)                                # 手绘描边的粗细

    col = np.empty_like(rgb)
    col[...] = COAT
    # 翻领：V 字领口两侧各一片浅一点的布。
    tip = TOP + .15
    half = np.clip((tip - v) / (tip - TOP), 0, 1) * .12      # 领口在这一行的半宽（按身体宽度）
    opening = (v < tip) & (np.abs(u - .5) < half)
    lapel = (v < tip + .03) & (np.abs(u - .5) < half + .1) & ~opening
    col[lapel] = COAT * 1.06
    # 腰带和带扣
    belt = np.abs(v - BELT) < .032
    col[belt] = COAT * .84
    # 双排扣
    for bu in (-.085, .085):
        for bv in (BELT - .085, BELT + .085):
            col[(px - bu * wid) ** 2 + (py - bv * hgt) ** 2 < (hgt * .026) ** 2] = GOLD
    buckle = (np.abs(px) < hgt * .05) & (np.abs(v - BELT) < .046)
    col[buckle] = GOLD
    col[(np.abs(px) < hgt * .026) & (np.abs(v - BELT) < .022)] = COAT * .84
    col = col * shade

    # 描边：领口、翻领外沿、门襟、腰带上下沿、带扣。
    def rim(mask):
        return ndimage.binary_dilation(mask, iterations=max(1, int(round(lw)))) & ~mask
    ink = rim(opening) | (rim(lapel | opening) & (v > TOP + .01)) | rim(buckle)
    ink |= (np.abs(px) < lw * .6) & (v > tip) & ~buckle
    ink |= (np.abs(np.abs(v - BELT) - .032) * hgt < lw * .6)
    ink |= (np.abs(v - TOP) * hgt < lw * .8) & ~opening
    col[ink] = INK
    t = t * (~opening)[..., None]                            # 领口里露出饼干

    out = rgb * (1 - t) + col * shade * t
    return Image.fromarray(np.dstack([out, alpha]).clip(0, 255).astype(np.uint8), 'RGBA')


def main(src, dst):
    Path(dst).mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(src).glob('*.png')):
        convert(Image.open(path).convert('RGBA')).save(Path(dst) / path.name)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
