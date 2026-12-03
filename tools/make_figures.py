"""Cadı aşama görsellerinden (cadı + kedi) dekupe figürler üretir.

Maskeler BiRefNet ve IS-Net ile çıkarılır (tools/README notuna bakın), ardından
bu betik maskeleri birleştirir, kopan asaları elle verilen yardımcı şekillerle
tamamlar ve public/assets/profiles/<profil>/figure<n>.webp olarak yazar.

Kullanım: python3 tools/make_figures.py <maske_klasörü>
"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

MASKS = sys.argv[1]
ROOT = 'public/assets/profiles'

# Modellerin kaçırdığı asa parçaları: (çizgi noktaları, kalınlık) ve (elips merkez, yarıçap)
PATCHES = {
    'forest_stage4': {
        'lines': [([(386, 150), (372, 200), (368, 260), (366, 330), (352, 420), (340, 500), (328, 590), (318, 700), (310, 800), (306, 850)], 19)],
        'ellipses': [((382, 118), (44, 62))],
    },
    'forest_stage3': {
        'lines': [([(378, 165), (372, 210), (364, 262)], 13)],
        'ellipses': [((377, 118), (40, 54))],
    },
    'sun_stage1': {
        'lines': [([(377, 160), (362, 190), (345, 225), (330, 262), (318, 300)], 15)],
        'ellipses': [((377, 122), (52, 58))],
    },
}

boxes = {}
for p in ['forest', 'moon', 'sun']:
    for s in range(1, 5):
        n = f'{p}_stage{s}'
        im = Image.open(f'{ROOT}/{p}/stage{s}.webp').convert('RGB')
        W, H = im.size
        bi = np.asarray(Image.open(f'{MASKS}/{n}_bi.png'), np.float32) / 255
        isn = np.asarray(Image.open(f'{MASKS}/{n}_mask.png'), np.float32) / 255
        a = np.maximum(np.clip((bi - 0.1) / 0.6, 0, 1), np.clip((isn - 0.45) / 0.35, 0, 1))

        patch = PATCHES.get(n)
        if patch:
            pm = Image.new('L', (W, H), 0)
            d = ImageDraw.Draw(pm)
            for pts, w in patch['lines']:
                d.line(pts, fill=255, width=w, joint='curve')
                for x, y in pts:
                    d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=255)
            for (cx, cy), (rx, ry) in patch['ellipses']:
                d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=235)
            pm = pm.filter(ImageFilter.GaussianBlur(4))
            a = np.maximum(a, np.asarray(pm, np.float32) / 255)

        # Görselin kenarına değen kısımlar düz bir kesik gibi görünmesin diye yumuşat
        ramp = np.clip(np.arange(W) / 14, 0, 1)
        a *= np.minimum(ramp, ramp[::-1])[None, :]
        a *= np.clip((H - 1 - np.arange(H)) / 6, 0, 1)[:, None]
        # Kenarlarda kalan yarı saydam ormanı temizle
        a[a < 0.06] = 0
        alpha = Image.fromarray((a * 255).astype(np.uint8))
        rgba = im.copy(); rgba.putalpha(alpha)
        ys, xs = np.where(a > 0.15)
        x0, y0, x1, y1 = max(0, xs.min() - 4), max(0, ys.min() - 4), min(W, xs.max() + 5), min(H, ys.max() + 1)
        rgba = rgba.crop((x0, y0, x1, y1))
        rgba.save(f'{ROOT}/{p}/figure{s}.webp', quality=90, method=6)
        boxes[n] = {'src': [W, H], 'crop': [int(x0), int(y0), int(x1), int(y1)]}
        print(n, rgba.size)

json.dump(boxes, open('tools/figure_boxes.json', 'w'), indent=1)
