"""App icons from the product pictures. Needs Pillow: python3 tools/icon.py"""
from pathlib import Path
from PIL import Image, ImageDraw
root = Path(__file__).parent.parent; res = root / 'android/app/src/main/res'; N = 864
fg = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(fg)
def put(name, size, x, floor):
    im = Image.open(root / f'public/goods/{name}.webp').convert('RGBA'); im = im.crop(im.getbbox()); k = size / im.height; im = im.resize((round(im.width * k), size), Image.LANCZOS); fg.alpha_composite(im, (round(x - im.width / 2), floor - size))
d.rounded_rectangle((190, 575, 674, 622), 20, fill='#d9a066'); d.rounded_rectangle((190, 606, 674, 622), 8, fill='#b57d47')
put('milk', 300, 295, 580); put('soda', 262, 570, 580); put('donut', 236, 432, 588)
for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    out = res / f'mipmap-{name}'; out.mkdir(exist_ok=True); fg.resize((round(108 * k),) * 2, Image.LANCZOS).save(out / 'ic_launcher_foreground.png')
    big = Image.new('RGBA', (N, N), '#1f9d7a'); big.alpha_composite(fg); big = big.crop((144, 144, 720, 720)); s = round(48 * k)
    for file, r in (('ic_launcher', 120), ('ic_launcher_round', 288)):
        m = Image.new('L', big.size); ImageDraw.Draw(m).rounded_rectangle((0, 0, 575, 575), r, fill=255); o = big.copy(); o.putalpha(m); o.resize((s, s), Image.LANCZOS).save(out / f'{file}.png')
store = Image.new('RGB', (N, N), '#1f9d7a'); store.paste(fg, (0, 0), fg); (root / 'store').mkdir(exist_ok=True); store.crop((144, 144, 720, 720)).resize((512, 512), Image.LANCZOS).save(root / 'store/icon-512.png')
