"""Kedinin yürüme/sürünme karelerini ve cadının kediyi okşama karelerini oyun dosyalarına çevirir.

Kaynak (satırlar: ay, orman, güneş):
  tools/sheets/cats.webp            4 sütun: yürüme 1-2, sürünme 1-2 (yalnızca kedi, beyaz zemin)
  tools/sheets/pet_stage1..4.webp   3 sütun: uzanma, başını okşama, sırtını okşama (her aşama için)

Kullanım: python3 tools/make_pets.py <birefnet.onnx>
Çıktı: public/assets/profiles/<p>/{walk1,walk2,rub1,rub2}.webp, pet<aşama>_<kare>.webp
       ve src/render/catArt.ts
"""
import sys, json, numpy as np, cv2, onnxruntime as ort
from PIL import Image

ROWS = ['moon', 'forest', 'sun']
# Sayfanın dış kenarındaki süslü çerçeve kesilsin (yalnızca dış kenarlardan)
BORDER = {'cats': 0, 'pet_stage1': 0, 'pet_stage2': 12, 'pet_stage3': 12, 'pet_stage4': 16}
# İlk aşamada asa sağ elde ve yukarıda şapkayla karışıyor; uçlar elle ölçüldü
TIPS1 = {
    'moon': [[357, 30], [347, 28], [325, 30]],
    'forest': [[343, 35], [322, 75], [312, 45]],
    'sun': [[331, 32], [330, 35], [300, 35]],
}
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
    b = BORDER[name]
    out = {}
    for r in range(3):
        for c in range(nc):
            x0, y0 = round(c * W / nc), round(r * H / 3)
            x1, y1 = round((c + 1) * W / nc), round((r + 1) * H / 3)
            out[r, c] = sh.crop((x0 + (b if c == 0 else 0), y0 + (b if r == 0 else 0),
                                 x1 - (b if c == nc - 1 else 0), y1 - (b if r == 2 else 0)))
    return out


def components(a, min_frac):
    """Büyük parçaları bırakır (kırıntılar ve komşu karelerden taşan parçalar silinir)."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8))
    keep = np.zeros(a.shape, bool)
    big = [i for i in range(1, n) if st[i, 4] > a.size * min_frac]
    for i in big: keep |= lab == i
    keep = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    return a * keep, lab, st, big


def add_glow(img, a):
    """Parlayan asa başlarını (model onları zemin sanıyor) zeminden renk farkıyla geri ekler.

    Yalnızca figürün üst kısmında, asanın tutulduğu sol şeritte ve figüre bitişik olanlar alınır.
    """
    rgb = np.asarray(img).astype(np.float32)
    bg = np.median(rgb[a < 0.05], axis=0)
    d = np.linalg.norm(rgb - bg, axis=2)
    soft = np.clip((d - 28) / 40, 0, 1)
    x0, y0, x1, y1 = bbox(a)
    H, W = a.shape
    Y, X = np.mgrid[0:H, 0:W]
    region = (Y < y0 + (y1 - y0) * 0.45) & (X < x0 + (x1 - x0) * 0.32)
    cand = (soft > 0.5) & region
    both = ((a > 0.5) | cand).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(both)
    touch = np.unique(lab[a > 0.5])
    keep = np.isin(lab, touch[touch > 0]) & region
    keep = cv2.dilate(keep.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    return np.maximum(a, soft * keep)


def decontaminate(img, a):
    """Yarı saydam kenarlardaki zemin rengini temizler."""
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


def union(boxes):
    return [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]


def save(rgba, box, path):
    Image.fromarray(rgba).crop(box).save(path, 'WEBP', quality=90, method=6)


def staff_tip(a, x0, x1, left):
    """Asanın ucu: cadının asa tarafındaki şeritte en üstteki süsün ortası."""
    W = a.shape[1]
    w = x1 - x0
    band = (np.arange(W) < x0 + w * 0.3) if left else (np.arange(W) > x0 + w * 0.62)
    band &= np.arange(W) >= x0
    ys, xs = np.where((a > 0.5) & band[None, :])
    top = ys.min()
    sel = ys < top + 40
    return [int(np.mean(xs[sel])), int(top + 22)]


art = {}
cc = cells('cats', 4)
pet_cells = [cells(f'pet_stage{s + 1}', 3) for s in range(4)]
for r, p in enumerate(ROWS):
    out = f'public/assets/profiles/{p}'
    A = {}
    # Yürüme ve sürünme: kareler ortak kutuyla kırpılır ki üst üste otursun (yüz sağa bakar)
    for kind, cols in (('walk', (0, 1)), ('rub', (2, 3))):
        fr = []
        for c in cols:
            a, *_ = components(seg(cc[r, c]), 0.02)
            fr.append((decontaminate(cc[r, c], a), a))
        bx = union([bbox(a) for _, a in fr])
        for i, (rgba, _) in enumerate(fr): save(rgba, bx, f'{out}/{kind}{i + 1}.webp')
        A[kind] = [bx[2] - bx[0], bx[3] - bx[1]]
    # Okşama: her aşamanın üç karesi ortak kutuyla; ilk karede kedi ayrı duran sağdaki parçadır
    A['pet'] = []
    for s in range(4):
        fr = []
        for c in range(3):
            a, *_ = components(seg(pet_cells[s][r, c]), 0.015)
            if s: a = add_glow(pet_cells[s][r, c], a)
            fr.append((decontaminate(pet_cells[s][r, c], a), a))
        bx = union([bbox(f[1]) for f in fr])
        for i, f in enumerate(fr): save(f[0], bx, f'{out}/pet{s + 1}_{i + 1}.webp')
        a0 = fr[0][1]
        # Uzanan el kediye değiyorsa ince kol kopana dek maske aşındırılır
        m = (a0 > 0.5).astype(np.uint8)
        for e in range(12):
            n, lab, st, _ = cv2.connectedComponentsWithStats(m)
            big = [i for i in range(1, n) if st[i, 4] > m.size * 0.015]
            if len(big) >= 2: break
            m = cv2.erode(m, np.ones((5, 5), np.uint8))
        grow = 2 * e
        ci = max(big, key=lambda i: st[i, 0])
        wi = max((i for i in big if i != ci), key=lambda i: st[i, 4])
        cx0, cy0, cw, ch = st[ci, :4]
        cx0 -= grow; cy0 -= grow; cw += 2 * grow; ch += 2 * grow
        wx0, _, ww, _ = st[wi, :4]
        if e: print('  aşındırma', p, s + 1, e)
        # Sonraki aşamalarda asa sol elde: o şeritte en üstteki süs
        tips = TIPS1[p] if s == 0 else []
        for f in fr if s else []:
            tx, ty = staff_tip(f[1], wx0, wx0 + ww, left=True)
            tips.append([tx - bx[0], ty - bx[1]])
        A['pet'].append(dict(size=[bx[2] - bx[0], bx[3] - bx[1]],
                             cat=[int(cx0 - bx[0]), int(cy0 - bx[1]), int(cx0 + cw - bx[0]), int(cy0 + ch - bx[1])],
                             tips=tips))
    art[p] = A
    print(p, json.dumps(A))

with open('src/render/catArt.ts', 'w') as f:
    f.write('// tools/make_pets.py tarafından üretildi.\n\n')
    f.write('export interface PetArt {\n  /** Kare boyutu. */\n  size: [number, number];\n'
            '  /** İlk karede oturan kedinin kutusu [x0, y0, x1, y1]. */\n  cat: [number, number, number, number];\n'
            '  /** Her karede asanın ucu. */\n  tips: [number, number][];\n}\n\n')
    f.write('export interface CatArt {\n  /** Yürüme karelerinin boyutu (sağa bakar). */\n  walk: [number, number];\n'
            '  /** Sürünme karelerinin boyutu (sağa bakar). */\n  rub: [number, number];\n'
            '  /** Her aşama için okşama kareleri. */\n  pet: PetArt[];\n}\n\n')
    f.write('export const CAT_ART: Record<string, CatArt> = ' + json.dumps(art, indent=2) + ';\n')
