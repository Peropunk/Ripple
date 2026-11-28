# Paints the full-screen launch splash (a pond seen from above: border garden, lily pads,
# a koi, ripple rings, the paper boat and the "Ripple" wordmark) and writes it into the
# game (www/img/splash.jpg). It is cropped to fill the screen, so keep key art near the middle.
import math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1440, 3200
SS = 2                      # supersample for smooth edges
random.seed(11)
RES = 'android/app/src/main/res'
FONT_TITLE = 'tools/fonts/Fraunces-SemiBoldItalic.ttf'
FONT_TAG = 'tools/fonts/Quicksand-SemiBold.ttf'

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))

def vgrad(w, h, stops):
    img = Image.new('RGB', (1, 256))
    for y in range(256):
        t = y / 255
        for i in range(len(stops) - 1):
            (t0, c0), (t1, c1) = stops[i], stops[i + 1]
            if t0 <= t <= t1:
                img.putpixel((0, y), lerp(c0, c1, (t - t0) / (t1 - t0))); break
    return img.resize((w, h), Image.BICUBIC)

def paint():
    w, h = W * SS, H * SS
    S = lambda v: int(v * SS)
    # grass all around
    img = vgrad(w, h, [(0, (182, 227, 148)), (1, (150, 210, 118))]).convert('RGBA')
    d = ImageDraw.Draw(img)
    for _ in range(1400):
        x, y = random.random() * w, random.random() * h
        l = S(10 + random.random() * 10)
        for k in (-1, 0, 1):
            d.line([(x, y), (x + k * S(5), y - l * (1 if k == 0 else .75))], fill=(126, 190, 96, 255), width=S(3))
    # pond with a sandy rim
    m = S(70); r = S(220)
    rim = Image.new('RGBA', (w, h), (0, 0, 0, 0)); rd = ImageDraw.Draw(rim)
    rd.rounded_rectangle([m - S(18), m - S(18), w - m + S(18), h - m + S(18)], radius=r + S(18), fill=(255, 240, 207, 255))
    img.alpha_composite(shadow_of(rim, S))
    img.alpha_composite(rim)
    water = vgrad(w, h, [(0, (134, 234, 223)), (0.45, (52, 190, 205)), (1, (15, 128, 168))]).convert('RGBA')
    mask = Image.new('L', (w, h), 0); ImageDraw.Draw(mask).rounded_rectangle([m, m, w - m, h - m], radius=r, fill=255)
    img.paste(water, (0, 0), mask)
    # soft light on the water + shallows
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    for cx, cy, rr, a in [(0.3, 0.22, 0.42, 70), (0.75, 0.55, 0.5, 45), (0.35, 0.82, 0.38, 40)]:
        gd.ellipse([w * cx - w * rr, h * cy - w * rr, w * cx + w * rr, h * cy + w * rr], fill=(255, 255, 255, a))
    glow = glow.filter(ImageFilter.GaussianBlur(S(160)))
    gm = Image.new('RGBA', (w, h), (0, 0, 0, 0)); gm.paste(glow, (0, 0), mask); img.alpha_composite(gm)
    edge = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle([m, m, w - m, h - m], radius=r, outline=(255, 255, 255, 90), width=S(40))
    edge = edge.filter(ImageFilter.GaussianBlur(S(14))); em = Image.new('RGBA', (w, h), (0, 0, 0, 0)); em.paste(edge, (0, 0), mask); img.alpha_composite(em)
    # sparkles
    d = ImageDraw.Draw(img)
    for _ in range(16):
        x, y = m + random.random() * (w - 2 * m), m + random.random() * (h - 2 * m); l = S(6 + random.random() * 8)
        d.line([(x - l, y), (x + l, y)], fill=(255, 255, 255, 120), width=S(3))

    # lily pads
    for (px, py, pr, flower) in [(0.2, 0.26, 70, True), (0.31, 0.31, 46, False), (0.8, 0.86, 64, True), (0.69, 0.9, 40, False), (0.84, 0.2, 48, False)]:
        lily(img, w * px, h * py, S(pr), flower, S)
    # koi
    koi(img, w * 0.73, h * 0.335, S, -2.3)
    koi(img, w * 0.27, h * 0.84, S, -0.5, white=True)
    # ripple rings around the boat
    cx, cy = w * 0.5, h * 0.47
    rings = Image.new('RGBA', (w, h), (0, 0, 0, 0)); rg = ImageDraw.Draw(rings)
    for rr, a, wd in [(150, 230, 9), (205, 160, 6), (290, 110, 6), (400, 70, 5), (540, 40, 4)]:
        R = S(rr); rg.ellipse([cx - R, cy - R, cx + R, cy + R], outline=(255, 255, 255, a), width=S(wd))
    img.alpha_composite(rings)
    boat(img, cx, cy, S(150), -math.pi / 2 + 0.45)
    # garden border
    border(img, m, r, S)
    # title + tagline
    d = ImageDraw.Draw(img)
    ft = ImageFont.truetype(FONT_TITLE, S(250)); fg = ImageFont.truetype(FONT_TAG, S(60))
    ty = h * 0.635
    tw = d.textlength('Ripple', font=ft)
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).text(((w - tw) / 2, ty + S(16)), 'Ripple', font=ft, fill=(20, 90, 110, 120))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(S(18))))
    d.text(((w - tw) / 2, ty), 'Ripple', font=ft, fill=(255, 255, 255, 255))
    tag = 'Guide the paper boat home'
    gw = d.textlength(tag, font=fg)
    d.text(((w - gw) / 2, ty + S(330)), tag, font=fg, fill=(255, 255, 255, 235))
    return img.resize((W, H), Image.LANCZOS).convert('RGB')

def shadow_of(layer, S):
    a = layer.split()[3].filter(ImageFilter.GaussianBlur(S(40)))
    sh = Image.new('RGBA', layer.size, (60, 90, 50, 0)); sh.putalpha(a.point(lambda v: v * 70 // 255))
    return sh

def lily(img, x, y, r, flower, S):
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse([x - r + S(8), y - r + S(12), x + r + S(8), y + r + S(12)], fill=(10, 90, 110, 70))
    a0 = random.random() * 360
    d.pieslice([x - r, y - r, x + r, y + r], a0 + 20, a0 + 360, fill=(111, 178, 102, 255))
    d.pieslice([x - r * .8, y - r * .8, x + r * .8, y + r * .8], a0 + 24, a0 + 356, fill=(140, 204, 120, 255))
    for k in range(7):
        ang = math.radians(a0 + 40 + k * 46)
        d.line([(x, y), (x + math.cos(ang) * r * .85, y + math.sin(ang) * r * .85)], fill=(80, 140, 80, 140), width=S(3))
    if flower:
        fx, fy = x - r * .25, y + r * .1
        for k in range(8):
            ang = k / 8 * math.tau
            px, py = fx + math.cos(ang) * r * .2, fy + math.sin(ang) * r * .2
            d.ellipse([px - r * .16, py - r * .16, px + r * .16, py + r * .16], fill=(250, 170, 196, 255))
        d.ellipse([fx - r * .1, fy - r * .1, fx + r * .1, fy + r * .1], fill=(255, 220, 110, 255))
    img.alpha_composite(lay)

def koi(img, x, y, S, ang, white=False):
    L = S(215); lay = Image.new('RGBA', (int(L * 2.2), int(L * 1.2)), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    cx, cy = lay.width * 0.55, lay.height / 2
    body = []
    for i in range(41):
        t = i / 40; xx = cx + L * 0.5 - t * L; wid = L * 0.16 * math.sin(math.pi * min(1, t * 1.15 + 0.05)) ** 0.8
        body.append((xx, cy - wid))
    body += [(p[0], 2 * cy - p[1]) for p in reversed(body)]
    base, spot = ((255, 244, 228), (255, 96, 40)) if white else ((255, 140, 50), (255, 247, 235))
    tx = cx - L * 0.5
    d.polygon([(tx + S(6), cy), (tx - L * 0.28, cy - L * 0.2), (tx - L * 0.18, cy), (tx - L * 0.28, cy + L * 0.2)], fill=base[:3] + (210,))
    for sd in (-1, 1):
        d.ellipse([cx + L * 0.12, cy + sd * L * 0.13 - S(8), cx + L * 0.3, cy + sd * L * 0.13 + S(8)], fill=(255, 190, 140, 200))
    d.polygon(body, fill=base + (255,))
    mask = Image.new('L', lay.size, 0); ImageDraw.Draw(mask).polygon(body, fill=255)
    spots = Image.new('RGBA', lay.size, (0, 0, 0, 0)); sd_ = ImageDraw.Draw(spots)
    for (ox, oy, rx, ry) in [(0.32, 0.02, 0.12, 0.09), (-0.02, -0.05, 0.13, 0.08), (-0.3, 0.03, 0.08, 0.05)]:
        sd_.ellipse([cx + L * ox - L * rx, cy + L * oy - L * ry, cx + L * ox + L * rx, cy + L * oy + L * ry], fill=spot + (255,))
    lay.paste(spots, (0, 0), Image.composite(spots, Image.new('RGBA', lay.size), mask).split()[3])
    d.ellipse([cx + L * 0.4, cy - L * 0.06, cx + L * 0.43, cy - L * 0.03], fill=(40, 40, 50, 255))
    d.ellipse([cx + L * 0.4, cy + L * 0.03, cx + L * 0.43, cy + L * 0.06], fill=(40, 40, 50, 255))
    rot = lay.rotate(-math.degrees(ang), resample=Image.BICUBIC, expand=True)
    sh = Image.new('RGBA', rot.size, (10, 70, 90, 0)); sh.putalpha(rot.split()[3].point(lambda v: v * 60 // 255)); sh = sh.filter(ImageFilter.GaussianBlur(S(8)))
    img.alpha_composite(sh, (int(x - rot.width / 2 + S(14)), int(y - rot.height / 2 + S(20))))
    img.alpha_composite(rot, (int(x - rot.width / 2), int(y - rot.height / 2)))

def boat(img, cx, cy, L, ang):
    def P(x, y):
        ca, sa = math.cos(ang), math.sin(ang)
        return (cx + (x * ca - y * sa) * L, cy + (x * sa + y * ca) * L)
    hull = [(1, 0), (.55, .38), (-.55, .38), (-1, 0), (-.55, -.38), (.55, -.38)]
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon([(px + L * .1, py + L * .16) for px, py in [P(*p) for p in hull]], fill=(10, 70, 90, 90))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(L * .08)))
    d = ImageDraw.Draw(img)
    d.polygon([P(*p) for p in hull], fill=(255, 253, 247, 255))
    d.polygon([P(1, 0), P(.55, .38), P(-.55, .38), P(-1, 0)], fill=(234, 228, 216, 255))
    d.polygon([P(.65, 0), P(0, -.25), P(-.65, 0)], fill=(255, 255, 255, 255))
    d.polygon([P(.65, 0), P(0, .2), P(-.65, 0)], fill=(218, 211, 198, 255))

def border(img, m, r, S):
    w, h = img.size
    d = ImageDraw.Draw(img)
    leaf = [(79, 154, 72), (109, 187, 90), (154, 217, 122)]
    petals = [(255, 111, 159), (255, 210, 63), (255, 255, 255), (183, 140, 255), (255, 154, 77), (255, 79, 109)]
    # walk the rounded-rect edge
    pts = []
    x0, y0, x1, y1 = m, m, w - m, h - m
    per = 2 * (x1 - x0 + y1 - y0)
    for i in range(260):
        t = (i + random.random() * .6) / 260 * per
        if t < x1 - x0: px, py, nx, ny = x0 + t, y0, 0, -1
        elif t < (x1 - x0) + (y1 - y0): px, py, nx, ny = x1, y0 + t - (x1 - x0), 1, 0
        elif t < 2 * (x1 - x0) + (y1 - y0): px, py, nx, ny = x1 - (t - (x1 - x0) - (y1 - y0)), y1, 0, 1
        else: px, py, nx, ny = x0, y1 - (t - 2 * (x1 - x0) - (y1 - y0)), -1, 0
        # pull corners in along the rounded arc
        cxr = min(max(px, x0 + r), x1 - r); cyr = min(max(py, y0 + r), y1 - r)
        if (px, py) != (cxr, cyr) and (abs(px - cxr) > 0 and abs(py - cyr) > 0):
            a = math.atan2(py - cyr, px - cxr); px, py, nx, ny = cxr + math.cos(a) * r, cyr + math.sin(a) * r, math.cos(a), math.sin(a)
        off = S(10) + random.random() * S(26)
        pts.append((px + nx * off, py + ny * off))
    for (x, y) in pts:
        k = random.random()
        if k < 0.4:
            blobs = [(x + random.uniform(-S(22), S(22)), y + random.uniform(-S(22), S(22)), S(18) + random.random() * S(16)) for _ in range(6)]
            for bx, by, br in blobs: d.ellipse([bx - br + S(6), by - br + S(9), bx + br + S(6), by + br + S(9)], fill=(40, 90, 40, 70))
            for bx, by, br in blobs: d.ellipse([bx - br, by - br, bx + br, by + br], fill=leaf[0] + (255,))
            for bx, by, br in blobs: d.ellipse([bx - br * .9, by - br * .95, bx + br * .6, by + br * .5], fill=leaf[1] + (255,))
            for bx, by, br in blobs: d.ellipse([bx - br * .7, by - br * .8, bx - br * .05, by - br * .15], fill=leaf[2] + (255,))
        else:
            col = random.choice(petals)
            for _ in range(5):
                a = random.random() * math.tau; lx, ly = x + math.cos(a) * S(16), y + math.sin(a) * S(16)
                d.ellipse([lx - S(16), ly - S(7), lx + S(16), ly + S(7)], fill=leaf[1] + (255,))
            for _ in range(3 + random.randint(0, 3)):
                fx, fy, fr = x + random.uniform(-S(26), S(26)), y + random.uniform(-S(26), S(26)), S(7) + random.random() * S(4)
                c2 = col if random.random() < .75 else random.choice(petals)
                for q in range(5):
                    a = q / 5 * math.tau
                    d.ellipse([fx + math.cos(a) * fr - fr * .85, fy + math.sin(a) * fr - fr * .85, fx + math.cos(a) * fr + fr * .85, fy + math.sin(a) * fr + fr * .85], fill=c2 + (255,))
                d.ellipse([fx - fr * .55, fy - fr * .55, fx + fr * .55, fy + fr * .55], fill=(255, 207, 58, 255))

art = paint()
art.save('assets/splash.png')
art.resize((540, 1200), Image.LANCZOS).save('assets/splash-preview.png')
# shown by the game itself while it starts (object-fit: cover, so it is cropped, never stretched)
art.resize((1080, 2400), Image.LANCZOS).save('www/img/splash.jpg', quality=86, optimize=True, progressive=True)
# small fallback for the native splash plugin's legacy path
art.resize((360, 800), Image.LANCZOS).quantize(colors=128).save(f'{RES}/drawable/splash.png', optimize=True)
print('splash written')
