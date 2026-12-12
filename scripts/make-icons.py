# 產生 PWA icon：深色底（#0b0820，和 theme color 一樣）＋白色科網標誌
# 標誌取自設計稿 11111.svg 中間的白色圖形（不含紫色底），座標以原稿的 1000×1000 為準。
# 用法（需要 Python 和 Pillow：pip install pillow）：python scripts/make-icons.py public/icons
import re
import sys
from PIL import Image, ImageDraw

out = sys.argv[1]
SS = 4  # 超取樣倍數，縮小後邊緣比較平滑
BG = (0x0b, 0x08, 0x20, 255)
WHITE = (255, 255, 255, 255)

# 原稿的路徑（全部是 M 加上一串 C 三次貝茲曲線）和圓點，以及各自的 transform
PATH = ('M482.803,715.272C482.803,715.272 521.611,568.825 484.099,557.776C473.404,554.626 444.341,555.536 423.409,554.655'
        'C312.982,550.008 414.368,364.385 478.326,356.452C206.318,517.568 223.046,262.215 440.649,120.27'
        'C416.806,154.134 381.258,245.016 420.712,284.775C440.966,305.185 534.486,284.212 557.809,278.434'
        'C695.143,244.415 669.953,249.373 573.07,336.829C485.946,415.476 554.875,454.982 619.482,460.4'
        'C646.62,462.676 670.617,499.111 657.234,531.336C623.127,613.461 482.803,715.272 482.803,715.272Z')
PATH_TF = (0.871502, 91.765511, 81.455014)
DOT = (504.39, 807.194, 35.964)
DOT_TF = (0.871502, 87.93938, 78.91511)
STROKE = 9.56 * 0.871502  # 原稿的白色描邊，讓形狀稍微飽滿一點


def flatten(d, steps=24):
    nums = [float(n) for n in re.findall(r'-?\d+(?:\.\d+)?', d)]
    pts = [(nums[0], nums[1])]
    for i in range(2, len(nums) - 5, 6):
        p0 = pts[-1]
        p1, p2, p3 = (nums[i], nums[i + 1]), (nums[i + 2], nums[i + 3]), (nums[i + 4], nums[i + 5])
        for s in range(1, steps + 1):
            t = s / steps
            u = 1 - t
            pts.append(tuple(u**3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t**3 * p3[k] for k in (0, 1)))
    return pts


SHAPE = [(x * PATH_TF[0] + PATH_TF[1], y * PATH_TF[0] + PATH_TF[2]) for x, y in flatten(PATH)]
DOT_C = (DOT[0] * DOT_TF[0] + DOT_TF[1], DOT[1] * DOT_TF[0] + DOT_TF[2], DOT[2] * DOT_TF[0])


def make(size, scale=1.0, rounded=False):
    big = size * SS
    img = Image.new('RGBA', (big, big), BG)
    d = ImageDraw.Draw(img)
    # 圖形中心在原稿 (500, 500)；scale = 1 時圖形高約佔畫面 72%
    k = big / 1000 * 1.12 * scale
    tf = lambda x, y: ((x - 500) * k + big / 2, (y - 500) * k + big / 2)
    poly = [tf(x, y) for x, y in SHAPE]
    d.polygon(poly, fill=WHITE)
    d.line(poly + [poly[0]], fill=WHITE, width=max(1, round(STROKE * k)), joint='curve')
    cx, cy = tf(DOT_C[0], DOT_C[1])
    r = (DOT_C[2] + STROKE / 2) * k
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=WHITE)
    if rounded:
        mask = Image.new('L', (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=big * 0.22, fill=255)
        img.putalpha(mask)
    return img.resize((size, size), Image.LANCZOS)


# any：圓角，桌面安裝時直接顯示
make(192, rounded=True).save(f'{out}/icon-192.png', optimize=True)
make(512, rounded=True).save(f'{out}/icon-512.png', optimize=True)
# maskable：滿版，圖案縮到安全區（中間 80% 的圓）裡，Android 會自己裁形狀
make(512, scale=0.78).save(f'{out}/icon-maskable-512.png', optimize=True)
# iOS 會自己加圓角，所以給滿版
make(180, scale=0.9).convert('RGB').save(f'{out}/apple-touch-icon.png', optimize=True)
print('done')
