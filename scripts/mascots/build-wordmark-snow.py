"""给首页 Makkie Mua 字样的每个笔画顶上堆一层雪，输出圣诞档期用的字样图。

用法（需要 numpy、pillow、scipy）：
  python scripts/mascots/build-wordmark-snow.py \
    assets/images/brand/Makkie_Mua_Text_Original.png assets/images/brand/Makkie_Mua_Text_Christmas.png
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage


def main(src, dst):
    im = Image.open(src).convert('RGBA')
    w, h = im.size
    a = np.asarray(im)[..., 3] > 110
    unit = max(2.0, h / 70.0)                       # 雪的基本厚度，随图大小走
    rng = np.random.default_rng(7)

    # 朝上的边：自己不透明、正上方一段都是空的。
    gap = int(unit * 6)                              # 头顶要露天：a、e 肚子里不积雪
    above = np.zeros_like(a)
    for k in range(1, gap + 1):
        above[k:] |= a[:-k]
    top = a & ~above
    ys, xs = np.where(top)
    edge = {}                                        # x -> 这一列所有朝上的边
    for x, y in zip(xs, ys):
        edge.setdefault(int(x), []).append(int(y))

    ss = 3
    snow = Image.new('L', (w * ss, h * ss), 0)
    d = ImageDraw.Draw(snow)
    step = max(1, int(unit * .6))
    for x in range(0, w, step):
        for y in edge.get(x, ()):
            # 坡太陡的地方雪挂不住：看左右两侧同一条边的高度差。
            near = [yy for dx in (-int(unit * 2), int(unit * 2)) for yy in edge.get(x + dx, ()) if abs(yy - y) < unit * 7]
            if len(near) < 2:
                continue
            slope = abs(near[0] - near[-1]) / (unit * 4)
            if slope > 1.15:
                continue
            r = unit * (1.25 - .55 * slope) * (.8 + .5 * rng.random())
            cy = y - r * .25
            d.ellipse([(x - r * 1.25) * ss, (cy - r) * ss, (x + r * 1.25) * ss, (cy + r) * ss], fill=255)
    snow = snow.resize((w, h), Image.LANCZOS)
    m = np.asarray(snow).astype(np.float64) / 255
    m = ndimage.gaussian_filter(m, unit * .22)
    m = np.clip((m - .35) / .3, 0, 1)                # 把一颗颗圆融成连续的雪堆

    # 雪体：上白下略带冷灰；外面描一圈淡淡的冷灰边，浅色底上也看得出。
    low = ndimage.gaussian_filter(np.roll(m, -int(unit * .9), axis=0), unit * .5)   # 下缘的阴影带
    col = np.zeros((h, w, 3))
    col[...] = (255, 255, 255)
    tint = np.clip(m - low, 0, 1)[..., None]
    col = col * (1 - tint * .16) + np.array([196, 210, 228]) * tint * .16
    rim = np.clip(ndimage.gaussian_filter(m, unit * .45) * 1.6, 0, 1) * (1 - m)

    base = np.asarray(im).astype(np.float64)
    out = base.copy()
    ra = rim * .55
    out[..., :3] = out[..., :3] * (1 - ra[..., None]) + np.array([120, 134, 156]) * ra[..., None]
    out[..., 3] = np.maximum(out[..., 3], ra * 255)
    out[..., :3] = out[..., :3] * (1 - m[..., None]) + col * m[..., None]
    out[..., 3] = np.maximum(out[..., 3], m * 255)
    Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA').save(dst, optimize=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
