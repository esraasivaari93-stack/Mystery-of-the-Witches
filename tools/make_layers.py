"""Dekupe figürü iki katmana ayırır: kedisiz cadı ve ayrı kedi.

Kedi maskeleri, figürün kedi bölgesinden BiRefNet ile çıkarıldı (tools/catmasks):
  python3 tools/make_layers.py [kedi_maske_klasörü]   (varsayılan: tools/catmasks)
Ayrıca hareket için gerekli yüz, el ve kedi bilgilerini src/render/rig.ts dosyasına yazar.
"""
import json, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

MASKS = sys.argv[1] if len(sys.argv) > 1 else 'tools/catmasks'
ROOT = 'public/assets/profiles'
cat_boxes = json.load(open('tools/cat_boxes.json'))
faces = json.load(open('tools/faces.json'))
hands = json.load(open('tools/hands.json'))
figs = json.load(open('tools/figure_boxes.json'))
# Asa uçları (profiles.ts) figür koordinatına çevrilir
src_ts = open('src/render/profiles.ts').read()
tips = {}
order = re.findall(r"^    id: '(\w+)'", src_ts, re.M)
stage_rows = re.findall(r"tip: \[([\d.]+), ([\d.]+)\], src: \[(\d+), (\d+)\], crop: \[(\d+), (\d+), (\d+), (\d+)\]", src_ts)
for i, row in enumerate(stage_rows):
    tu, tv, sw, sh, x0, y0, x1, y1 = map(float, row)
    tips[f'{order[i // 4]}_{i % 4 + 1}'] = [tu * sw - x0, tv * sh - y0]
# Kedi maskesine taşmış asa, etek ve bacak parçaları (figür pikselleri, çokgen)
NOT_CAT = {
    'moon_4': [[(120, 530), (165, 530), (165, 728), (146, 728)], [(0, 802), (24, 802), (24, 890), (0, 890)]],
    'sun_4': [[(250, 560), (271, 560), (271, 890), (250, 890)]],
}

rig = {}
for key, (u0, v0, u1, v1) in cat_boxes.items():
    p, s = key.split('_')
    fig = Image.open(f'{ROOT}/{p}/figure{s}.webp').convert('RGBA')
    W, H = fig.size
    arr = np.asarray(fig).astype(np.float32)
    a = arr[:, :, 3] / 255
    m = np.asarray(Image.open(f'{MASKS}/cat_{key}.png'), np.float32) / 255
    # Kedi kutusu dışını yumuşakça sıfırla
    box = Image.new('L', (W, H), 0)
    bx0, by0, bx1, by1 = int((u0 - 0.02) * W), int((v0 - 0.03) * H), int((u1 + 0.02) * W), H
    box.paste(255, (bx0, by0, bx1, by1))
    box = np.asarray(box.filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
    m = m * box
    if key in NOT_CAT:
        cut = Image.new('L', (W, H), 255)
        for poly in NOT_CAT[key]:
            ImageDraw.Draw(cut).polygon(poly, fill=0)
        m = m * np.asarray(cut.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
    cat_a = np.clip(m * 1.15, 0, 1) * a
    # Cadı katmanı: kedinin yarı saydam kenar izi de kalmasın
    remove = np.asarray(Image.fromarray((np.clip(m * 2.2, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), np.float32) / 255
    witch_a = a * (1 - remove)

    witch = arr.copy(); witch[:, :, 3] = witch_a * 255
    Image.fromarray(witch.astype(np.uint8)).save(f'{ROOT}/{p}/witch{s}.webp', quality=90, method=6)

    ys, xs = np.where(cat_a > 0.1)
    cx0, cy0, cx1, cy1 = int(xs.min()) - 2, int(ys.min()) - 2, int(xs.max()) + 3, int(ys.max()) + 1
    cx0 = max(cx0, 0); cy0 = max(cy0, 0); cx1 = min(cx1, W); cy1 = min(cy1, H)
    cat = arr.copy(); cat[:, :, 3] = cat_a * 255
    Image.fromarray(cat.astype(np.uint8)).crop((cx0, cy0, cx1, cy1)).save(f'{ROOT}/{p}/cat{s}.webp', quality=90, method=6)

    # Kedinin başı (üst bölgenin ağırlık merkezi) ve kuyruğunun ucu (alt şeritte gövdeden en uzak nokta)
    ca = cat_a[cy0:cy1, cx0:cx1]
    h = ca.shape[0]
    yy, xx = np.mgrid[0:h, 0:ca.shape[1]]
    top = ca[: int(h * 0.24)]
    head = [float((xx[: int(h * 0.24)] * top).sum() / top.sum()), float((yy[: int(h * 0.24)] * top).sum() / top.sum())]
    mid = ca[int(h * 0.35): int(h * 0.7)]
    body_x = float((xx[int(h * 0.35): int(h * 0.7)] * mid).sum() / mid.sum())
    low = ca[int(h * 0.78):] > 0.5
    ly, lx = np.where(low)
    far = np.argmax(np.abs(lx - body_x))
    tail_tip = [float(lx[far]), float(ly[far] + int(h * 0.78))]
    f = faces[key]
    rig[key] = {
        'size': [W, H],
        'eyes': [[round(e[0] * W, 1), round(e[1] * H, 1)] for e in f['eyes']],
        'mouth': [round(f['mouth'][0] * W, 1), round(f['mouth'][1] * H, 1)],
        'hand': [round(hands[key][0] * W, 1), round(hands[key][1] * H, 1)],
        'cat': [cx0, cy0, cx1, cy1],
        'head': [round(head[0], 1), round(head[1], 1)],
        'tailTip': [round(tail_tip[0], 1), round(tail_tip[1], 1)],
        'bodyX': round(body_x, 1),
        'tip': [round(tips[key][0], 1), round(tips[key][1], 1)],
    }
    print(key, 'kedi', (cx0, cy0, cx1, cy1), 'baş', head, 'kuyruk', tail_tip)

lines = ['// tools/make_layers.py tarafından üretildi; elle düzenlemeyin.',
         '// Koordinatlar dekupe figürün (figureN.webp) pikselleridir.',
         '',
         'export interface StageRig {',
         '  size: [number, number];',
         '  eyes: [[number, number], [number, number]];',
         '  mouth: [number, number];',
         '  /** Asayı tutan el. */',
         '  hand: [number, number];',
         '  /** Kedinin figürdeki kutusu (x0, y0, x1, y1). */',
         '  cat: [number, number, number, number];',
         '  /** Kedi resminde (kırpılmış) başın merkezi, kuyruğun ucu ve gövdenin ortası. */',
         '  head: [number, number];',
         '  tailTip: [number, number];',
         '  bodyX: number;',
         '  /** Asanın ucu. */',
         '  tip: [number, number];',
         '}',
         '',
         'export const RIG: Record<string, StageRig> = ' + json.dumps(rig, separators=(', ', ': ')).replace('}, ', '},\n  ').replace('{"', '{\n  "', 1).replace('"', "'") + ';',
         '']
open('src/render/rig.ts', 'w').write('\n'.join(lines))
