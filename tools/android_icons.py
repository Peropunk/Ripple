# Writes launcher icons + splash images into the Android project (no extra npm tooling needed).
import os
from PIL import Image, ImageDraw
RES = 'android/app/src/main/res'
full = Image.open('assets/icon-only.png').convert('RGBA')
fg = Image.open('assets/icon-foreground.png').convert('RGBA')
bg = Image.open('assets/icon-background.png').convert('RGBA')
LAUNCH = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, s in LAUNCH.items():
    out = f'{RES}/mipmap-{d}'
    sq = full.resize((s, s), Image.LANCZOS)
    m = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s * 4, s * 4], radius=s * 4 * 0.22, fill=255)
    rr = Image.new('RGBA', (s, s), (0, 0, 0, 0)); rr.paste(sq, (0, 0), m.resize((s, s), Image.LANCZOS)); rr.save(f'{out}/ic_launcher.png')
    m = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(m).ellipse([0, 0, s * 4, s * 4], fill=255)
    rd = Image.new('RGBA', (s, s), (0, 0, 0, 0)); rd.paste(sq, (0, 0), m.resize((s, s), Image.LANCZOS)); rd.save(f'{out}/ic_launcher_round.png')
    a = int(s * 108 / 48)
    fg.resize((a, a), Image.LANCZOS).save(f'{RES}/mipmap-{d}/ic_launcher_foreground.png')
    bg.resize((a, a), Image.LANCZOS).convert('RGB').save(f'{RES}/mipmap-{d}/ic_launcher_background.png')
mark = full.resize((512, 512), Image.LANCZOS)
mm = Image.new('L', (2048, 2048), 0); ImageDraw.Draw(mm).rounded_rectangle([0, 0, 2048, 2048], radius=460, fill=255); mm = mm.resize((512, 512), Image.LANCZOS)
SPL = {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (720, 1280), 'xxhdpi': (960, 1600), 'xxxhdpi': (1280, 1920)}
def splash(w, h, path):
    img = Image.new('RGB', (w, h), (219, 233, 203))
    s = int(min(w, h) * 0.32)
    img.paste(mark.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2), mm.resize((s, s), Image.LANCZOS))
    img.save(path)
for d, (w, h) in SPL.items():
    splash(w, h, f'{RES}/drawable-port-{d}/splash.png'); splash(h, w, f'{RES}/drawable-land-{d}/splash.png')
splash(480, 320, f'{RES}/drawable/splash.png')
print('android icons + splash written')
