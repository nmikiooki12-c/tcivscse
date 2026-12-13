"""把台北黑體（Taipei Sans TC Beta，SIL OFL 1.1）切成網頁用的小檔案。

整套字型一個字重就有 20 MB，不能整個放上網站。這裡照 Google Fonts 的作法，
依「常用程度」把字切成一百多份（unicode-range），瀏覽器只會下載這一頁用到的那幾份。

用法（需要 fonttools 和 brotli：pip install fonttools brotli）：
  python scripts/make-webfont.py <字型資料夾> <Google 切法的 css 檔>
產生 public/fonts/taipei-sans/*.woff2 和 src/styles/fonts.css
"""
import re
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

src_dir, ranges_css = Path(sys.argv[1]), Path(sys.argv[2])
out_dir = Path('public/fonts/taipei-sans')
out_dir.mkdir(parents=True, exist_ok=True)
for old in out_dir.glob('*.woff2'):
    old.unlink()

ranges = re.findall(r'unicode-range:\s*([^;]+);', ranges_css.read_text(encoding='utf-8'))

def parse(rng):
    cps = set()
    for part in rng.split(','):
        part = part.strip().removeprefix('U+')
        if '-' in part:
            a, b = part.split('-')
            cps.update(range(int(a, 16), int(b, 16) + 1))
        elif '?' in part:
            cps.update(range(int(part.replace('?', '0'), 16), int(part.replace('?', 'F'), 16) + 1))
        else:
            cps.add(int(part, 16))
    return cps

# 400：一般內文（也拿來當 300–500）；700：標題（也拿來當 600–900，避免瀏覽器自己硬加粗）
weights = [('Regular', '300 500'), ('Bold', '600 900')]
css = ['/* 台北黑體 Taipei Sans TC Beta（JT Foundry，SIL OFL 1.1）。由 scripts/make-webfont.py 產生，不要手改 */']
total = 0
for name, wrange in weights:
    path = src_dir / f'TaipeiSansTCBeta-{name}.ttf'
    font = TTFont(path)
    cmap = set(font.getBestCmap())
    for i, rng in enumerate(ranges):
        cps = parse(rng) & cmap
        if not cps:
            continue
        opts = subset.Options()
        opts.flavor = 'woff2'
        opts.layout_features = ['*']
        opts.name_IDs = ['*']
        opts.notdef_outline = True
        opts.hinting = False
        sub = subset.Subsetter(opts)
        f = TTFont(path)
        sub.populate(unicodes=cps)
        sub.subset(f)
        file = out_dir / f'{name.lower()}-{i:03d}.woff2'
        f.save(file)
        total += file.stat().st_size
        css.append(
            "@font-face{font-family:'Taipei Sans TC';font-style:normal;"
            f"font-weight:{wrange};font-display:swap;"
            f"src:url(/fonts/taipei-sans/{file.name}) format('woff2');unicode-range:{rng.strip()}}}"
        )
    print(name, 'done')

Path('src/styles/fonts.css').write_text('\n'.join(css) + '\n', encoding='utf-8', newline='\n')
# 解題系統（judge.tcivs.org）跨網域載入用的同一份，改成絕對網址（firebase.json 對 /fonts/** 開了 CORS）
Path('public/fonts/taipei-sans/taipei-sans.css').write_text('\n'.join(css).replace('url(/fonts/', 'url(https://tcivs-cse.web.app/fonts/') + '\n', encoding='utf-8', newline='\n')
print(f'{len(css) - 1} files, {total / 1024 / 1024:.1f} MB total')
