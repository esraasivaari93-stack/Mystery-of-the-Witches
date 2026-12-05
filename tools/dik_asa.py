"""Dik, tam boy asa: kaynak karelerdeki omuza yaslı kısa asanın yerine konur.

Asa her aşamanın kendi asa katmanından (ayakta bekleme 00) alınır, dikleştirilir ve gövdesi
uzatılır. Her karede asa, kavrama.json'daki el noktasından geçer:
  - Alt ucu hep yerdedir; asa ele doğru eğilir, el asa boyunca kayar.
    Çömelince asa ele doğru yatar, büyüde öne doğru uzanır.
Asa gövdenin önündedir; yalnızca elin üstündeki ten (yüz, boyun) ve yumruk asanın üstüne
çizilir. Böylece asa yüzü kapatmaz, hilal şapkanın önünde görünür ve elde tutuluyor görünür.
"""
import json
import numpy as np
import cv2
from PIL import Image

# Asanın alt ucu, bekleme halindeki elin bu kadar önüne ya da arkasına basar (kaynak pikseli);
# asa böylece hafif yatar. Yön, asanın yüzü kapatmayacağı taraf olarak seçilir.
LEAN = 70
# Asanın tepesi şapkanın ucundan bu kadar yukarıda (hilal şapkanın üstünde görünsün)
TOP_MARGIN = 120


def _vertical_staff(staff):
    """Asa katmanını, hilal yukarıda olacak biçimde dikleştirip kırpar."""
    ys, xs = np.where(staff[..., 3] > 128)
    pts = np.stack([xs, ys], 1).astype(np.float64)
    c = pts.mean(0)
    d = np.linalg.eigh(np.cov((pts - c).T))[1][:, 1]
    t = (pts - c) @ d
    perp = np.array([-d[1], d[0]])
    # Hilalin olduğu uç daha geniştir
    if np.ptp(pts[t < np.percentile(t, 10)] @ perp) > np.ptp(pts[t > np.percentile(t, 90)] @ perp):
        d = -d
    rot = np.degrees(np.arctan2(d[1], d[0])) + 90
    M = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), float(rot), 1.0)
    big = cv2.warpAffine(staff, M, (staff.shape[1], staff.shape[0]), flags=cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0))
    ys, xs = np.where(big[..., 3] > 20)
    return big[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def _lengthen(a, L):
    """Baş ve dip süslerini koruyup gövdeyi uzatır; asanın ekseninin x'ini de döner."""
    H, W = a.shape[:2]
    wid = (a[..., 3] > 128).sum(1)
    sw = np.median(wid[int(H * .4):int(H * .7)])
    hcut = next(y for y in range(int(H * .1), H) if wid[y] <= sw * 1.25 and (wid[y:y + 15] <= sw * 1.35).all()) + 10
    pcut = H - next(y for y in range(H - 1, 0, -1) if wid[y] <= sw * 1.25 and (wid[y - 15:y] <= sw * 1.35).all()) + 10
    mid = cv2.resize(a[hcut:H - pcut], (W, L - hcut - pcut), interpolation=cv2.INTER_CUBIC)
    out = np.concatenate([a[:hcut], mid, a[H - pcut:]], 0)
    xs = np.where(out[int(L * .5):int(L * .6), :, 3] > 128)[1]
    return out, float(np.median(xs))


def _fist(body, g, R=30):
    """Kavrama noktasının çevresindeki el (ten rengi) pikselleri: asanın üstüne çizilir."""
    h, w = body.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    d2 = (xx - g[0]) ** 2 + (yy - g[1]) ** 2
    rgb = body[..., :3].astype(np.float32)
    ref = np.median(rgb[(d2 < 36) & (body[..., 3] > 200)], 0)
    m = ((d2 < R * R) & (np.linalg.norm(rgb - ref, axis=2) < 60) & (body[..., 3] > 128)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        k = lab[int(g[1]), int(g[0])] or 1 + int(np.argmax(st[1:, 4]))
        m = (lab == k).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0)
    out = body.copy()
    out[..., 3] = (out[..., 3] * m).astype(np.uint8)
    return out


def _skin_above(body, g):
    """Elin üstündeki ten (yüz, boyun, omuz): asanın önünde kalır, asa yüzü kapatmaz."""
    rgb = body[..., :3].astype(np.float32)
    h, w = body.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    d2 = (xx - g[0]) ** 2 + (yy - g[1]) ** 2
    ref = np.median(rgb[(d2 < 36) & (body[..., 3] > 200)], 0)
    m = ((np.linalg.norm(rgb - ref, axis=2) < 55) & (body[..., 3] > 200) & (yy < g[1] - 25)).astype(np.uint8)
    # Kırışık, benekli tende boşluklar önce kapanır, sonra kırıntılar silinir
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) & (body[..., 3] > 128)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    keep = np.isin(lab, [i for i in range(1, n) if st[i, 4] >= 250])
    keep = cv2.morphologyEx(keep.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    a = cv2.GaussianBlur(keep.astype(np.float32), (3, 3), 0)
    out = body.copy()
    out[..., 3] = (out[..., 3] * a).astype(np.uint8)
    return out


class DikAsa:
    def __init__(self, base, staff0, body0, feet, face_side):
        """base: aşamanın kaynak klasörü (…/asama-N/esmer); face_side: cadının yüzü sağa (1) / sola (-1)."""
        self.grip = json.load(open(f'{base}/kavrama.json'))
        top = int(np.where(body0[..., 3] > 128)[0].min())
        # Tepe kaynak tuvalin içinde kalmalı (tuvalin üstü y=0)
        self.L = feet - max(top - TOP_MARGIN, 8)
        self.staff, self.ax = _lengthen(_vertical_staff(staff0), self.L)
        self.g0 = np.array(self.grip['ayakta-bekleme'][0], float)
        # Asa, bekleme karesinde yüzle (elin üstündeki tenle) daha az çakışan yöne yatırılır.
        skin = _skin_above(body0, self.g0)[..., 3] > 128
        best = None
        for side in (face_side, -face_side):
            self.B = np.array([self.g0[0] + side * LEAN, feet - 4.0])
            hit = int(((self._staff_at(self.g0, body0.shape)[..., 3] > 128) & skin).sum())
            if best is None or hit < best[0]:
                best = (hit, self.B)
        self.B = best[1]

    def _staff_at(self, gi, shape):
        """Alt ucu yerde (B), ele (gi) doğru eğilmiş asa katmanı."""
        u = (gi - self.B) / np.linalg.norm(gi - self.B)
        perp = np.array([-u[1], u[0]])
        Hs = self.staff.shape[0]
        M = cv2.getAffineTransform(np.float32([[self.ax, Hs], [self.ax + 1, Hs], [self.ax, Hs - 1]]),
                                   np.float32([self.B, self.B + perp, self.B + u]))
        return cv2.warpAffine(self.staff, M, (shape[1], shape[0]), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))

    def render(self, clip, i, body):
        """Döner: (yeni asa katmanı, asa + gövde birleşik kare)."""
        gi = np.array(self.grip[clip][i], float)
        # Alt uç hep yerde; asa ele doğru eğilir (büyüde öne, çömelince ele doğru yatar)
        staff = self._staff_at(gi, body.shape)
        im = Image.fromarray(body)
        for layer in (staff, _skin_above(body, gi), _fist(body, gi)):
            im.alpha_composite(Image.fromarray(layer))
        return staff, np.asarray(im)
