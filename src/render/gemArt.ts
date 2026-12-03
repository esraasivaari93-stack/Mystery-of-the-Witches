import Phaser from 'phaser';
import { Gem, NORMAL_GEMS } from '../core/types';
import { GemShape, GemStyle, Profile, gemStyle, gemTextureKey } from './profiles';
import { Ctx, Pt, canvasTexture, pathPoly, seeded } from './textures';

/**
 * Geçici taş çizimleri. Her profilin kendi taş takımı vardır; gerçek görsel
 * yüklenmişse (aynı doku anahtarıyla) burada üretilmez.
 */

export const GEM_TEX = 128;
const S = GEM_TEX;
const CX = S / 2;
const CY = S / 2;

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

function rgba(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// ---------------------------------------------------------------- biçimler

function ring(n: number, rx: number, ry: number, rot = -Math.PI / 2): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return [Math.cos(a) * rx, Math.sin(a) * ry] as Pt;
  });
}

function teardrop(n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [0.95 * Math.sin(t) * Math.sin(t / 2), -Math.cos(t) * 0.98 + 0.02] as Pt;
  });
}

function leaf(n: number): Pt[] {
  // İki yay birleşimi: sivri uçlu yaprak
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const x = Math.sin(t) * 0.68 * Math.abs(Math.sin(t)) ** 0.15;
    const y = -Math.cos(t);
    return [x * (1 - 0.15 * y), y * 0.98] as Pt;
  });
}

function sunburst(): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 1 : 0.78;
    const a = -Math.PI / 2 + (i / 24) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

const POLYGONS: Partial<Record<GemShape, { pts: Pt[]; table: number }>> = {
  hex: { pts: [[0, -1], [0.62, -0.5], [0.62, 0.5], [0, 1], [-0.62, 0.5], [-0.62, -0.5]], table: 0.5 },
  prism: { pts: [[0, -1], [0.45, -0.7], [0.5, 0.75], [0.25, 0.98], [-0.25, 0.98], [-0.5, 0.75], [-0.45, -0.7]], table: 0.55 },
  teardrop: { pts: teardrop(14), table: 0.5 },
  emerald: {
    pts: [[-0.55, -0.95], [0.55, -0.95], [0.82, -0.68], [0.82, 0.68], [0.55, 0.95], [-0.55, 0.95], [-0.82, 0.68], [-0.82, -0.68]],
    table: 0.62,
  },
  shard: { pts: [[-0.15, -1], [0.62, -0.62], [0.9, 0.15], [0.35, 0.95], [-0.5, 0.82], [-0.88, 0.05], [-0.62, -0.62]], table: 0.4 },
  leaf: { pts: leaf(16), table: 0.45 },
  round: { pts: ring(12, 0.95, 0.95), table: 0.55 },
  cushion: {
    pts: [[-0.5, -0.92], [0.5, -0.92], [0.85, -0.75], [0.92, -0.5], [0.92, 0.5], [0.85, 0.75], [0.5, 0.92], [-0.5, 0.92], [-0.85, 0.75], [-0.92, 0.5], [-0.92, -0.5], [-0.85, -0.75]],
    table: 0.58,
  },
  sunburst: { pts: sunburst(), table: 0.5 },
  trillion: { pts: [[0, -1], [0.3, -0.55], [0.95, 0.62], [0.75, 0.85], [-0.75, 0.85], [-0.95, 0.62], [-0.3, -0.55]], table: 0.45 },
  oval: { pts: ring(14, 0.72, 0.98), table: 0.55 },
};

// ---------------------------------------------------------------- boyama

function shadowFill(ctx: Ctx, path: () => void, color: string) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = S * 0.06;
  ctx.shadowOffsetY = S * 0.03;
  path();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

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

/** Çokgen taşı ışık yönüne göre yüzeylere (facet) bölerek boyar. */
function faceted(ctx: Ctx, st: GemStyle, unit: Pt[], tableScale: number) {
  const R = S * 0.46;
  const pts: Pt[] = unit.map(([x, y]) => [CX + x * R, CY + y * R]);
  const table: Pt[] = unit.map(([x, y]) => [CX + x * R * tableScale - R * 0.04, CY + y * R * tableScale - R * 0.05]);
  const light: Pt = [-0.6, -0.8];

  shadowFill(ctx, () => pathPoly(ctx, pts), st.dark);

  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const [x1, y1] = unit[i];
    const [x2, y2] = unit[j];
    let nx = y2 - y1;
    let ny = -(x2 - x1);
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    if (nx * (x1 + x2) + ny * (y1 + y2) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const d = nx * light[0] + ny * light[1];
    const t = Math.max(0, Math.min(1, 0.45 + d * 0.5));
    ctx.fillStyle = t > 0.5 ? mix(st.base, st.light, (t - 0.5) * 1.6) : mix(st.dark, st.base, t * 2);
    pathPoly(ctx, [pts[i], pts[j], table[j], table[i]]);
    ctx.fill();
  }

  const g = ctx.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
  g.addColorStop(0, mix(st.base, st.light, 0.55));
  g.addColorStop(0.55, st.base);
  g.addColorStop(1, mix(st.dark, st.base, 0.5));
  pathPoly(ctx, table);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.globalAlpha = 0.18;
  for (let i = 0; i < table.length; i += 2) {
    const j = (i + 1) % table.length;
    pathPoly(ctx, [[CX, CY], table[i], table[j]]);
    ctx.fillStyle = st.light;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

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
}

/** Kabaşon (yuvarlak, cilalı) taş. `path` verilmezse daire. */
function cabochon(ctx: Ctx, st: GemStyle, path: (() => void) | null, extra?: (ctx: Ctx, R: number) => void) {
  const R = S * 0.43;
  const draw =
    path ??
    (() => {
      ctx.beginPath();
      ctx.ellipse(CX, CY, R, R * 0.96, 0, 0, Math.PI * 2);
    });
  shadowFill(ctx, draw, st.dark);
  ctx.save();
  draw();
  ctx.clip();
  const g = ctx.createRadialGradient(CX - R * 0.35, CY - R * 0.4, R * 0.05, CX, CY, R * 1.1);
  g.addColorStop(0, st.light);
  g.addColorStop(0.45, st.base);
  g.addColorStop(1, st.dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  extra?.(ctx, R);
  const rim = ctx.createRadialGradient(CX + R * 0.3, CY + R * 0.6, 0, CX + R * 0.3, CY + R * 0.6, R * 0.6);
  rim.addColorStop(0, 'rgba(255,255,255,0.22)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();
  draw();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Yumuşak kenarlı serbest biçim yolu. */
function smoothPath(ctx: Ctx, unit: Pt[], R: number) {
  const pts = unit.map(([x, y]) => [CX + x * R, CY + y * R] as Pt);
  ctx.beginPath();
  const mid = (i: number): Pt => {
    const p = pts[i % pts.length];
    const n = pts[(i + 1) % pts.length];
    return [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2];
  };
  ctx.moveTo(...mid(0));
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    ctx.quadraticCurveTo(p[0], p[1], ...mid(i));
  }
  ctx.closePath();
}

function drawGem(ctx: Ctx, st: GemStyle, eyeIris: [string, string, string]) {
  const R = S * 0.43;
  const poly = POLYGONS[st.shape];
  if (poly) {
    faceted(ctx, st, poly.pts, poly.table);
    if (st.shape === 'emerald' || st.shape === 'cushion') {
      // Basamak kesim çizgileri
      ctx.strokeStyle = rgba(st.light, 0.25);
      for (const k of [0.8, 0.42]) {
        pathPoly(ctx, poly.pts.map(([x, y]) => [CX + x * S * 0.46 * k, CY + y * S * 0.46 * k] as Pt));
        ctx.stroke();
      }
    }
    if (st.shape === 'leaf') {
      // Yaprak damarı
      ctx.strokeStyle = rgba(st.light, 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(CX, CY - R * 0.95);
      ctx.quadraticCurveTo(CX + R * 0.08, CY, CX, CY + R * 0.95);
      ctx.stroke();
    }
    if (st.shape === 'sunburst') {
      // Güneş taşının içindeki ışıltılar (aventürin pırıltısı)
      const rnd = seeded(5);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(255,${200 + rnd() * 55},${120 + rnd() * 80},${0.4 + rnd() * 0.5})`;
        ctx.fillRect(CX + (rnd() - 0.5) * R * 1.2, CY + (rnd() - 0.5) * R * 1.2, 1.5, 1.5);
      }
    }
    specular(ctx, CX - R * 0.35, CY - R * 0.45, R * 0.3);
    return;
  }

  switch (st.shape) {
    case 'cabochon':
      cabochon(ctx, st, null);
      break;
    case 'crescent':
      cabochon(
        ctx,
        st,
        () => {
          ctx.beginPath();
          ctx.arc(CX - R * 0.1, CY, R, Math.PI * 0.32, Math.PI * 1.68, false);
          ctx.arc(CX + R * 0.38, CY - R * 0.05, R * 0.72, Math.PI * 1.5, Math.PI * 0.5, true);
          ctx.closePath();
        },
        (c, r) => {
          const sheen = c.createRadialGradient(CX - r * 0.3, CY, 0, CX - r * 0.3, CY, r * 0.8);
          sheen.addColorStop(0, 'rgba(140,185,255,0.75)');
          sheen.addColorStop(1, 'rgba(120,160,255,0)');
          c.fillStyle = sheen;
          c.fillRect(0, 0, S, S);
        },
      );
      break;
    case 'turquoise':
      cabochon(
        ctx,
        st,
        () => smoothPath(ctx, [[0, -1], [0.75, -0.7], [0.98, 0.05], [0.7, 0.75], [0, 0.98], [-0.72, 0.72], [-0.98, 0], [-0.7, -0.72]], R),
        (c, r) => {
          // Kahverengi ana kaya damarları
          const rnd = seeded(13);
          c.strokeStyle = 'rgba(70,45,25,0.6)';
          for (let i = 0; i < 7; i++) {
            c.lineWidth = 0.8 + rnd() * 1.4;
            c.beginPath();
            let x = CX + (rnd() - 0.5) * r * 2;
            let y = CY + (rnd() - 0.5) * r * 2;
            c.moveTo(x, y);
            for (let k = 0; k < 4; k++) {
              x += (rnd() - 0.5) * r * 0.6;
              y += (rnd() - 0.5) * r * 0.6;
              c.lineTo(x, y);
            }
            c.stroke();
          }
        },
      );
      break;
    case 'starSapphire':
      cabochon(ctx, st, null, (c, r) => {
        // Altı kollu yıldız (asterizm)
        c.save();
        c.translate(CX - r * 0.1, CY - r * 0.12);
        for (let i = 0; i < 3; i++) {
          c.rotate(Math.PI / 3);
          const g = c.createLinearGradient(-r, 0, r, 0);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(0.5, 'rgba(255,255,255,0.75)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g;
          c.fillRect(-r, -1.2, r * 2, 2.4);
        }
        c.restore();
      });
      break;
    case 'pearl':
      cabochon(ctx, st, null, (c, r) => {
        // Sedef yanardönerliği
        for (const [col, dx, dy] of [
          ['rgba(255,190,220,0.3)', 0.35, 0.3],
          ['rgba(180,220,255,0.3)', -0.3, 0.35],
          ['rgba(255,240,190,0.3)', 0.1, -0.1],
        ] as const) {
          const g = c.createRadialGradient(CX + dx * r, CY + dy * r, 0, CX + dx * r, CY + dy * r, r * 0.6);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g;
          c.fillRect(0, 0, S, S);
        }
      });
      break;
    case 'blob':
      cabochon(
        ctx,
        st,
        () => smoothPath(ctx, [[-0.2, -0.95], [0.55, -0.8], [0.95, -0.15], [0.8, 0.6], [0.2, 0.95], [-0.55, 0.85], [-0.95, 0.2], [-0.8, -0.55]], R),
        (c, r) => {
          // İçinde fosil böcek ve hava kabarcıkları
          c.save();
          c.translate(CX + r * 0.12, CY + r * 0.15);
          c.rotate(0.5);
          c.fillStyle = 'rgba(40,15,0,0.55)';
          c.strokeStyle = 'rgba(40,15,0,0.45)';
          c.lineWidth = 1;
          c.beginPath();
          c.ellipse(0, 0, r * 0.16, r * 0.08, 0, 0, Math.PI * 2);
          c.fill();
          for (const sgn of [-1, 1])
            for (let k = -1; k <= 1; k++) {
              c.beginPath();
              c.moveTo(k * r * 0.07, 0);
              c.lineTo(k * r * 0.12, sgn * r * 0.16);
              c.stroke();
            }
          c.restore();
          const rnd = seeded(3);
          for (let i = 0; i < 5; i++) {
            c.beginPath();
            c.arc(CX + (rnd() - 0.5) * r * 1.2, CY + (rnd() - 0.5) * r * 1.2, 1 + rnd() * 2.5, 0, Math.PI * 2);
            c.strokeStyle = 'rgba(255,240,200,0.5)';
            c.stroke();
          }
        },
      );
      break;
    case 'eye':
      cabochon(ctx, st, null, (c, r) => {
        const cols = ['rgba(255,120,200,0.35)', 'rgba(120,255,200,0.35)', 'rgba(120,170,255,0.35)', 'rgba(255,220,120,0.35)'];
        const rnd = seeded(11);
        for (let i = 0; i < 12; i++) {
          const x = CX + (rnd() - 0.5) * r * 1.6;
          const y = CY + (rnd() - 0.5) * r * 1.6;
          const g = c.createRadialGradient(x, y, 0, x, y, r * 0.35);
          g.addColorStop(0, cols[i % cols.length]);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g;
          c.fillRect(0, 0, S, S);
        }
        const iris = c.createRadialGradient(CX, CY, r * 0.05, CX, CY, r * 0.45);
        iris.addColorStop(0, eyeIris[0]);
        iris.addColorStop(0.5, eyeIris[1]);
        iris.addColorStop(1, eyeIris[2]);
        c.fillStyle = iris;
        c.beginPath();
        c.arc(CX, CY, r * 0.45, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#050505';
        c.beginPath();
        c.ellipse(CX, CY, r * 0.08, r * 0.34, 0, 0, Math.PI * 2);
        c.fill();
      });
      break;
    default:
      cabochon(ctx, st, null);
  }
  specular(ctx, CX - R * 0.35, CY - R * 0.42, R * 0.32, 0.9);
}

const EYE_IRIS: Record<Profile['id'], [string, string, string]> = {
  forest: ['#f4d35e', '#3c8d4f', '#0e2a1a'],
  moon: ['#f0c8ff', '#8a3cc8', '#200838'],
  sun: ['#fff4c0', '#e0a020', '#4a2a00'],
};

/** Profilin tüm taşları ve Cadı Gözü için doku üretir (gerçek görseli olmayanlar). */
export function generateGemSet(scene: Phaser.Scene, profile: Profile) {
  for (const gem of [...NORMAL_GEMS, Gem.WitchEye]) {
    const st = gemStyle(profile, gem);
    canvasTexture(scene, gemTextureKey(profile, gem), S, S, (ctx) => drawGem(ctx, st, EYE_IRIS[profile.id]));
  }
}
