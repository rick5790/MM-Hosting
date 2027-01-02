#!/bin/sh
# 把透明 WebM 里「透明处底下藏着的颜色」换成和默认小人一样的米色，画面和透明度不变。
#
# 为什么：Safari / iPhone 有时丢掉 WebM 的透明通道，首页会自己抠图
# （index.html 的 startAlphaRepair：从边缘开始，去掉和底色相近且连通的像素）。
# 底下是黑色时，小人的深棕描边和黑底太接近，会被啃出毛边，手臂围住的地方留黑块。
# 底下是米色就抠得干净。新做的节日视频导出后都要过一遍这个脚本。
#
# 用法（需要带 libvpx 的 ffmpeg；FFMPEG 可指定路径）：
#   sh scripts/mascots/fill-under-alpha.sh 输入.webm 输出.webm
# 检查：python scripts/mascots/check-under-alpha.py 输出.webm
set -eu
FFMPEG="${FFMPEG:-ffmpeg}"
in="$1"; out="$2"
# 透明度 12% 以上的像素保留原色，以下的逐渐换成米色；透明通道原样带过去。
"$FFMPEG" -v error -y -c:v libvpx-vp9 -i "$in" -f lavfi -i "color=0xeddfcc:s=1280x720:r=24" \
  -filter_complex "[0:v]format=rgba,split[a][b];[a]alphaextract,split[al][m0];[m0]lutyuv=y='clip(val*8,0,255)',format=gbrp[m];[b]format=gbrp[fg];[1:v]format=gbrp[bg];[bg][fg][m]maskedmerge[rgb];[rgb][al]alphamerge,format=yuva420p" \
  -frames:v 192 -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 18 -row-mt 1 -threads 3 -auto-alt-ref 0 -an "$out"
