import Phaser from 'phaser';
import { Gem } from '../core/types';
import { GEM_INFO, gemTextureKey } from './gemInfo';

/**
 * Geçici (placeholder) görseller. Gerçek görseller `public/assets/manifest.json`
 * ile yüklenirse aynı anahtardaki doku zaten vardır ve burada üretilmez.
 */

export const GEM_TEX = 128;
type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** Basit tekrarlanabilir gürültü (doku ayrıntıları için). */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const f = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${f(r1, r2)},${f(g1, g2)},${f(b1, b2)})`;
}

function pathPoly(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Çokgen taşı ışık yönüne göre yüzeylere (facet) bölerek boyar. */
function facetedGem(ctx: Ctx, gem: Gem, unit: Pt[], tableScale: number) {
  const info = GEM_INFO[gem];
  const S = GEM_TEX;
  const R = S * 0.46;
  const cx = S / 2;
  const cy = S / 2;
  const pts: Pt[] = unit.map(([x, y]) => [cx + x * R, cy + y * R]);
  const table: Pt[] = unit.map(([x, y]) => [cx + x * R * tableScale - R * 0.04, cy + y * R * tableScale - R * 0.05]);
  const light: Pt = [-0.6, -0.8];

  // Gölge
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = S * 0.06;
  ctx.shadowOffsetY = S * 0.03;
  pathPoly(ctx, pts);
  ctx.fillStyle = info.dark;
  ctx.fill();
  ctx.restore();

  // Dış yüzeyler (kenar ile tabla arası)
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const [x1, y1] = unit[i];
    const [x2, y2] = unit[j];
    let nx = (y2 - y1) * 1;
    let ny = -(x2 - x1);
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    // Normal dışa baksın
    if (nx * (x1 + x2) + ny * (y1 + y2) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const d = nx * light[0] + ny * light[1];
    const t = Math.max(0, Math.min(1, 0.45 + d * 0.5));
    ctx.fillStyle = t > 0.5 ? mix(info.base, info.light, (t - 0.5) * 1.6) : mix(info.dark, info.base, t * 2);
    pathPoly(ctx, [pts[i], pts[j], table[j], table[i]]);
    ctx.fill();
  }

  // Tabla (üst yüz): içten dışa ışık
  const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, mix(info.base, info.light, 0.55));
  g.addColorStop(0.55, info.base);
  g.addColorStop(1, mix(info.dark, info.base, 0.5));
  pathPoly(ctx, table);
  ctx.fillStyle = g;
  ctx.fill();

  // Tabla içinde kırılan ışık: merkezden köşelere ince yıldız yüzeyler
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < table.length; i += 2) {
    const j = (i + 1) % table.length;
    pathPoly(ctx, [[cx, cy], table[i], table[j]]);
    ctx.fillStyle = info.light;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Kenar çizgileri
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < pts.length; i++) {
    ctx.beginPath();
    ctx.moveTo(...pts[i]);
    ctx.lineTo(...table[i]);
    ctx.stroke();
  }
  pathPoly(ctx, pts);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  specular(ctx, cx - R * 0.32, cy - R * 0.4, R * 0.28);
}

/** Yumuşak beyaz parlama lekesi. */
function specular(ctx: Ctx, x: number, y: number, r: number, alpha = 0.85) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.35})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.7, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function roundGem(ctx: Ctx, gem: Gem, shape: Pt[] | null, extra: (ctx: Ctx, cx: number, cy: number, R: number) => void) {
  const info = GEM_INFO[gem];
  const S = GEM_TEX;
  const R = S * 0.43;
  const cx = S / 2;
  const cy = S / 2;
  const path = () => {
    if (shape) {
      // Yumuşak kenarlı serbest biçim
      const pts = shape.map(([x, y]) => [cx + x * R, cy + y * R] as Pt);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const n = pts[(i + 1) % pts.length];
        const mx = (p[0] + n[0]) / 2;
        const my = (p[1] + n[1]) / 2;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(p[0], p[1], mx, my);
      }
      const p0 = pts[0];
      const n0 = pts[1];
      ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + n0[0]) / 2, (p0[1] + n0[1]) / 2);
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R, R * 0.96, 0, 0, Math.PI * 2);
    }
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = S * 0.06;
  ctx.shadowOffsetY = S * 0.03;
  path();
  ctx.fillStyle = info.dark;
  ctx.fill();
  ctx.restore();

  ctx.save();
  path();
  ctx.clip();
  const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R * 1.1);
  g.addColorStop(0, info.light);
  g.addColorStop(0.45, info.base);
  g.addColorStop(1, info.dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  extra(ctx, cx, cy, R);
  // Alt kenardan geri yansıyan ışık
  const rim = ctx.createRadialGradient(cx + R * 0.3, cy + R * 0.6, 0, cx + R * 0.3, cy + R * 0.6, R * 0.6);
  rim.addColorStop(0, 'rgba(255,255,255,0.22)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();

  path();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  specular(ctx, cx - R * 0.35, cy - R * 0.42, R * 0.32, 0.9);
}

function teardrop(n: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push([0.95 * Math.sin(t) * Math.sin(t / 2), -Math.cos(t) * 0.98 + 0.02]);
  }
  return pts;
}

export function generateGemTextures(scene: Phaser.Scene) {
  const make = (gem: Gem, draw: (ctx: Ctx) => void) =>
    canvasTexture(scene, gemTextureKey(gem), GEM_TEX, GEM_TEX, draw);

  // Ametist: uzun altıgen kristal
  make(Gem.Amethyst, (ctx) =>
    facetedGem(ctx, Gem.Amethyst, [[0, -1], [0.62, -0.5], [0.62, 0.5], [0, 1], [-0.62, 0.5], [-0.62, -0.5]], 0.5),
  );
  // Lal: damla
  make(Gem.Ruby, (ctx) => facetedGem(ctx, Gem.Ruby, teardrop(14), 0.5));
  // Zümrüt: basamak kesim dikdörtgen
  make(Gem.Emerald, (ctx) => {
    const unit: Pt[] = [[-0.55, -0.95], [0.55, -0.95], [0.82, -0.68], [0.82, 0.68], [0.55, 0.95], [-0.55, 0.95], [-0.82, 0.68], [-0.82, -0.68]];
    facetedGem(ctx, Gem.Emerald, unit, 0.62);
    // Basamak çizgileri ve doğal iç kusurlar ("bahçe")
    const S = GEM_TEX;
    const R = S * 0.46;
    ctx.strokeStyle = 'rgba(200,255,225,0.25)';
    for (const k of [0.8, 0.42]) {
      pathPoly(ctx, unit.map(([x, y]) => [S / 2 + x * R * k, S / 2 + y * R * k] as Pt));
      ctx.stroke();
    }
    const rnd = seeded(7);
    ctx.fillStyle = 'rgba(10,60,35,0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(S / 2 + (rnd() - 0.5) * R, S / 2 + (rnd() - 0.5) * R * 1.3, 2 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // Ay Taşı: kabaşon, mavi yanardönerlik
  make(Gem.Moonstone, (ctx) =>
    roundGem(ctx, Gem.Moonstone, null, (c, cx, cy, R) => {
      const sheen = c.createRadialGradient(cx + R * 0.15, cy - R * 0.1, 0, cx + R * 0.15, cy - R * 0.1, R * 0.75);
      sheen.addColorStop(0, 'rgba(140,185,255,0.75)');
      sheen.addColorStop(0.6, 'rgba(120,160,255,0.25)');
      sheen.addColorStop(1, 'rgba(120,160,255,0)');
      c.fillStyle = sheen;
      c.fillRect(0, 0, GEM_TEX, GEM_TEX);
    }),
  );
  // Kehribar: düzensiz, içinde böcek ve kabarcıklar
  make(Gem.Amber, (ctx) =>
    roundGem(
      ctx,
      Gem.Amber,
      [[-0.2, -0.95], [0.55, -0.8], [0.95, -0.15], [0.8, 0.6], [0.2, 0.95], [-0.55, 0.85], [-0.95, 0.2], [-0.8, -0.55]],
      (c, cx, cy, R) => {
        c.save();
        c.translate(cx + R * 0.12, cy + R * 0.15);
        c.rotate(0.5);
        c.fillStyle = 'rgba(40,15,0,0.55)';
        c.strokeStyle = 'rgba(40,15,0,0.45)';
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(0, 0, R * 0.16, R * 0.08, 0, 0, Math.PI * 2);
        c.fill();
        for (const s of [-1, 1])
          for (let k = -1; k <= 1; k++) {
            c.beginPath();
            c.moveTo(k * R * 0.07, 0);
            c.lineTo(k * R * 0.12, s * R * 0.16);
            c.stroke();
          }
        c.restore();
        const rnd = seeded(3);
        for (let i = 0; i < 5; i++) {
          c.beginPath();
          c.arc(cx + (rnd() - 0.5) * R * 1.2, cy + (rnd() - 0.5) * R * 1.2, 1 + rnd() * 2.5, 0, Math.PI * 2);
          c.strokeStyle = 'rgba(255,240,200,0.5)';
          c.stroke();
        }
      },
    ),
  );
  // Obsidyen: keskin, cam parlaklığında parça
  make(Gem.Obsidian, (ctx) =>
    facetedGem(ctx, Gem.Obsidian, [[-0.15, -1], [0.62, -0.62], [0.9, 0.15], [0.35, 0.95], [-0.5, 0.82], [-0.88, 0.05], [-0.62, -0.62]], 0.4),
  );
  // Cadı Gözü: opal küre içinde göz
  make(Gem.WitchEye, (ctx) =>
    roundGem(ctx, Gem.WitchEye, null, (c, cx, cy, R) => {
      // Opal renk oyunları
      const cols = ['rgba(255,120,200,0.35)', 'rgba(120,255,200,0.35)', 'rgba(120,170,255,0.35)', 'rgba(255,220,120,0.35)'];
      const rnd = seeded(11);
      for (let i = 0; i < 12; i++) {
        const x = cx + (rnd() - 0.5) * R * 1.6;
        const y = cy + (rnd() - 0.5) * R * 1.6;
        const g = c.createRadialGradient(x, y, 0, x, y, R * 0.35);
        g.addColorStop(0, cols[i % cols.length]);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, GEM_TEX, GEM_TEX);
      }
      // İris
      const iris = c.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 0.45);
      iris.addColorStop(0, '#f4d35e');
      iris.addColorStop(0.5, '#3c8d4f');
      iris.addColorStop(1, '#0e2a1a');
      c.fillStyle = iris;
      c.beginPath();
      c.arc(cx, cy, R * 0.45, 0, Math.PI * 2);
      c.fill();
      // Dikey göz bebeği
      c.fillStyle = '#050505';
      c.beginPath();
      c.ellipse(cx, cy, R * 0.08, R * 0.34, 0, 0, Math.PI * 2);
      c.fill();
    }),
  );
}

export function generateFxTextures(scene: Phaser.Scene) {
  // Kırık parça (beyaz, renk tint ile verilir)
  canvasTexture(scene, 'fx_shard', 16, 16, (ctx) => {
    pathPoly(ctx, [[2, 3], [14, 1], [9, 15]]);
    const g = ctx.createLinearGradient(0, 0, 16, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#9a9a9a');
    ctx.fillStyle = g;
    ctx.fill();
  });
  // Toz / ışık noktası
  canvasTexture(scene, 'fx_dust', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  // Yumuşak ışık halesi (mumlar)
  canvasTexture(scene, 'fx_glow', 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,200,120,0.9)');
    g.addColorStop(0.3, 'rgba(255,150,60,0.35)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  // Taş üzerinde yıldız parıltısı
  canvasTexture(scene, 'fx_glint', 64, 64, (ctx) => {
    ctx.translate(32, 32);
    for (const [w, h] of [[30, 2.2], [2.2, 30], [12, 1.2], [1.2, 12]]) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h));
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.save();
      if (w === 12 || h === 12) ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

/** Mum ışığında ahşap duvar arka planı. */
export function generateBackground(scene: Phaser.Scene, key: string, w: number, h: number) {
  canvasTexture(scene, key, w, h, (ctx) => {
    const rnd = seeded(42);
    ctx.fillStyle = '#1a110b';
    ctx.fillRect(0, 0, w, h);
    // Dikey ahşap tahtalar
    const plank = 92;
    for (let x = 0; x < w; x += plank) {
      const tone = 22 + rnd() * 14;
      ctx.fillStyle = `rgb(${tone + 14},${tone + 4},${tone - 6})`;
      ctx.fillRect(x, 0, plank - 3, h);
      // Damar çizgileri
      for (let i = 0; i < 26; i++) {
        const gx = x + rnd() * plank;
        ctx.strokeStyle = `rgba(0,0,0,${0.08 + rnd() * 0.12})`;
        ctx.lineWidth = 0.5 + rnd() * 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        for (let y = 0; y <= h; y += 40) ctx.lineTo(gx + Math.sin(y * 0.01 + i) * 3, y);
        ctx.stroke();
      }
      // Budak
      if (rnd() > 0.5) {
        const ky = rnd() * h;
        const kx = x + plank * (0.3 + rnd() * 0.4);
        ctx.fillStyle = 'rgba(10,5,2,0.5)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, 6 + rnd() * 6, 10 + rnd() * 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x + plank - 3, 0, 3, h);
    }
    // Sıcak mum ışığı ve kenar karartma
    const warm = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, w * 0.6);
    warm.addColorStop(0, 'rgba(255,170,80,0.22)');
    warm.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Simya dolabı: ahşap çerçeve, pirinç köşeler, ortası boş. */
export function generateCabinet(scene: Phaser.Scene, key: string, innerW: number, innerH: number, pad: number) {
  const w = innerW + pad * 2;
  const h = innerH + pad * 2;
  canvasTexture(scene, key, w, h, (ctx) => {
    const rnd = seeded(9);
    // Çerçeve ahşabı
    const wood = ctx.createLinearGradient(0, 0, w, 0);
    wood.addColorStop(0, '#2b170b');
    wood.addColorStop(0.5, '#5a3418');
    wood.addColorStop(1, '#2b170b');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${0.1 + rnd() * 0.15})`;
      ctx.beginPath();
      const y = rnd() * h;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + rnd() * 8, w * 0.6, y - rnd() * 8, w, y);
      ctx.stroke();
    }
    // İç pah (bevel)
    ctx.strokeStyle = 'rgba(255,200,140,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 6, pad - 6, innerW + 12, innerH + 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad - 2, pad - 2, innerW + 4, innerH + 4);
    // İç bölgeyi boşalt
    ctx.clearRect(pad, pad, innerW, innerH);
    // Pirinç köşe süsleri
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as Pt[]) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, pad * 1.6);
      g.addColorStop(0, '#f3d08a');
      g.addColorStop(0.5, '#a8772f');
      g.addColorStop(1, 'rgba(90,55,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, pad * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.clearRect(pad, pad, innerW, innerH);
  });
}

/** Dolabın iç arka yüzü (taşların arkasındaki koyu kadife/ahşap). */
export function generateCabinetBack(scene: Phaser.Scene, key: string, w: number, h: number, cell: number) {
  canvasTexture(scene, key, w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0d0807');
    g.addColorStop(1, '#1c100b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Rafları çağrıştıran çok soluk hücre çizgileri
    ctx.strokeStyle = 'rgba(255,210,160,0.035)';
    for (let x = cell; x < w; x += cell) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = cell; y < h; y += cell) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
    const inner = ctx.createLinearGradient(0, 0, w, 0);
    inner.addColorStop(0, 'rgba(0,0,0,0.5)');
    inner.addColorStop(0.15, 'rgba(0,0,0,0)');
    inner.addColorStop(0.85, 'rgba(0,0,0,0)');
    inner.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = inner;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Dolap camındaki yansımalar (taşların önüne çizilir). */
export function generateGlass(scene: Phaser.Scene, key: string, w: number, h: number) {
  canvasTexture(scene, key, w, h, (ctx) => {
    ctx.fillStyle = 'rgba(180,200,220,0.025)';
    ctx.fillRect(0, 0, w, h);
    const streak = (x: number, width: number, a: number) => {
      const g = ctx.createLinearGradient(x, 0, x + width, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.transform(1, 0, -0.35, 1, 0, 0);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, width, h);
      ctx.restore();
    };
    streak(w * 0.25, w * 0.18, 0.06);
    streak(w * 0.55, w * 0.05, 0.05);
    streak(w * 0.9, w * 0.1, 0.035);
  });
}

/** Parşömen panel. */
export function generateParchment(scene: Phaser.Scene, key: string, w: number, h: number) {
  canvasTexture(scene, key, w, h, (ctx) => {
    const rnd = seeded(w * 31 + h);
    // Düzensiz kenar
    const pts: Pt[] = [];
    const step = 14;
    for (let x = 8; x <= w - 8; x += step) pts.push([x, 6 + rnd() * 5]);
    for (let y = 8; y <= h - 8; y += step) pts.push([w - 6 - rnd() * 5, y]);
    for (let x = w - 8; x >= 8; x -= step) pts.push([x, h - 6 - rnd() * 5]);
    for (let y = h - 8; y >= 8; y -= step) pts.push([6 + rnd() * 5, y]);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    pathPoly(ctx, pts);
    ctx.fillStyle = '#d9c095';
    ctx.fill();
    ctx.restore();
    ctx.save();
    pathPoly(ctx, pts);
    ctx.clip();
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(${90 + rnd() * 40},${60 + rnd() * 30},20,${rnd() * 0.06})`;
      ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 2 + rnd() * 8);
    }
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(255,240,210,0)');
    g.addColorStop(1, 'rgba(90,50,15,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  });
}

/** Mum gövdesi ve alevi (ayrı dokular; alev titrer). */
export function generateCandle(scene: Phaser.Scene) {
  canvasTexture(scene, 'candle_body', 40, 120, (ctx) => {
    const g = ctx.createLinearGradient(4, 0, 36, 0);
    g.addColorStop(0, '#b9a37c');
    g.addColorStop(0.4, '#f1e4c4');
    g.addColorStop(1, '#8f7a55');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(6, 14);
    ctx.quadraticCurveTo(20, 6, 34, 14);
    ctx.lineTo(34, 120);
    ctx.lineTo(6, 120);
    ctx.closePath();
    ctx.fill();
    // Eriyip akan mum
    ctx.fillStyle = '#efe2c0';
    for (const [x, len] of [[10, 26], [27, 40]]) {
      ctx.beginPath();
      ctx.ellipse(x, 14 + len / 2, 3, len / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 12);
    ctx.lineTo(20, 4);
    ctx.stroke();
  });
  canvasTexture(scene, 'candle_flame', 24, 48, (ctx) => {
    const g = ctx.createRadialGradient(12, 34, 1, 12, 30, 20);
    g.addColorStop(0, 'rgba(255,255,230,1)');
    g.addColorStop(0.35, 'rgba(255,200,90,0.95)');
    g.addColorStop(0.7, 'rgba(255,110,30,0.6)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.bezierCurveTo(22, 20, 22, 40, 12, 46);
    ctx.bezierCurveTo(2, 40, 2, 20, 12, 2);
    ctx.fill();
  });
}
