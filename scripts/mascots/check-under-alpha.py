"""检查首页小人视频在「Safari 丢了透明通道」时还能不能抠干净。

照 index.html 的 startAlphaRepair 做一遍：不带透明解码 → 裁中间正方形 → 取边缘中位色 →
从边缘去掉相近且连通的像素，再和视频真正的透明通道比：
  被啃掉 = 本来不透明、却被抠掉的像素（毛边、断腿）
  留底   = 本来透明、却没抠掉的像素里偏黑的（手臂旁的黑块）

用法（需要 numpy、scipy，以及带 libvpx 的 ffmpeg；FFMPEG 可指定路径）：
  python scripts/mascots/check-under-alpha.py assets/videos/mascots/seasonal/*.webm
  python scripts/mascots/check-under-alpha.py --against 旧.webm 新.webm   # 另外确认画面和透明度没变
数字只能发现大问题：浅色、没有深色描边的装饰（小鬼、云、月亮）被抠掉多少，要加 --sheet 目录
导出对比图自己看（每行：真实透明 / 修复后）。看过没问题，再把 `git hash-object 文件` 的结果
写进 scripts/mascots/under-alpha-checked.txt；check-invariants.sh 会拦住没登记的视频。
"""
import os
import subprocess
import sys

import numpy as np
from scipy import ndimage

FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
SIZE = 408            # iPhone 上修复画布的大致边长
STEP = 12             # 每 12 帧查一帧（半秒）
VF = f"select='not(mod(n,{STEP}))',crop=720:720:280:0,scale={SIZE}:{SIZE}"


def frames(path, alpha):
    cmd = [FFMPEG, '-v', 'error']
    if alpha:
        cmd += ['-c:v', 'libvpx-vp9']
    cmd += ['-i', path, '-vf', VF, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgba' if alpha else 'rgb24', '-']
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    ch = 4 if alpha else 3
    return np.frombuffer(raw, np.uint8).reshape(-1, SIZE, SIZE, ch).astype(np.int32)


def repair_keeps(rgb):
    """返回修复后还留着的像素（True = 没被抠掉）。"""
    edge = np.concatenate([rgb[0, ::4], rgb[-1, ::4], rgb[::4, 0], rgb[::4, -1]])
    bg = np.median(edge, axis=0)
    near = ((rgb - bg) ** 2).sum(-1) < 8100
    labels, _ = ndimage.label(near)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    removed = np.isin(labels, border[border > 0])
    return ~removed, bg


def check(path):
    rgba = frames(path, True)
    flat = frames(path, False)
    eaten = left = 0
    for a, f in zip(rgba, flat):
        keep, bg = repair_keeps(f)
        solid = ndimage.binary_erosion(a[..., 3] > 230, iterations=1)
        eaten += int((solid & ~keep).sum())
        left += int(((a[..., 3] < 8) & keep & (f.sum(-1) < 120)).sum())
    n = len(rgba)
    ok = eaten / n < 400 and left / n < 40
    if SHEET:
        from PIL import Image
        disc = np.array([201, 192, 180])
        rows = []
        for i in (3, len(rgba) - 5):
            al = rgba[i][..., 3:] / 255
            true = rgba[i][..., :3] * al + disc * (1 - al)
            fixed = flat[i].copy()
            fixed[~repair_keeps(flat[i])[0]] = disc
            rows.append(np.concatenate([true, fixed], 1))
        name = os.path.splitext(os.path.basename(path))[0] + '.png'
        Image.fromarray(np.concatenate(rows, 0).astype(np.uint8)).save(os.path.join(SHEET, name))
    print(f"{'✓' if ok else '✗'} {os.path.basename(path)}: {n} 帧，每帧被啃掉 {eaten / n:.0f} 像素，留下黑底 {left / n:.0f} 像素，"
          f"底色 {tuple(int(v) for v in bg)}")
    return ok


def same_picture(old, new):
    a, b = frames(old, True), frames(new, True)
    if a.shape != b.shape:
        print(f'✗ 帧数或尺寸不一样：{a.shape} / {b.shape}')
        return False
    alpha_diff = np.abs(a[..., 3] - b[..., 3]).mean()
    grey = 128
    ca = a[..., :3] * a[..., 3:] / 255 + grey * (1 - a[..., 3:] / 255)
    cb = b[..., :3] * b[..., 3:] / 255 + grey * (1 - b[..., 3:] / 255)
    d = np.abs(ca - cb)
    ok = alpha_diff < 1 and d.mean() < 1.5
    print(f"{'✓' if ok else '✗'} 和原视频比：透明度平均差 {alpha_diff:.2f}/255，画面平均差 {d.mean():.2f}/255，"
          f"差 40 以上的像素占 {100 * (d.max(-1) > 40).mean():.3f}%")
    return ok


SHEET = None

if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--sheet':
        SHEET = args[1]
        os.makedirs(SHEET, exist_ok=True)
        args = args[2:]
    good = True
    if args and args[0] == '--against':
        good = same_picture(args[1], args[2]) and good
        args = args[2:]
    for p in args:
        good = check(p) and good
    sys.exit(0 if good else 1)
