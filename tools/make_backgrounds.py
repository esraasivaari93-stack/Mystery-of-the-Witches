"""Profil arka planlarını üretir (sisli orman katmanları). Kullanım: python3 tools/make_backgrounds.py"""
import math
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np

W, H = 1920, 1080

PROFILES = {
    'forest': dict(
        sky_top=(52, 60, 52), sky_bot=(92, 96, 82), fog=(150, 150, 130),
        trunk=(38, 32, 26), leaves=[(120, 50, 25), (150, 70, 30), (70, 80, 40), (95, 40, 25)],
        accents=[(200, 60, 30), (220, 90, 40)], accent_mode='berries',
        light=(220, 200, 150), bokeh=(240, 200, 120), ground=(40, 34, 24), seed=1),
    'moon': dict(
        sky_top=(40, 30, 62), sky_bot=(96, 80, 130), fog=(160, 140, 200),
        trunk=(34, 26, 44), leaves=[(70, 50, 100), (90, 60, 130), (55, 45, 80)],
        accents=[(170, 110, 220), (200, 150, 240), (140, 90, 200)], accent_mode='wisteria',
        light=(200, 160, 255), bokeh=(210, 160, 255), ground=(36, 28, 48), seed=2),
    'sun': dict(
        sky_top=(150, 140, 110), sky_bot=(210, 190, 150), fog=(240, 225, 190),
        trunk=(80, 70, 55), leaves=[(150, 150, 100), (120, 130, 80), (180, 160, 110)],
        accents=[(255, 230, 160), (255, 245, 210)], accent_mode='rays',
        light=(255, 230, 170), bokeh=(255, 235, 180), ground=(90, 80, 55), seed=3),
}


def blur_pm(L, r):
    """Önceden çarpılmış alfa ile bulanıklaştırma (koyu kenar halesi oluşmaz)."""
    a = np.asarray(L).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, al * 255], axis=2)
    chans = [Image.fromarray(pm[..., i].clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)) for i in range(4)]
    b = np.stack([np.asarray(c).astype(np.float32) for c in chans], axis=2)
    al2 = np.maximum(b[..., 3:4] / 255.0, 1e-4)
    rgb = np.where(b[..., 3:4] > 0.5, b[..., :3] / al2, 0)
    return Image.fromarray(np.concatenate([rgb, b[..., 3:4]], axis=2).clip(0, 255).astype(np.uint8), 'RGBA')


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def layer():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))


def trees(rnd, n, color, alpha, wmin, wmax, blur):
    L = layer()
    d = ImageDraw.Draw(L)
    for _ in range(n):
        x = rnd.uniform(-50, W + 50)
        w = rnd.uniform(wmin, wmax)
        lean = rnd.uniform(-40, 40)
        pts = [(x - w / 2, H), (x + w / 2, H), (x + w * 0.35 + lean, -20), (x - w * 0.35 + lean, -20)]
        d.polygon(pts, fill=color + (alpha,))
        # dallar
        for _ in range(rnd.randint(1, 4)):
            y = rnd.uniform(0, H * 0.5)
            dx = rnd.choice([-1, 1]) * rnd.uniform(60, 220)
            d.line([(x + lean * (1 - y / H), y), (x + dx, y - rnd.uniform(40, 160))], fill=color + (alpha,), width=max(2, int(w * 0.18)))
    return blur_pm(L, blur)


def canopy(rnd, colors, count, blur, ymax, alpha):
    L = layer()
    d = ImageDraw.Draw(L)
    for _ in range(count):
        x = rnd.uniform(0, W)
        y = rnd.uniform(-60, ymax) * (rnd.random() ** 1.6)
        r = rnd.uniform(10, 46)
        c = rnd.choice(colors)
        d.ellipse([x - r, y - r * 0.7, x + r, y + r * 0.7], fill=c + (alpha,))
    return blur_pm(L, blur)


def berries(rnd, colors, blur):
    L = layer()
    d = ImageDraw.Draw(L)
    for _ in range(70):
        cx, cy = rnd.uniform(0, W), rnd.uniform(0, H * 0.35) * rnd.random()
        for _ in range(rnd.randint(5, 14)):
            x, y = cx + rnd.gauss(0, 14), cy + rnd.gauss(0, 10)
            r = rnd.uniform(3, 7)
            d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice(colors) + (230,))
    return blur_pm(L, blur)


def wisteria(rnd, colors, blur):
    L = layer()
    d = ImageDraw.Draw(L)
    for _ in range(110):
        x = rnd.uniform(0, W)
        y0 = rnd.uniform(-30, 120)
        length = rnd.uniform(80, 320)
        for k in range(int(length / 6)):
            t = k * 6 / length
            r = 7 * (1 - t) + 2
            xx = x + math.sin(t * 3 + x) * 6 + rnd.gauss(0, 3)
            yy = y0 + k * 6
            d.ellipse([xx - r, yy - r, xx + r, yy + r], fill=rnd.choice(colors) + (int(200 * (1 - t * 0.6)),))
    return blur_pm(L, blur)


def rays(rnd, color):
    L = layer()
    d = ImageDraw.Draw(L)
    sx, sy = W * 0.82, -120
    for _ in range(14):
        ang = math.radians(rnd.uniform(100, 150))
        spread = math.radians(rnd.uniform(1.5, 4))
        far = 2600
        p1 = (sx + math.cos(ang - spread) * far, sy + math.sin(ang - spread) * far)
        p2 = (sx + math.cos(ang + spread) * far, sy + math.sin(ang + spread) * far)
        d.polygon([(sx, sy), p1, p2], fill=color + (rnd.randint(18, 40),))
    return blur_pm(L, 25)


def bokeh(rnd, color, n, blur):
    L = layer()
    d = ImageDraw.Draw(L)
    for _ in range(n):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H * 0.8)
        r = rnd.uniform(3, 16)
        d.ellipse([x - r, y - r, x + r, y + r], fill=color + (rnd.randint(40, 140),))
    return blur_pm(L, blur)


def fog_band(color, y0, y1, alpha):
    a = np.zeros((H, W, 4), np.uint8)
    a[..., :3] = color
    ys = np.arange(H)
    t = np.clip((ys - y0) / max(1, (y1 - y0)), 0, 1)
    prof = np.sin(t * math.pi) * alpha
    a[..., 3] = prof[:, None].astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def make(name, p):
    rnd = random.Random(p['seed'])
    ys = np.linspace(0, 1, H)[:, None, None]
    base = (np.array(p['sky_top']) * (1 - ys) + np.array(p['sky_bot']) * ys) * np.ones((1, W, 1))
    img = Image.fromarray(base.astype(np.uint8), 'RGB').convert('RGBA')

    far = lerp(p['trunk'], p['fog'], 0.65)
    mid = lerp(p['trunk'], p['fog'], 0.35)
    img = Image.alpha_composite(img, trees(rnd, 40, far, 150, 20, 60, 16))
    img = Image.alpha_composite(img, fog_band(p['fog'], H * 0.3, H * 1.1, 90))
    img = Image.alpha_composite(img, trees(rnd, 16, mid, 210, 40, 110, 9))
    img = Image.alpha_composite(img, canopy(rnd, p['leaves'], 500, 10, H * 0.55, 200))
    if p['accent_mode'] == 'berries':
        img = Image.alpha_composite(img, berries(rnd, p['accents'], 3.5))
    elif p['accent_mode'] == 'wisteria':
        img = Image.alpha_composite(img, wisteria(rnd, p['accents'], 3.5))
    else:
        img = Image.alpha_composite(img, rays(rnd, p['accents'][1]))
    img = Image.alpha_composite(img, fog_band(p['fog'], H * 0.55, H * 1.2, 70))
    img = Image.alpha_composite(img, trees(rnd, 6, p['trunk'], 255, 90, 170, 6))
    img = Image.alpha_composite(img, canopy(rnd, p['leaves'], 160, 6, H * 0.25, 235))
    img = Image.alpha_composite(img, bokeh(rnd, p['bokeh'], 120, 4))

    # Zemin
    g = layer()
    gd = ImageDraw.Draw(g)
    gd.rectangle([0, H * 0.86, W, H], fill=p['ground'] + (255,))
    g = blur_pm(g, 30)
    img = Image.alpha_composite(img, g)

    rgb = np.asarray(img.convert('RGB')).astype(float)
    yy, xx = np.mgrid[0:H, 0:W]
    dist = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    vig = np.clip(1 - 0.7 * np.clip(dist - 0.45, 0, 1) ** 1.2, 0.25, 1)
    # Oyun alanının okunabilirliği için genel karartma
    rgb = rgb * vig[..., None] * 0.72
    noise = np.random.default_rng(p['seed']).normal(0, 3, rgb.shape)
    out = Image.fromarray(np.clip(rgb + noise, 0, 255).astype(np.uint8))
    out.save(f'public/assets/profiles/{name}/background.jpg', quality=88)
    return out


if __name__ == '__main__':
    for n, p in PROFILES.items():
        make(n, p)
        print('ok', n)
