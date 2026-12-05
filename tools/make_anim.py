"""Cadı ve kedi hareket kliplerini (12 fps) oyun dosyalarına çevirir.

Kaynak klasör (cadi-kedi-12fps):
  cadilar/asama-<1..4>/<esmer|kizil|sarisin>/<klip>/{asa,asasiz}/00.png …   (1120x960)
      klipler: ayakta-bekleme, inis, uzanma, oksama, buyu
      asa katmanı alta, asasız (cadı ve kedi) üste
  kediler/<kara|tekir|krem>/<klip>/00.png …                                  (896x800)
      klipler: oturarak-bekleme, oturustan-kalkis, yuruyus, yon-degistirme, etege-surtunme
  oynatim.json (ayak hizaları)

Cadı karelerinde oturan kedi de çizilidir. Ayakta bekleme ve büyü karelerinden kedi
çıkarılır (o sırada kedi ayrı bir figür olarak oynar); iniş, uzanma ve okşamada kalır.
Aynı kareler tek dosyaya iner.

Kullanım: python3 tools/make_anim.py <kaynak klasör> [24 fps runway-cikti klasörü]
Çıktı: public/assets/anim/<profil>/s<aşama>_<k>.webp, c_<k>.webp (kare sayfaları); src/render/animArt.ts
"""
import sys, os, json, glob, hashlib, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dik_asa import DikAsa
from PIL import Image

SRC = sys.argv[1]
# İsteğe bağlı: 24 fps video kareleri (runway-cikti). Bir aşamanın klasörü varsa o aşamanın
# bekleme, iniş, uzanma ve okşama klipleri buradan alınır; büyü 12 fps kalır.
HD = sys.argv[2] if len(sys.argv) > 2 else None
WITCH = {'moon': 'esmer', 'moon-dik': 'esmer', 'forest': 'kizil', 'sun': 'sarisin'}
CAT = {'moon': 'kara', 'moon-dik': 'kara', 'forest': 'tekir', 'sun': 'krem'}
# Dik, tam boy asalı deneme sürümü (tools/dik_asa.py); 24 fps videoları kullanmaz (videolarda eski asa var)
DIK = {'moon-dik'}
W_CLIPS = ['ayakta-bekleme', 'inis', 'uzanma', 'oksama', 'buyu']
W_KEY = {'ayakta-bekleme': 'idle', 'inis': 'crouch', 'uzanma': 'reach', 'oksama': 'pet', 'buyu': 'cast'}
NO_CAT = {'ayakta-bekleme', 'buyu'}
C_CLIPS = ['oturarak-bekleme', 'oturustan-kalkis', 'yuruyus', 'yon-degistirme', 'etege-surtunme']
C_KEY = {'oturarak-bekleme': 'sit', 'oturustan-kalkis': 'rise', 'yuruyus': 'walk', 'yon-degistirme': 'turn',
         'etege-surtunme': 'rub'}
DS = 0.66      # cadı karelerinin küçültmesi (oyunda ~1:1 görünür)
CAT_DS = 0.36  # kedi kareleri (oyunda kedi ~0.3 ölçekle görünür)
PLAY = json.load(open(f'{SRC}/oynatim.json'))
# Yeniden çizilecek bozuk kareler buraya yazılır: oynatma sırasından çıkarılır,
# ör. {('sarisin', 3, 'inis'): [1, 5]}
SKIP = {}
H = PLAY['kaynak_hizalari']


def load(path):
    return np.asarray(Image.open(path).convert('RGBA'))


def bbox(a, th=8):
    ys, xs = np.where(a > th)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def union(bs):
    return [min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)]


def frames(d):
    return sorted(glob.glob(f'{d}/[0-9][0-9].png'))


SHEET_MAX = 4096  # mobil GPU'ların çoğunun desteklediği en büyük doku kenarı
SP = 2           # kareler arasında saydam boşluk (süzgeç komşu kareye taşmasın)


def pack(frs, box, ds, prefix):
    """Kareleri kırpıp küçültür, en çok 4096×4096 ızgara sayfalarına dizer: <prefix>_<k>.webp.
    Kare n, sayfa n // per içinde n % per sırasındadır (soldan sağa, yukarıdan aşağı)."""
    w = max(1, round((box[2] - box[0]) * ds))
    h = max(1, round((box[3] - box[1]) * ds))
    cols = (SHEET_MAX + SP) // (w + SP)
    per = cols * ((SHEET_MAX + SP) // (h + SP))
    n = (len(frs) + per - 1) // per
    for k in range(n):
        part = frs[k * per:(k + 1) * per]
        rows = (len(part) + cols - 1) // cols
        sw = min(len(part), cols) * (w + SP) - SP
        sheet = Image.new('RGBA', (sw, rows * (h + SP) - SP), (0, 0, 0, 0))
        for i, fr in enumerate(part):
            im = Image.fromarray(fr).crop(box).resize((w, h), Image.LANCZOS)
            sheet.paste(im, ((i % cols) * (w + SP), (i // cols) * (h + SP)))
        sheet.save(f'{prefix}_{k}.webp', 'WEBP', quality=86, method=4)
    return dict(w=w, h=h, sp=SP, per=per, n=n)


def clean(rgba, min_area=60):
    """Gövdeden kopuk küçük kırıntıları siler."""
    a = rgba[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8))
    small = [i for i in range(1, n) if st[i, 4] < min_area]
    if not small:
        return rgba
    out = rgba.copy()
    out[np.isin(lab, small), 3] = 0
    return out


def staff_tip(staff):
    """Asanın başı: asa katmanının en parlak, doygun bölgesinin ortası (kristal ya da küre)."""
    x0, y0, x1, y1 = bbox(staff[..., 3], 128)
    sub = staff[y0:y1, x0:x1].astype(np.float32)
    rgb, a = sub[..., :3], sub[..., 3]
    lum = rgb.max(axis=2)
    score = (lum + 0.6 * (lum - rgb.min(axis=2))) * (a > 200)
    th = np.percentile(score[a > 200], 99.6)
    ys, xs = np.where(score >= th)
    return [int(np.median(xs)) + x0, int(np.median(ys)) + y0]


def find_cat(body, sit):
    """Cadı karesine çizili oturan kediyi, kedi klasöründeki oturan kediyle eşleyerek bulur.
    Döner: (kedi maskesi, ölçek, ayna, kedi tuvalinin (0,0) noktasının cadı tuvalindeki yeri)."""
    A = (body[..., 3] > 128).astype(np.float32)
    kb = bbox(sit[..., 3], 128)
    K = (sit[kb[1]:kb[3], kb[0]:kb[2], 3] > 128).astype(np.uint8)
    y_from = 420
    I = A[y_from:]
    best = None
    for mirror in (False, True):
        Km = K[:, ::-1] if mirror else K
        for f in np.arange(0.36, 0.56, 0.004):
            T = cv2.resize(Km, (round(Km.shape[1] * f), round(Km.shape[0] * f)), interpolation=cv2.INTER_AREA).astype(np.float32)
            if T.shape[0] >= I.shape[0]:
                continue
            r = cv2.matchTemplate(I, T, cv2.TM_SQDIFF)
            v, _, loc, _ = cv2.minMaxLoc(r)
            v /= T.sum()
            if best is None or v < best[0]:
                best = (v, mirror, f, loc[0], loc[1] + y_from, T)
    v, mirror, f, x, y, T = best
    tm = np.zeros(A.shape, bool)
    tm[y:y + T.shape[0], x:x + T.shape[1]] = T > 0.5
    # Kedi sınırı renge göre bulunur (GrabCut): şablonun içi kesin kedi, çevresindeki şerit
    # olası kedi/olası cadı, saydam yerler kesin arka plan. Kediye değen etek böylece cadıda kalır.
    alpha = body[..., 3] > 0
    din = cv2.distanceTransform(tm.astype(np.uint8), cv2.DIST_L2, 5)
    dout = cv2.distanceTransform((~tm).astype(np.uint8), cv2.DIST_L2, 5)
    gc = np.full(A.shape, cv2.GC_BGD, np.uint8)
    gc[alpha] = cv2.GC_PR_BGD
    gc[alpha & tm] = cv2.GC_PR_FGD
    gc[alpha & (din > 7)] = cv2.GC_FGD
    gc[alpha & (dout > 16)] = cv2.GC_BGD
    ys, xs = np.where(dout <= 40)
    x0g, y0g, x1g, y1g = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    sub = gc[y0g:y1g, x0g:x1g].copy()
    rgb = np.ascontiguousarray(body[y0g:y1g, x0g:x1g, 2::-1])
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(rgb, sub, None, bg, fg, 6, cv2.GC_INIT_WITH_MASK)
    mask = np.zeros(A.shape, bool)
    mask[y0g:y1g, x0g:x1g] = (sub == cv2.GC_FGD) | (sub == cv2.GC_PR_FGD)
    mask &= alpha
    # En büyük parça kedidir; ince kenar saçakları için 1 piksel genişlet
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    if n > 1:
        mask = lab == (1 + int(np.argmax(st[1:, 4])))
    mask = cv2.dilate(mask.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & alpha
    # Kedi bölgesinde kopuk kalan küçük parçalar da kediye aittir
    rest = body[..., 3] > 0
    rest &= ~mask
    n, lab, st, _ = cv2.connectedComponentsWithStats(rest.astype(np.uint8))
    cx0, cy0, cx1, cy1 = x - 12, y - 12, x + T.shape[1] + 12, y + T.shape[0] + 12
    for i in range(1, n):
        bx, by, bw, bh, area = st[i]
        if area < 2500 and bx >= cx0 and by >= cy0 and bx + bw <= cx1 and by + bh <= cy1:
            mask |= lab == i
    # Kedi tuvalinin (0,0) noktası: şablon kutusunun köşesinden geri hesap
    kw = sit.shape[1]
    ox = x + (kb[2] * f if mirror else -kb[0] * f)
    oy = y - kb[1] * f
    return mask, float(f), mirror, [float(ox), float(oy)], float(v)


def H_grip(base):
    return json.load(open(f'{base}/kavrama.json'))['ayakta-bekleme'][0]


def skirt_edge(body, side, ground):
    """Kedinin sürtüneceği etek kenarı: ayak hizasına yakın satırlarda cadının kedi tarafındaki ucu."""
    a = body[ground - 90:ground - 20, :, 3] > 128
    xs = np.where(a.any(axis=0))[0]
    return int(xs.max() if side > 0 else xs.min())


art = {}
for p, wname in WITCH.items():
    out = f'public/assets/anim/{p}'
    os.makedirs(out, exist_ok=True)
    for f in glob.glob(f'{out}/*.webp'):
        os.remove(f)
    cname = CAT[p]

    # ---------------------------------------------------------------- kedi
    cdir = f'{SRC}/kediler/{cname}'
    cfr = {k: [load(f) for f in frames(f'{cdir}/{k}')] for k in C_CLIPS}
    sit = cfr['oturarak-bekleme'][0]
    uniq, ids, clips = [], {}, {}
    for k in C_CLIPS:
        clips[C_KEY[k]] = []
        for fr in cfr[k]:
            h = hashlib.sha1(fr.tobytes()).hexdigest()
            if h not in ids:
                ids[h] = len(uniq)
                uniq.append(fr)
            clips[C_KEY[k]].append(ids[h])
    U = union([bbox(f[..., 3]) for f in uniq])
    U = [max(0, U[0] - 4), max(0, U[1] - 4), U[2] + 4, U[3] + 4]
    csheet = pack(uniq, U, CAT_DS, f'{out}/c')
    sb = bbox(sit[..., 3], 128)
    walk_b = [bbox(f[..., 3], 128) for f in cfr['yuruyus']]
    rub_b = [bbox(f[..., 3], 128) for f in cfr['etege-surtunme']]
    A = {'cat': dict(crop=U, ds=CAT_DS, count=len(uniq), sheet=csheet, clips=clips,
                     ground=sb[3], sitBox=sb,
                     bodyW=int(np.median([b[2] - b[0] for b in walk_b])),
                     nose=max(b[2] for b in rub_b))}

    # ---------------------------------------------------------------- cadı
    A['stages'] = []
    for s in range(1, 5):
        base = f'{SRC}/cadilar/asama-{s}/{wname}'
        raw = {}
        for k in W_CLIPS:
            raw[k] = []
            for f in frames(f'{base}/{k}/asasiz'):
                staff = load(f.replace('/asasiz/', '/asa/'))
                body = load(f)
                raw[k].append((staff, body, False))
        body0 = raw['ayakta-bekleme'][0][1]
        cmask, cf, cmir, corg, score = find_cat(body0, sit)
        print(f'{wname}{s} kedi: ölçek {cf:.3f} ayna {cmir} hata {score:.3f} piksel {int(cmask.sum())}')
        feet = H[f'{wname}{s}']['ayak_hizasi_y']

        fps = {}
        hd = f'{HD}/{wname}-asama-{s}' if HD and p not in DIK else None
        dik = None
        if p in DIK:
            face = 1 if np.where(cmask)[1].mean() > H_grip(base)[0] else -1
            dik = DikAsa(base, raw['ayakta-bekleme'][0][0], body0, feet, face)
        if hd and os.path.isdir(hd):
            # Hangi klipler geldiyse onlar 24 fps olur; gelmeyenler 12 fps kalır.
            new = {}
            if os.path.isdir(f'{hd}/ayakta-bekleme-24'):
                new['ayakta-bekleme'] = [load(f) for f in frames(f'{hd}/ayakta-bekleme-24')]
            if os.path.isdir(f'{hd}/inis-24'):
                meta = json.load(open(f'{HD}/oynatim-24.json'))['setler'][f'{wname}-asama-{s}']
                cut = meta['inis-24']['uzanma_baslangic_indeksi']
                inis = [load(f) for f in frames(f'{hd}/inis-24')]
                new['inis'], new['uzanma'] = inis[:cut + 1], inis[cut:]
            if os.path.isdir(f'{hd}/oksama-24'):
                new['oksama'] = [load(f) for f in frames(f'{hd}/oksama-24')]
            for k, fr in new.items():
                # Video kareleri tek katman; asanın ucu zamanca en yakın 12 fps karenin asa katmanından
                m, n = len(raw[k]) - 1, len(fr) - 1
                raw[k] = [(raw[k][round(i * m / n)][0], b, True) for i, b in enumerate(fr)]
                fps[W_KEY[k]] = 24
            print(f'{wname}{s}: 24 fps klipler', {k: len(v) for k, v in new.items()})

        uniq, ids, clips, tips = [], {}, {}, []
        for k in W_CLIPS:
            clips[W_KEY[k]] = []
            for j, (staff, body, single) in enumerate(raw[k]):
                if j in SKIP.get((wname, s, k), []):
                    continue
                if k in NO_CAT:
                    body = body.copy()
                    body[cmask, 3] = 0
                if dik:
                    staff, body = dik.render(k, j, body)
                    single = True
                comp = body if single else np.asarray(Image.alpha_composite(Image.fromarray(staff), Image.fromarray(body)))
                comp = clean(comp)
                h = hashlib.sha1(comp.tobytes()).hexdigest()
                if h not in ids:
                    ids[h] = len(uniq)
                    uniq.append(comp)
                    tips.append(staff_tip(staff))
                clips[W_KEY[k]].append(ids[h])
        U = union([bbox(f[..., 3]) for f in uniq])
        U = [max(0, U[0] - 4), max(0, U[1] - 4), U[2] + 4, U[3] + 4]
        sheet = pack(uniq, U, DS, f'{out}/s{s}')

        solo = body0.copy()
        solo[cmask, 3] = 0
        wb = bbox(solo[..., 3], 128)
        cb = bbox(cmask.astype(np.uint8) * 255, 128)
        side = 1 if (cb[0] + cb[2]) / 2 > (wb[0] + wb[2]) / 2 else -1
        A['stages'].append(dict(
            canvas=[1120, 960], crop=U, ds=DS, count=len(uniq), sheet=sheet,
            feet=feet, catGround=H[f'{wname}{s}']['kedi_zemin_y'],
            witch=wb, cat=cb, catSide=side, skirt=skirt_edge(solo, side, feet),
            catScale=round(cf, 4), catMirror=cmir, catOrigin=[round(corg[0], 1), round(corg[1], 1)],
            clips=clips, tips=tips, fps=fps,
        ))
    art[p] = A
    print(p, 'kedi kare', A['cat']['count'], 'cadı kare', [st['count'] for st in A['stages']])

with open('src/render/animArt.ts', 'w') as f:
    f.write('// tools/make_anim.py tarafından üretildi. Koordinatlar kaynak tuval piksellerindedir.\n\n')
    f.write('''/** Cadı klipleri: ayakta bekleme, iniş, uzanma, okşama, büyü. */
export type WitchClip = 'idle' | 'crouch' | 'reach' | 'pet' | 'cast';
/** Kedi klipleri: oturarak bekleme, oturuştan kalkış, yürüyüş, yön değiştirme, eteğe sürtünme. */
export type CatClip = 'sit' | 'rise' | 'walk' | 'turn' | 'rub';

/** Karelerin dizildiği ızgara sayfaları: kare boyu, boşluk, sayfa başına kare, sayfa sayısı. */
export interface Sheet {
  w: number;
  h: number;
  sp: number;
  per: number;
  n: number;
}

export interface StageArt {
  /** Kaynak tuval ve dokuların kırpıldığı kutu [x0, y0, x1, y1]; doku pikseli = (kaynak - kutu) * ds. */
  canvas: [number, number];
  crop: [number, number, number, number];
  ds: number;
  /** Benzersiz kare sayısı ve dizildikleri sayfalar (s<aşama>_<k>.webp). */
  count: number;
  sheet: Sheet;
  /** Cadının ayak hizası ve kedinin oturduğu zemin (y). */
  feet: number;
  catGround: number;
  /** Kedisiz cadının ve oturan kedinin kutusu. */
  witch: [number, number, number, number];
  cat: [number, number, number, number];
  /** Kedi cadının hangi yanında (1 sağ, -1 sol). */
  catSide: 1 | -1;
  /** Kedinin sürtüneceği etek kenarı (x). */
  skirt: number;
  /** Kedi kareleri bu aşamada şu ölçek, ayna ve kayma ile oturan kediyle örtüşür. */
  catScale: number;
  catMirror: boolean;
  catOrigin: [number, number];
  /** Her klibin kare sırası (benzersiz kare numaraları). */
  clips: Record<WitchClip, number[]>;
  /** Her benzersiz karede asanın başı. */
  tips: [number, number][];
  /** Varsayılandan farklı oynatma hızı olan klipler (24 fps video kareleri). */
  fps: Partial<Record<WitchClip, number>>;
}

export interface CatArt {
  crop: [number, number, number, number];
  ds: number;
  count: number;
  /** Kare sayfaları (c_<k>.webp). */
  sheet: Sheet;
  clips: Record<CatClip, number[]>;
  /** Pençelerin bastığı çizgi ve oturan kedinin kutusu (kaynak pikseli). */
  ground: number;
  sitBox: [number, number, number, number];
  /** Yürürken gövde boyu ve sürtünürken burnun ucu (yüz sağa bakar). */
  bodyW: number;
  nose: number;
}

export interface AnimArt {
  stages: StageArt[];
  cat: CatArt;
}

''')
    f.write('export const ANIM_ART: Record<string, AnimArt> = ' + json.dumps(art) + ';\n')
