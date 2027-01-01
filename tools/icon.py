"""Puts the chosen icon (3C One missing) in the app and the store folder. Needs Pillow and `npm run dev` running:
node tools/icons.mjs <folder> app- && node tools/icons.mjs <folder> 3c && python3 tools/icon.py <folder>"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
root = Path(__file__).parent.parent; res = root / 'android/app/src/main/res'; art = Path(sys.argv[1]); N = 1296; V = N * 72 // 108
full, front, back = (Image.open(art / f'{n}.png').convert('RGBA') for n in ('3c-one-missing', 'app-front', 'app-back'))
# Android shows the middle 72 of 108 units and may cut it to a circle, so the shelf is a little smaller than that.
size = round(V * 0.87); fg = Image.new('RGBA', (N, N)); fg.alpha_composite(front.resize((size, size), Image.LANCZOS), ((N - size) // 2,) * 2); bg = back.resize((N, N), Image.LANCZOS).convert('RGB')
def cut(im, r):
    m = Image.new('L', im.size); ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255); o = im.copy(); o.putalpha(m); return o
both = bg.convert('RGBA'); both.alpha_composite(fg); c = (N - V) // 2; both = both.crop((c, c, c + V, c + V)); square, circle = cut(full, 210), cut(both, V // 2)
for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    out = res / f'mipmap-{name}'; layer, s = (round(108 * k),) * 2, (round(48 * k),) * 2
    for im, file, d in ((fg, 'ic_launcher_foreground', layer), (bg, 'ic_launcher_background', layer), (square, 'ic_launcher', s), (circle, 'ic_launcher_round', s)): im.resize(d, Image.LANCZOS).save(out / f'{file}.png')
full.convert('RGB').resize((512, 512), Image.LANCZOS).save(root / 'store/icon-512.png')
