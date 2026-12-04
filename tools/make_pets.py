"""Kedi yürüme/sürünme ve cadının kediyi okşama karelerini oyun dosyalarına çevirir.

Kaynak: tools/sheets/cat_walk_rub.webp (3 satır x 4 sütun: yürüme 1-2, sürünme 1-2)
        tools/sheets/witch_pet.webp   (3 satır x 3 sütun: uzanma, başını okşama, sırtını okşama)
Satırlar: ay, orman, güneş.

Kullanım: python3 tools/make_pets.py <birefnet.onnx>
Çıktı: public/assets/profiles/<p>/{walk1,walk2,rub1,rub2,pet1,pet2,pet3}.webp ve src/render/catArt.ts
"""
import sys, json, numpy as np, cv2, onnxruntime as ort
from PIL import Image

ROWS = ['moon', 'forest', 'sun']
sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
iname = sess.get_inputs()[0].name
MEAN = np.array([0.485, 0.456, 0.406]); STD = np.array([0.229, 0.224, 0.225])

def seg(img):
    x = np.asarray(img.convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)
    pr = 1 / (1 + np.exp(-sess.run(None, {iname: x})[0][0, 0]))
    return np.asarray(Image.fromarray((pr * 255).astype(np.uint8)).resize(img.size, Image.LANCZOS)).astype(np.float32) / 255

def cells(name, nc):
    sh = Image.open(f'tools/sheets/{name}.webp').convert('RGB'); W, H = sh.size
    return {(r, c): sh.crop((round(c * W / nc), round(r * H / 3), round((c + 1) * W / nc), round((r + 1) * H / 3)))
            for r in range(3) for c in range(nc)}

def largest(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats((m > 0.5).astype(np.uint8))
    keep = lab == 1 + np.argmax(st[1:, 4])
    keep = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    return m * keep

# Sürünme karelerinde etek ve çizme de kediyle birlikte seçiliyor; kediyi GrabCut ile ayır.
# (kedi olmayan bölge, kesin kedi dikdörtgenleri, baş çemberi, sonradan silinecek bölge)
RUB_FIX = {
    ('forest', 2): dict(notcat=lambda X, Y: (X > 255) | ((Y < 60) & (X > 150)) | ((X > 175) & (Y > 230)),
                        cat=[(40, 110, 170, 200), (5, 25, 80, 150), (25, 195, 155, 292)], head=(212, 115, 14),
                        post=lambda X, Y: (X > 158) & (Y > 245)),
    ('moon', 2): dict(notcat=lambda X, Y: (X > 265) | ((Y < 90) & (X > 190)) | ((X > 180) & (Y > 240)),
                      cat=[(40, 130, 170, 220)], head=(218, 138, 14),
                      post=lambda X, Y: ((X > 222) & (Y > 182)) | ((X > 165) & (Y > 262))),
}
# Okşama karelerinde asanın ucu (kırpılmış karede, her kare için elle ölçüldü)
TIPS = {
    'moon': [[357, 30], [347, 28], [325, 30]],
    'forest': [[343, 35], [322, 75], [312, 45]],
    'sun': [[331, 32], [330, 35], [300, 35]],
}
# Kedinin çizmeyle iç içe geçtiği, temiz ayrılamayan kare
SKIP = {('moon', 3)}

def grabcut(img, a, c):
    H, W = a.shape; Y, X = np.mgrid[0:H, 0:W]
    m = np.where(a > 0.5, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    m[(a > 0.5) & c['notcat'](X, Y)] = cv2.GC_BGD
    for x0, y0, x1, y1 in c['cat']:
        sub = m[y0:y1, x0:x1]; sub[a[y0:y1, x0:x1] > 0.5] = cv2.GC_FGD
    hx, hy, hr = c['head']; m[(np.hypot(X - hx, Y - hy) < hr) & (a > 0.5)] = cv2.GC_FGD
    cv2.grabCut(cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    cat = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
    cat = cv2.morphologyEx(cat, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(cat)
    cat = (lab == 1 + np.argmax(st[1:, 4])).astype(np.float32)
    cat[c['post'](X, Y)] = 0
    return np.minimum(a, cv2.GaussianBlur(cat, (5, 5), 1.2))

def decontaminate(img, a):
    """Yarı saydam kenarlardaki bej arka plan rengini temizler."""
    rgb = np.asarray(img).astype(np.float32)
    bg = np.median(rgb[a < 0.05], axis=0)
    al = np.clip(a, 0.02, 1)[..., None]
    fg = np.clip((rgb - bg * (1 - al)) / al, 0, 255)
    fg = np.where(a[..., None] > 0.95, rgb, fg)
    a = np.where(a < 0.04, 0, a)
    return np.dstack([fg, a * 255]).astype(np.uint8)

def bbox(a, th=0.1):
    ys, xs = np.where(a > th)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]

def save(rgba, box, path):
    Image.fromarray(rgba).crop(box).save(path, 'WEBP', quality=90, method=6)

art = {}
cw = cells('cat_walk_rub', 4)
cp = cells('witch_pet', 3)
for r, p in enumerate(ROWS):
    out = f'public/assets/profiles/{p}'
    A = {}
    # Yürüme: iki kare aynı kutuyla kırpılır ki üst üste otursun
    walk = []
    for c in (0, 1):
        a = largest(seg(cw[r, c])); walk.append((decontaminate(cw[r, c], a), a))
    bx = [min(bbox(a)[0] for _, a in walk), min(bbox(a)[1] for _, a in walk),
          max(bbox(a)[2] for _, a in walk), max(bbox(a)[3] for _, a in walk)]
    for i, (rgba, _) in enumerate(walk): save(rgba, bx, f'{out}/walk{i + 1}.webp')
    A['walk'] = [bx[2] - bx[0], bx[3] - bx[1]]
    # Sürünme: her kare kendi kutusu; yüz sağa bakar
    rub = []
    for c in (2, 3):
        if (p, c) in SKIP: continue
        a = seg(cw[r, c])
        a = grabcut(cw[r, c], a, RUB_FIX[(p, c)]) if (p, c) in RUB_FIX else largest(a)
        b = bbox(a); save(decontaminate(cw[r, c], a), b, f'{out}/rub{len(rub) + 1}.webp')
        rub.append([b[2] - b[0], b[3] - b[1]])
    A['rub'] = rub
    # Okşama: üç kare ortak kutuyla; ilk karede kedi ayrı duran sağdaki parçadır
    pet = []
    for c in range(3):
        a = largest(seg(cp[r, c])) if c else seg(cp[r, c])
        pet.append((decontaminate(cp[r, c], a), a))
    bx = [min(bbox(a)[0] for _, a in pet), min(bbox(a)[1] for _, a in pet),
          max(bbox(a)[2] for _, a in pet), max(bbox(a)[3] for _, a in pet)]
    for i, (rgba, _) in enumerate(pet): save(rgba, bx, f'{out}/pet{i + 1}.webp')
    a0 = pet[0][1]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a0 > 0.5).astype(np.uint8))
    big = [i for i in range(1, n) if st[i, 4] > 2000]
    ci = max(big, key=lambda i: st[i, 0])          # en sağdaki büyük parça: kedi
    cx0, cy0, cww, chh = st[ci, :4]
    A['pet'] = dict(size=[bx[2] - bx[0], bx[3] - bx[1]],
                    cat=[int(cx0 - bx[0]), int(cy0 - bx[1]), int(cx0 + cww - bx[0]), int(cy0 + chh - bx[1])],
                    tips=TIPS[p])
    art[p] = A
    print(p, A)

with open('src/render/catArt.ts', 'w') as f:
    f.write('// tools/make_pets.py tarafından üretildi.\n\n')
    f.write('export interface PetArt {\n  /** Kare boyutu. */\n  size: [number, number];\n'
            '  /** İlk karede oturan kedinin kutusu [x0, y0, x1, y1]. */\n  cat: [number, number, number, number];\n'
            '  /** Her karede asanın ucu. */\n  tips: [number, number][];\n}\n\n')
    f.write('export interface CatArt {\n  /** Yürüme karelerinin boyutu (sağa bakar). */\n  walk: [number, number];\n'
            '  /** Sürünme kareleri (sağa bakar). */\n  rub: [number, number][];\n  pet: PetArt;\n}\n\n')
    f.write('export const CAT_ART: Record<string, CatArt> = ' + json.dumps(art, indent=2) + ';\n')
