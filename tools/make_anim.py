"""Cadı ve kedi hareket karelerini oyun dosyalarına çevirir.

Kaynak, ortak tuvalde çizilmiş saydam PNG'lerden oluşan klasördür (cadi-kedi-hareketleri-v2):
  asama-<1..4>/<esmer|kizil|sarisin>/{asa,asasiz}/00-ayakta.png … 07-sirti-oksama.png   (1120x960;
      asa katmanı alta, asasız cadı ve kedi üste; eski tek katmanlı düzen de okunur)
  yuruyus/<kara|tekir|krem>/01..04.png, etege-surtunme/<…>/01..04.png        (896x800)
  hizalama.json (ayak ve kedi zemin hizası)

Kullanım: python3 tools/make_anim.py <kaynak klasör>
Çıktı: public/assets/anim/<profil>/s<aşama>_<kare>.webp, s<aşama>_stand.webp (kedisiz cadı),
       s<aşama>_cat.webp (oturan kedi), walk1..4.webp, rub1..4.webp; src/render/animArt.ts
"""
import sys, os, json, numpy as np, cv2
from PIL import Image

SRC = sys.argv[1]
WITCH = {'moon': 'esmer', 'forest': 'kizil', 'sun': 'sarisin'}
CAT = {'moon': 'kara', 'forest': 'tekir', 'sun': 'krem'}
FRAMES = ['00-ayakta', '01-hafif-egilme', '02-yari-comelme', '03-tam-comelme',
          '04-ele-yaklasma', '05-basa-temas', '06-enseye-gecis', '07-sirti-oksama']
DS = 0.66   # oyunda cadı ~0.65 ölçekle görünür; kaplamalar gereğinden büyük olmasın
CAT_DS = 0.4
H = json.load(open(f'{SRC}/hizalama.json'))['karakterler']


def load(path):
    return np.asarray(Image.open(path).convert('RGBA'))


def bbox(a, th=8):
    ys, xs = np.where(a > th)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def union(bs):
    return [min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)]


def save(rgba, box, path, ds):
    im = Image.fromarray(rgba).crop(box)
    im = im.resize((max(1, round(im.size[0] * ds)), max(1, round(im.size[1] * ds))), Image.LANCZOS)
    im.save(path, 'WEBP', quality=88, method=6)


def split_cat(rgba):
    """İlk karede cadı ile kedi ayrı durur: her saydam olmayan piksel en yakın büyük parçaya verilir."""
    a = rgba[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8))
    big = sorted(range(1, n), key=lambda i: -st[i, 4])[:2]
    witch, cat = big[0], big[1]
    dw = cv2.distanceTransform((lab != witch).astype(np.uint8), cv2.DIST_L2, 5)
    dc = cv2.distanceTransform((lab != cat).astype(np.uint8), cv2.DIST_L2, 5)
    is_cat = (dc < dw) & (a > 0)
    w = rgba.copy(); w[is_cat, 3] = 0
    c = rgba.copy(); c[~is_cat, 3] = 0
    return w, c


def load_frame(d, f):
    """Kare ve (varsa) yalnız asa katmanı; asa cadının arkasında kalır."""
    if os.path.isdir(f'{d}/asa'):
        staff, body = load(f'{d}/asa/{f}.png'), load(f'{d}/asasiz/{f}.png')
        comp = Image.alpha_composite(Image.fromarray(staff), Image.fromarray(body))
        return np.asarray(comp), staff, body
    a = load(f'{d}/{f}.png')
    return a, None, a


def staff_tip(rgba, wb):
    """Asanın başı: verilen kutunun en parlak, doygun bölgesinin ortası (kristal ya da küre)."""
    x0, y0, x1, y1 = wb
    sub = rgba[y0:y1, x0:x1].astype(np.float32)
    rgb, a = sub[..., :3], sub[..., 3]
    lum = rgb.max(axis=2)
    sat = lum - rgb.min(axis=2)
    score = (lum + 0.6 * sat) * (a > 200)
    th = np.percentile(score[a > 200], 99.6)
    ys, xs = np.where(score >= th)
    return [int(np.median(xs)) + x0, int(np.median(ys)) + y0]


def skirt_edge(w_rgba, side, ground):
    """Kedinin sürüneceği etek kenarı: ayak hizasına yakın satırlarda cadının kedi tarafındaki ucu."""
    a = w_rgba[ground - 90:ground - 20, :, 3] > 128
    xs = np.where(a.any(axis=0))[0]
    return int(xs.max() if side > 0 else xs.min())


art = {}
for p, wname in WITCH.items():
    out = f'public/assets/anim/{p}'
    os.makedirs(out, exist_ok=True)
    A = {'stages': []}
    for s in range(1, 5):
        L = [load_frame(f'{SRC}/asama-{s}/{wname}', f) for f in FRAMES]
        fr = [l[0] for l in L]
        U = union([bbox(f[..., 3]) for f in fr])
        U = [max(0, U[0] - 4), max(0, U[1] - 4), U[2] + 4, U[3] + 4]
        for k, f in enumerate(fr): save(f, U, f'{out}/s{s}_{k}.webp', DS)
        staff0, body0 = L[0][1], L[0][2]
        w, c = split_cat(body0)
        if staff0 is not None:  # kedi asasız katmandan ayrılır, asa cadıya eklenir
            w = np.asarray(Image.alpha_composite(Image.fromarray(staff0), Image.fromarray(w)))
        save(w, U, f'{out}/s{s}_stand.webp', DS)
        cb = bbox(c[..., 3])
        save(c, cb, f'{out}/s{s}_cat.webp', DS)
        wb = bbox(w[..., 3], 128)
        key = f'{wname}{s}'
        feet = H[key]['ayak_hizasi_y']
        side = 1 if (cb[0] + cb[2]) / 2 > (wb[0] + wb[2]) / 2 else -1
        edge = skirt_edge(w, side, feet)
        def tip(f, staff):
            if staff is not None:
                return staff_tip(staff, bbox(staff[..., 3], 128))
            b = union([wb, bbox(f[..., 3], 128)])
            return staff_tip(f, [b[0], b[1], b[2], b[1] + (b[3] - b[1]) // 2])
        tips = [tip(f, l[1]) for f, l in zip(fr, L)]
        S = lambda x, o: round((x - o) * DS)
        A['stages'].append(dict(
            size=[round((U[2] - U[0]) * DS), round((U[3] - U[1]) * DS)],
            feet=S(feet, U[1]),
            catGround=S(H[key]['kedi_zemin_y'], U[1]),
            witch=[S(wb[0], U[0]), S(wb[1], U[1]), S(wb[2], U[0]), S(wb[3], U[1])],
            cat=[S(cb[0], U[0]), S(cb[1], U[1]), S(cb[2], U[0]), S(cb[3], U[1])],
            catSide=side,
            skirt=S(edge, U[0]),
            tips=[[S(x, U[0]), S(y, U[1])] for x, y in tips],
        ))
    # Yürüme ve sürünme ortak tuvalde: ortak kutu, zemin çizgisi korunur (yüz sağa bakar)
    cname = CAT[p]
    walk = [load(f'{SRC}/yuruyus/{cname}/0{i}.png') for i in range(1, 5)]
    rub = [load(f'{SRC}/etege-surtunme/{cname}/0{i}.png') for i in range(1, 5)]
    U = union([bbox(f[..., 3]) for f in walk + rub])
    for i, f in enumerate(walk): save(f, U, f'{out}/walk{i + 1}.webp', CAT_DS)
    for i, f in enumerate(rub): save(f, U, f'{out}/rub{i + 1}.webp', CAT_DS)
    ground = max(bbox(f[..., 3], 128)[3] for f in walk)
    nose = max(bbox(f[..., 3], 128)[2] for f in rub[2:])
    A['cat'] = dict(size=[round((U[2] - U[0]) * CAT_DS), round((U[3] - U[1]) * CAT_DS)],
                    ground=round((ground - U[1]) * CAT_DS),
                    height=round((ground - min(bbox(f[..., 3], 128)[1] for f in walk)) * CAT_DS),
                    nose=round((nose - U[0]) * CAT_DS))
    art[p] = A
    print(p, json.dumps(A)[:300])

with open('src/render/animArt.ts', 'w') as f:
    f.write('// tools/make_anim.py tarafından üretildi. Koordinatlar küçültülmüş kare piksellerindedir.\n\n')
    f.write('''export interface StageArt {
  /** Ortak kare boyutu (bütün kareler aynı tuvalden kırpılır). */
  size: [number, number];
  /** Cadının ayak hizası ve kedinin oturduğu zemin (y). */
  feet: number;
  catGround: number;
  /** İlk karede cadının ve oturan kedinin kutusu [x0, y0, x1, y1]. */
  witch: [number, number, number, number];
  cat: [number, number, number, number];
  /** Kedi cadının hangi yanında (1 sağ, -1 sol). */
  catSide: 1 | -1;
  /** Kedinin sürüneceği etek kenarı (x). */
  skirt: number;
  /** Her karede asanın başı. */
  tips: [number, number][];
}

export interface CatAnim {
  /** Yürüme ve sürünme karelerinin ortak boyutu (yüz sağa bakar). */
  size: [number, number];
  /** Pençelerin bastığı çizgi, kedinin kuyruk dahil boyu ve sürünürken burnunun ucu. */
  ground: number;
  height: number;
  nose: number;
}

export interface AnimArt {
  stages: StageArt[];
  cat: CatAnim;
}

''')
    f.write('export const ANIM_ART: Record<string, AnimArt> = ' + json.dumps(art, indent=2) + ';\n')
