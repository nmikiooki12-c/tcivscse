# 產生 PWA icon：深夜紫漸層底＋白色 < >＋淡紫色斜線（和網站的 </> 標誌一致）
# 用法（需要 Python 和 Pillow：pip install pillow）：python scripts/make-icons.py public/icons
import sys
from PIL import Image, ImageDraw

out = sys.argv[1]
SS = 4  # 超取樣倍數，縮小後邊緣比較平滑
TOP = (0x3a, 0x1f, 0xb0)
BOTTOM = (0x0b, 0x08, 0x20)
WHITE = (255, 255, 255, 255)
LAVENDER = (0xa2, 0x8b, 0xff, 255)

# 標誌的線段（以 512 為基準）
CHEVRONS = [[(196, 196), (136, 256), (196, 316)], [(316, 196), (376, 256), (316, 316)]]
SLASH = [(282, 172), (230, 340)]
STROKE = 30


def gradient(size):
    img = Image.new('RGBA', (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)) + (255,)
    return img


def polyline(draw, pts, width, color):
    draw.line(pts, fill=color, width=round(width), joint='curve')
    r = width / 2
    for x, y in (pts[0], pts[-1]):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def make(size, scale=1.0, rounded=False):
    big = size * SS
    img = gradient(big // 4).resize((big, big), Image.BILINEAR)
    d = ImageDraw.Draw(img)
    k = big / 512 * scale
    off = big / 2 - 256 * k
    tf = lambda p: (p[0] * k + off, p[1] * k + off)
    for c in CHEVRONS:
        polyline(d, [tf(p) for p in c], STROKE * k, WHITE)
    polyline(d, [tf(p) for p in SLASH], STROKE * k, LAVENDER)
    if rounded:
        mask = Image.new('L', (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=big * 0.22, fill=255)
        img.putalpha(mask)
    return img.resize((size, size), Image.LANCZOS)


# any：圓角，桌面安裝時直接顯示
make(192, rounded=True).save(f'{out}/icon-192.png', optimize=True)
make(512, rounded=True).save(f'{out}/icon-512.png', optimize=True)
# maskable：滿版，圖案縮到安全區（中間 80% 的圓）裡，Android 會自己裁形狀
make(512, scale=0.8).save(f'{out}/icon-maskable-512.png', optimize=True)
# iOS 會自己加圓角，所以給滿版
make(180).convert('RGB').save(f'{out}/apple-touch-icon.png', optimize=True)
print('done')
