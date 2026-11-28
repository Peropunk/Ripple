# Generates the app icon + splash source images for @capacitor/assets.
import math
from PIL import Image, ImageDraw, ImageFilter

SS = 4  # supersample

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def water(size):
    img = Image.new('RGB', (size, size))
    top, bot = (180, 226, 218), (110, 186, 192)
    px = img.load()
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - size * .42, y - size * .38) / (size * .9)
            c = lerp(top, bot, min(1, y / size * .6 + d * .6))
            px[x, y] = c
    return img

def rings(draw, cx, cy, s, alpha_scale=1.0):
    for r, w, a in [(0.36, 0.018, 200), (0.30, 0.012, 140), (0.47, 0.012, 90)]:
        rr = r * s
        draw.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=(255, 255, 255, int(a * alpha_scale)), width=max(1, int(w * s)))

def boat(layer, cx, cy, s, ang):
    L = s * 0.25  # half length
    def P(x, y):
        ca, sa = math.cos(ang), math.sin(ang)
        return (cx + (x * ca - y * sa) * L, cy + (x * sa + y * ca) * L)
    d = ImageDraw.Draw(layer)
    hull = [(1, 0), (.55, .36), (-.55, .36), (-1, 0), (-.55, -.36), (.55, -.36)]
    # shadow
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon([(x + s * .025, y + s * .04) for x, y in [P(*p) for p in hull]], fill=(20, 70, 80, 90))
    sh = sh.filter(ImageFilter.GaussianBlur(s * .02))
    layer.alpha_composite(sh)
    d.polygon([P(*p) for p in hull], fill=(255, 253, 247, 255))
    d.polygon([P(1, 0), P(.55, .36), P(-.55, .36), P(-1, 0)], fill=(234, 228, 216, 255))
    d.polygon([P(.65, 0), P(0, -.25), P(-.65, 0)], fill=(255, 255, 255, 255))
    d.polygon([P(.65, 0), P(0, .2), P(-.65, 0)], fill=(218, 211, 198, 255))
    d.line([P(.65, 0), P(-.65, 0)], fill=(120, 140, 150, 120), width=max(1, int(s * .004)))

def compose(size, with_bg=True, scale=1.0):
    S = size * SS
    base = water(S // 8).resize((S, S), Image.BICUBIC).convert('RGBA') if with_bg else Image.new('RGBA', (S, S), (0, 0, 0, 0))
    over = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cx, cy = S / 2, S / 2 + S * .02
    rings(ImageDraw.Draw(over), cx, cy + S * .04 * scale, S * scale)
    base.alpha_composite(over)
    boat(base, cx, cy - S * .01 * scale, S * scale, -math.pi / 2 + 0.55)
    return base.resize((size, size), Image.LANCZOS)

compose(1024).convert('RGB').save('assets/icon-only.png')
compose(1024, with_bg=False, scale=0.62).save('assets/icon-foreground.png')
water(128).resize((1024, 1024), Image.BICUBIC).save('assets/icon-background.png')
# splash: soft bank colour with the icon mark in the middle
sp = Image.new('RGBA', (2732, 2732), (219, 233, 203, 255))
mark = compose(640)
m = Image.new('L', (640 * SS, 640 * SS), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, 640 * SS, 640 * SS], radius=150 * SS, fill=255)
m = m.resize((640, 640), Image.LANCZOS)
sp.paste(mark, (1046, 1046), m)
sp.convert('RGB').save('assets/splash.png'); sp.convert('RGB').save('assets/splash-dark.png')
# Play Store hi-res icon (512) + feature graphic (1024x500)
compose(512).convert('RGB').save('assets/play-icon-512.png')
print('icons done')
