import Phaser from 'phaser';
import {
  AMULET_H,
  AMULET_W,
  BOARD_H,
  BOARD_W,
  CELL,
  FRAME_ORN,
  FLASK_H,
  FLASK_W,
  FRAME_PAD,
  GameLayout,
  HEIGHT,
  PLAQUE_H,
  PLAQUE_W,
} from './layout';
import { Ctx, Pt, canvasTexture, seeded } from './textures';

/**
 * Sonbahar temalı cadı atölyesi: taş duvar, tavan kirişi, ahşap raflar, iksir
 * şişeleri, taş zemin ve kehribar ışık. Hepsi tuvalde tek seferde çizilir;
 * titreyen ışıklar sahnede ayrıca eklenir (`WorkshopLights`).
 */

export interface WorkshopLights {
  /** Sabit ışık kaynakları (fener, mumlar): x, y, ölçek. */
  lights: [number, number, number][];
  /** Arka plan manzarasının göründüğü pencere boşluğu (varsa). */
  window: { x: number; y: number; w: number; h: number } | null;
}

const LIGHTS = new Map<string, WorkshopLights>();

const LEAF_COLORS = ['#c2561d', '#d98a2b', '#9c2f1c', '#e0a838', '#8a4a1c', '#b8401c'];
const LIQUIDS = ['#e0902a', '#7cb23e', '#8a4ac0', '#b8322a', '#3a9a96', '#d8b440', '#c8642a'];

export function workshopKey(L: GameLayout) {
  return `workshop_${L.W}`;
}

export function workshopLights(L: GameLayout): WorkshopLights {
  return LIGHTS.get(workshopKey(L)) ?? { lights: [], window: null };
}

export function generateWorkshop(scene: Phaser.Scene, L: GameLayout) {
  const key = workshopKey(L);
  if (scene.textures.exists(key) && LIGHTS.has(key)) return key;
  const W = L.W;
  const H = HEIGHT;
  const info: WorkshopLights = { lights: [], window: null };
  canvasTexture(scene, key, W, H, (ctx) => {
    const rnd = seeded(W * 7 + 11);
    drawWall(ctx, W, L.floorY, rnd);

    // Sağ duvarda pencere (dışarıdaki manzara seçilen arka plandır)
    if (L.rightWall) {
      const x0 = L.rightWall.x0 + 22;
      const x1 = L.rightWall.x1 - 24;
      const win = { x: x0, y: 214, w: x1 - x0, h: 226 };
      info.window = win;
      drawWindow(ctx, win, rnd);
    }

    drawFloor(ctx, W, L.floorY, rnd);
    drawBeam(ctx, W, rnd);

    // Sol duvarda yüksek raf: fener, şişeler, kitaplar
    const lx0 = L.leftWall.x0 + 10;
    const lx1 = L.leftShelfEnd;
    drawShelf(ctx, lx0, lx1, 104, rnd);
    let x = lx0 + 16;
    drawLantern(ctx, x + 14, 104);
    info.lights.push([x + 14, 70, 1]);
    x += 44;
    x = fillShelf(ctx, x, lx1 - 10, 104, rnd);

    // Sağ duvarda alçak raf ve pencere pervazı
    if (L.rightWall && info.window) {
      const win = info.window;
      const rx0 = L.rightWall.x0 + 10;
      const rx1 = L.rightWall.x1 - 12;
      drawShelf(ctx, rx0, rx1, 530, rnd);
      const cx = rx0 + 22;
      drawCandleStub(ctx, cx, 530, 0.9);
      info.lights.push([cx, 530 - 34, 0.55]);
      fillShelf(ctx, cx + 22, rx1 - 8, 530, rnd);
      drawPumpkin(ctx, win.x + win.w * 0.72, win.y + win.h + 12, 13, rnd);
      drawBottle(ctx, win.x + win.w * 0.28, win.y + win.h + 12, 'flask', LIQUIDS[2], rnd, 0.8);
      drawPumpkin(ctx, rx1 - 34, H - 18, 26, rnd);
      drawPumpkin(ctx, rx1 - 78, H - 10, 18, rnd);
    }

    // Kurutulmuş ot demetleri ve tavandan sarkan yaprak dizisi
    drawGarland(ctx, W, rnd);
    for (const hx of [L.leftWall.x1 * 0.42, L.leftWall.x1 * 0.78]) drawHerbs(ctx, hx, 22, rnd);
    if (L.rightWall) drawHerbs(ctx, (L.rightWall.x0 + L.rightWall.x1) / 2 + 40, 22, rnd);

    // Tılsımın asılı olduğu dal
    drawBranch(ctx, L.sideX, L.hangY, rnd);

    // Zemindeki dökülmüş yapraklar ve küçük balkabakları
    drawPumpkin(ctx, L.leftWall.x0 + 30, H - 14, 20, rnd);
    for (let i = 0; i < 46; i++) {
      const lx = rnd() * W;
      const ly = L.floorY + 12 + Math.pow(rnd(), 0.7) * (H - L.floorY - 12);
      drawLeaf(ctx, lx, ly, 5 + rnd() * 6 * (0.6 + (ly - L.floorY) / (H - L.floorY)), rnd() * Math.PI * 2, LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)], true);
    }

    // Tahtanın duvara düşen gölgesi (ışık sol üstten)
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetX = 12;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(L.boardX - FRAME_PAD + 4, L.boardY - FRAME_PAD + 4, BOARD_W + FRAME_PAD * 2 - 8, BOARD_H + FRAME_PAD * 2 - 8);
    ctx.restore();

    drawLighting(ctx, W, H, L, info);
  });
  LIGHTS.set(key, info);
  return key;
}

/**
 * Tam ekran manzaranın üstüne düşen gölge: kenarlar ve zemin koyulaşır, tahtanın
 * arkasına yumuşak bir gölge düşer. Böylece taşlar, yazılar ve cadı manzaranın
 * önünde okunur kalır.
 */
export function backdropShade(scene: Phaser.Scene, L: GameLayout) {
  const key = `bgshade_${L.W}_${L.boardX}`;
  if (scene.textures.exists(key)) return key;
  const W = L.W;
  const H = HEIGHT;
  canvasTexture(scene, key, W, H, (ctx) => {
    ctx.fillStyle = 'rgba(8,4,2,0.28)';
    ctx.fillRect(0, 0, W, H);
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(8,4,2,0.25)');
    v.addColorStop(0.35, 'rgba(8,4,2,0)');
    v.addColorStop(0.75, 'rgba(8,4,2,0.05)');
    v.addColorStop(1, 'rgba(8,4,2,0.5)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    r.addColorStop(0, 'rgba(8,4,2,0)');
    r.addColorStop(1, 'rgba(8,4,2,0.45)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(L.boardX - FRAME_PAD + 4, L.boardY - FRAME_PAD + 4, BOARD_W + FRAME_PAD * 2 - 8, BOARD_H + FRAME_PAD * 2 - 8);
    ctx.restore();
  });
  return key;
}

// ---------------------------------------------------------------- duvar ve zemin

function drawWall(ctx: Ctx, W: number, floorY: number, rnd: () => number) {
  ctx.fillStyle = '#1f150e';
  ctx.fillRect(0, 0, W, floorY + 4);
  let y = 14;
  while (y < floorY) {
    const h = Math.min(46 + rnd() * 18, floorY - y + 4);
    let x = -rnd() * 90;
    while (x < W) {
      const w = 84 + rnd() * 80;
      drawStone(ctx, x + 3, y + 3, w - 6, h - 6, rnd, [24 + rnd() * 12, 6 + rnd() * 10, 17 + rnd() * 14]);
      x += w;
    }
    y += h;
  }
}

function drawStone(ctx: Ctx, x: number, y: number, w: number, h: number, rnd: () => number, hsl: [number, number, number]) {
  const [hu, s, l] = hsl;
  const pts: Pt[] = [];
  const j = () => (rnd() - 0.5) * 5;
  const r = Math.min(9, h / 3);
  pts.push([x + r + j(), y + j()], [x + w - r + j(), y + j()], [x + w + j(), y + r + j()], [x + w + j(), y + h - r + j()]);
  pts.push([x + w - r + j(), y + h + j()], [x + r + j(), y + h + j()], [x + j(), y + h - r + j()], [x + j(), y + r + j()]);
  ctx.save();
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, `hsl(${hu},${s}%,${l + 6}%)`);
  g.addColorStop(1, `hsl(${hu},${s}%,${l - 6}%)`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // Yıpranma lekeleri
  for (let i = 0; i < (w * h) / 90; i++) {
    const d = rnd();
    ctx.fillStyle = d < 0.5 ? `rgba(0,0,0,${0.04 + rnd() * 0.08})` : `rgba(255,220,170,${0.02 + rnd() * 0.05})`;
    ctx.beginPath();
    ctx.arc(x + rnd() * w, y + rnd() * h, 0.6 + rnd() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Üst kenarda hafif ışık, altta gölge
  ctx.fillStyle = 'rgba(255,215,160,0.10)';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.restore();
}

function drawFloor(ctx: Ctx, W: number, floorY: number, rnd: () => number) {
  ctx.fillStyle = '#120c08';
  ctx.fillRect(0, floorY, W, HEIGHT - floorY);
  // Kaçış noktasına yönelen derzlerle perspektifli taş döşeme
  const vx = W * 0.46;
  const vy = floorY - 520;
  const atY = (xb: number, y: number) => vx + (xb - vx) * ((y - vy) / (HEIGHT - vy));
  const rows: number[] = [floorY + 2];
  let rh = 20;
  while (rows[rows.length - 1] < HEIGHT) {
    rows.push(rows[rows.length - 1] + rh);
    rh *= 1.42;
  }
  const span = 150;
  for (let ri = 0; ri < rows.length - 1; ri++) {
    const y0 = rows[ri];
    const y1 = rows[ri + 1];
    const off = (ri % 2) * span * 0.5 + (rnd() - 0.5) * 30;
    for (let xb = -span * 6 + off; xb < W + span * 6; xb += span * (0.8 + rnd() * 0.45)) {
      const xb2 = xb + span * (0.8 + rnd() * 0.3);
      const a: Pt = [atY(xb, y0) + 2, y0 + 1.5];
      const b: Pt = [atY(xb2, y0) - 2, y0 + 1.5];
      const c: Pt = [atY(xb2, y1) - 2.5, y1 - 2];
      const d: Pt = [atY(xb, y1) + 2.5, y1 - 2];
      if (Math.max(a[0], d[0]) < -10 || Math.min(b[0], c[0]) > W + 10) continue;
      const l = 17 + rnd() * 8;
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, `hsl(${28 + rnd() * 8},${6 + rnd() * 6}%,${l + 4}%)`);
      g.addColorStop(1, `hsl(${26 + rnd() * 8},${6 + rnd() * 6}%,${l - 3}%)`);
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.lineTo(...c);
      ctx.lineTo(...d);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let k = 0; k < 30; k++) {
        ctx.fillStyle = rnd() < 0.55 ? `rgba(0,0,0,${0.05 + rnd() * 0.1})` : `rgba(255,220,170,${0.02 + rnd() * 0.04})`;
        ctx.beginPath();
        ctx.arc(a[0] + rnd() * (b[0] - a[0] + 40), y0 + rnd() * (y1 - y0), 1 + rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Ön kenarda ışık
      ctx.fillStyle = 'rgba(255,214,160,0.12)';
      ctx.fillRect(a[0] - 20, y0 + 1, b[0] - a[0] + 40, 1.5);
      ctx.restore();
    }
  }
  // Ahşap süpürgelik ve duvar dibindeki gölge
  const g = ctx.createLinearGradient(0, floorY + 2, 0, floorY + 40);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, floorY + 2, W, 38);
  const sk = ctx.createLinearGradient(0, floorY - 10, 0, floorY + 2);
  sk.addColorStop(0, '#4a2e18');
  sk.addColorStop(1, '#24150b');
  ctx.fillStyle = sk;
  ctx.fillRect(0, floorY - 10, W, 12);
  ctx.fillStyle = 'rgba(255,200,140,0.2)';
  ctx.fillRect(0, floorY - 10, W, 1);
}

function drawBeam(ctx: Ctx, W: number, rnd: () => number) {
  const g = ctx.createLinearGradient(0, 0, 0, 24);
  g.addColorStop(0, '#2a180c');
  g.addColorStop(0.6, '#4a2c16');
  g.addColorStop(1, '#2c190c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 24);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,200,140'},${0.05 + rnd() * 0.08})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const y = 3 + rnd() * 18;
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 1.5);
    ctx.stroke();
  }
  const s = ctx.createLinearGradient(0, 24, 0, 48);
  s.addColorStop(0, 'rgba(0,0,0,0.55)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = s;
  ctx.fillRect(0, 24, W, 24);
}

// ---------------------------------------------------------------- pencere

function drawWindow(ctx: Ctx, win: { x: number; y: number; w: number; h: number }, rnd: () => number) {
  const { x, y, w, h } = win;
  const r = w / 2;
  const arch = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h - inset * 0);
    ctx.lineTo(x + inset, y + r);
    ctx.arc(x + r, y + r, r - inset, Math.PI, 0);
    ctx.lineTo(x + w - inset, y + h);
    ctx.closePath();
  };
  // Taş söve
  ctx.save();
  ctx.translate(-0, 0);
  ctx.beginPath();
  ctx.moveTo(x - 14, y + h + 8);
  ctx.lineTo(x - 14, y + r);
  ctx.arc(x + r, y + r, r + 14, Math.PI, 0);
  ctx.lineTo(x + w + 14, y + h + 8);
  ctx.closePath();
  ctx.fillStyle = '#4e3d30';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Söve taşlarının derzleri
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += Math.PI / 6) {
    ctx.beginPath();
    ctx.moveTo(x + r + Math.cos(a) * r, y + r + Math.sin(a) * r);
    ctx.lineTo(x + r + Math.cos(a) * (r + 14), y + r + Math.sin(a) * (r + 14));
    ctx.stroke();
  }
  for (let yy = y + r + 30; yy < y + h; yy += 32) {
    for (const xx of [x - 14, x + w]) {
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx + 14, yy);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Boşluğu aç (arkasında manzara görünecek)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  arch(0);
  ctx.fill();
  ctx.restore();

  // Ahşap kayıtlar
  ctx.save();
  arch(0);
  ctx.clip();
  ctx.fillStyle = '#3a2414';
  const bar = (bx: number, by: number, bw: number, bh: number) => {
    ctx.fillStyle = '#3a2414';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(255,200,140,0.18)';
    ctx.fillRect(bx, by, Math.min(bw, 1.5), bh);
  };
  bar(x + w / 2 - 3, y, 6, h);
  bar(x, y + r + 10, w, 6);
  bar(x, y + h - 60, w, 5);
  // Kurşunlu cam izleri
  ctx.strokeStyle = 'rgba(30,20,10,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const yy = y + 10 + i * 24;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy + (rnd() - 0.5) * 2);
    ctx.stroke();
  }
  // İç kenarda derinlik gölgesi
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  arch(0);
  ctx.stroke();
  ctx.restore();

  // Pervaz
  const sill = ctx.createLinearGradient(0, y + h, 0, y + h + 14);
  sill.addColorStop(0, '#6a5442');
  sill.addColorStop(1, '#3a2c22');
  ctx.fillStyle = sill;
  ctx.fillRect(x - 20, y + h, w + 40, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x - 20, y + h + 12, w + 40, 4);
}

// ---------------------------------------------------------------- raflar ve eşyalar

function drawShelf(ctx: Ctx, x0: number, x1: number, y: number, rnd: () => number) {
  // Duvara düşen gölge
  const sh = ctx.createLinearGradient(0, y + 10, 0, y + 34);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(x0 + 4, y + 10, x1 - x0, 24);
  // Konsollar
  for (const bx of [x0 + 18, x1 - 18]) {
    ctx.beginPath();
    ctx.moveTo(bx - 4, y + 10);
    ctx.lineTo(bx + 4, y + 10);
    ctx.lineTo(bx + 3, y + 38);
    ctx.quadraticCurveTo(bx - 2, y + 22, bx - 16, y + 12);
    ctx.closePath();
    ctx.fillStyle = '#2e1b0d';
    ctx.fill();
  }
  // Üst yüzey ve ön yüz
  ctx.fillStyle = '#6b4526';
  ctx.fillRect(x0, y - 3, x1 - x0, 4);
  const f = ctx.createLinearGradient(0, y, 0, y + 11);
  f.addColorStop(0, '#5a3a1e');
  f.addColorStop(1, '#3a2412');
  ctx.fillStyle = f;
  ctx.fillRect(x0, y + 1, x1 - x0, 10);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.12 + rnd() * 0.12})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const yy = y + 3 + rnd() * 7;
    ctx.moveTo(x0, yy);
    ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, yy + 1.5, x0 + (x1 - x0) * 0.6, yy - 1.5, x1, yy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,210,150,0.22)';
  ctx.fillRect(x0, y - 3, x1 - x0, 1);
}

/** Rafı şişe, kavanoz, kitap ve küçük süslerle doldurur. */
function fillShelf(ctx: Ctx, x: number, xEnd: number, base: number, rnd: () => number) {
  const kinds = ['tall', 'flask', 'books', 'jar', 'vial', 'cone', 'flask', 'tall', 'pumpkin', 'vial', 'jar', 'books'];
  let k = Math.floor(rnd() * 4);
  while (x < xEnd - 14) {
    const kind = kinds[k++ % kinds.length];
    const color = LIQUIDS[Math.floor(rnd() * LIQUIDS.length)];
    let w: number;
    if (kind === 'books') {
      w = drawBooks(ctx, x, base, rnd, Math.min(4, Math.floor((xEnd - x) / 9)));
    } else if (kind === 'pumpkin') {
      drawPumpkin(ctx, x + 12, base, 11, rnd);
      w = 24;
    } else {
      w = drawBottle(ctx, x, base, kind as BottleKind, color, rnd, 0.85 + rnd() * 0.25);
    }
    x += w + 4 + rnd() * 6;
  }
  return x;
}

type BottleKind = 'tall' | 'flask' | 'jar' | 'vial' | 'cone';

/** İksir şişesi; sol üstten gelen ışıkla parlar. Döndürülen değer genişliktir. */
function drawBottle(ctx: Ctx, x: number, base: number, kind: BottleKind, color: string, rnd: () => number, s = 1): number {
  const body = new Path2D();
  let w = 0;
  let top = 0;
  let neckW = 6 * s;
  let neckH = 9 * s;
  if (kind === 'flask') {
    const r = 13 * s;
    w = r * 2;
    body.arc(x + r, base - r, r, 0, Math.PI * 2);
    top = base - r * 2;
  } else if (kind === 'tall') {
    w = 15 * s;
    const h = 38 * s;
    body.moveTo(x, base);
    body.lineTo(x, base - h + 6 * s);
    body.quadraticCurveTo(x, base - h, x + w / 2, base - h);
    body.quadraticCurveTo(x + w, base - h, x + w, base - h + 6 * s);
    body.lineTo(x + w, base);
    body.closePath();
    top = base - h;
  } else if (kind === 'jar') {
    w = 24 * s;
    const h = 28 * s;
    body.rect(x, base - h, w, h);
    top = base - h;
    neckW = w + 2;
    neckH = 5 * s;
  } else if (kind === 'vial') {
    w = 8 * s;
    const h = 22 * s;
    body.rect(x, base - h, w, h);
    top = base - h;
    neckW = 5 * s;
    neckH = 4 * s;
  } else {
    w = 24 * s;
    const h = 28 * s;
    body.moveTo(x, base);
    body.lineTo(x + w * 0.36, base - h);
    body.lineTo(x + w * 0.64, base - h);
    body.lineTo(x + w, base);
    body.closePath();
    top = base - h;
  }
  const cx = x + w / 2;

  // Gölge (sağa düşer)
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 5, base, w * 0.55, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boyun
  if (kind !== 'jar') {
    ctx.fillStyle = 'rgba(190,210,200,0.22)';
    ctx.fillRect(cx - neckW / 2, top - neckH, neckW, neckH + 1);
    ctx.strokeStyle = 'rgba(255,236,200,0.35)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(cx - neckW / 2, top - neckH, neckW, neckH + 1);
  }
  // Mantar ya da kapak
  ctx.fillStyle = kind === 'jar' ? '#5c3a1e' : '#8a5a32';
  const capH = kind === 'jar' ? 5 * s : 5 * s;
  ctx.fillRect(cx - neckW / 2 - (kind === 'jar' ? 0 : 0.5), top - neckH - capH + (kind === 'jar' ? neckH : 0), neckW + (kind === 'jar' ? 0 : 1), capH);

  // Cam ve sıvı
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = 'rgba(190,210,200,0.14)';
  ctx.fillRect(x - 2, top - 2, w + 4, base - top + 4);
  const level = top + (base - top) * (0.2 + rnd() * 0.35);
  const lg = ctx.createLinearGradient(0, level, 0, base);
  lg.addColorStop(0, color);
  lg.addColorStop(1, shade(color, -0.45));
  ctx.fillStyle = lg;
  ctx.fillRect(x - 2, level, w + 4, base - level + 2);
  ctx.fillStyle = 'rgba(255,240,200,0.35)';
  ctx.fillRect(x - 2, level, w + 4, 1.2);
  // Sol taraftaki parlama
  ctx.fillStyle = 'rgba(255,245,225,0.55)';
  ctx.fillRect(x + w * 0.18, top + 3, Math.max(1.2, w * 0.1), (base - top) * 0.6);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,236,200,0.4)';
  ctx.lineWidth = 0.9;
  ctx.stroke(body);
  // Bazılarında parşömen etiket
  if (kind !== 'vial' && rnd() < 0.5) {
    ctx.fillStyle = 'rgba(220,196,150,0.85)';
    const lw = w * 0.6;
    ctx.fillRect(cx - lw / 2, base - (base - top) * 0.55, lw, (base - top) * 0.22);
  }
  return w;
}

function drawBooks(ctx: Ctx, x: number, base: number, rnd: () => number, n: number) {
  const cols = ['#6a1e1a', '#3e4a24', '#5a3a1a', '#2a3048', '#7a4a1a'];
  let cx = x;
  for (let i = 0; i < n; i++) {
    const w = 7 + rnd() * 4;
    const h = 26 + rnd() * 12;
    const lean = i === n - 1 && rnd() < 0.5 ? 0.18 : 0;
    ctx.save();
    ctx.translate(cx, base);
    ctx.rotate(lean);
    const c = cols[Math.floor(rnd() * cols.length)];
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, shade(c, 0.25));
    g.addColorStop(1, shade(c, -0.35));
    ctx.fillStyle = g;
    ctx.fillRect(0, -h, w, h);
    ctx.fillStyle = 'rgba(214,170,90,0.7)';
    ctx.fillRect(0, -h + 5, w, 1.2);
    ctx.fillRect(0, -8, w, 1.2);
    ctx.restore();
    cx += w + 0.8;
  }
  return cx - x;
}

function drawPumpkin(ctx: Ctx, x: number, base: number, r: number, rnd: () => number) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.25, base, r * 1.3, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  const cy = base - r * 0.8;
  const hue = 22 + rnd() * 10;
  for (const [dx, sc, l] of [[-0.55, 0.62, 38], [0.55, 0.62, 34], [-0.2, 0.75, 46], [0.22, 0.72, 42]] as const) {
    const g = ctx.createRadialGradient(x + dx * r - r * 0.25, cy - r * 0.3, 1, x + dx * r, cy, r * 0.9);
    g.addColorStop(0, `hsl(${hue + 6},85%,${l + 14}%)`);
    g.addColorStop(1, `hsl(${hue},80%,${l - 16}%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x + dx * r, cy, r * sc, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a3010';
  ctx.lineWidth = Math.max(2, r * 0.18);
  ctx.beginPath();
  ctx.moveTo(x, cy - r * 0.7);
  ctx.quadraticCurveTo(x + r * 0.1, cy - r * 1.05, x + r * 0.3, cy - r * 1.1);
  ctx.stroke();
}

function drawCandleStub(ctx: Ctx, x: number, base: number, s: number) {
  const w = 9 * s;
  const h = 24 * s;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#f0e0bc');
  g.addColorStop(1, '#9a8460');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, base - h, w, h);
  ctx.fillStyle = 'rgba(255,240,210,0.9)';
  ctx.beginPath();
  ctx.ellipse(x, base - h - 5 * s, 2.2 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x - 8 * s, base - 2, 16 * s, 2);
}

function drawLantern(ctx: Ctx, x: number, base: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x + 6, base, 16, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cam ve içindeki alev
  const gl = ctx.createRadialGradient(x, base - 26, 1, x, base - 24, 16);
  gl.addColorStop(0, 'rgba(255,240,190,1)');
  gl.addColorStop(0.4, 'rgba(255,180,80,0.95)');
  gl.addColorStop(1, 'rgba(160,80,20,0.85)');
  ctx.fillStyle = gl;
  ctx.fillRect(x - 11, base - 44, 22, 36);
  // Demir iskelet
  ctx.strokeStyle = '#1c120a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x - 11, base - 44, 22, 36);
  ctx.beginPath();
  ctx.moveTo(x, base - 44);
  ctx.lineTo(x, base - 8);
  ctx.stroke();
  ctx.fillStyle = '#24170d';
  ctx.beginPath();
  ctx.moveTo(x - 15, base - 44);
  ctx.lineTo(x, base - 56);
  ctx.lineTo(x + 15, base - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 14, base - 8, 28, 8);
  ctx.strokeStyle = '#24170d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, base - 60, 5, 0, Math.PI * 2);
  ctx.stroke();
}

// ---------------------------------------------------------------- sonbahar süsleri

function drawLeaf(ctx: Ctx, x: number, y: number, size: number, rot: number, color: string, shadow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.bezierCurveTo(-size * 0.5, -size * 0.62, size * 0.45, -size * 0.55, size, 0);
    ctx.bezierCurveTo(size * 0.45, size * 0.55, -size * 0.5, size * 0.62, -size, 0);
    ctx.closePath();
  };
  if (shadow) {
    ctx.save();
    ctx.translate(1.5, 2);
    shape();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();
    ctx.restore();
  }
  shape();
  const g = ctx.createLinearGradient(-size, -size * 0.5, size, size * 0.5);
  g.addColorStop(0, shade(color, 0.18));
  g.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = g;
  ctx.fill();
  // Orta damar ve sap
  ctx.strokeStyle = 'rgba(60,24,6,0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-size * 1.35, 0);
  ctx.lineTo(size * 0.8, 0);
  ctx.stroke();
  ctx.restore();
}

function drawGarland(ctx: Ctx, W: number, rnd: () => number) {
  const span = 170;
  for (let x0 = -40; x0 < W; x0 += span) {
    const x1 = x0 + span;
    const sag = 16 + rnd() * 8;
    ctx.strokeStyle = 'rgba(60,40,20,0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, 22);
    ctx.quadraticCurveTo((x0 + x1) / 2, 22 + sag * 2, x1, 22);
    ctx.stroke();
    for (let t = 0.08; t < 0.95; t += 0.12 + rnd() * 0.05) {
      const px = x0 + (x1 - x0) * t;
      const py = 22 + 2 * (1 - t) * t * sag * 2 + 3;
      drawLeaf(ctx, px, py, 5 + rnd() * 3, Math.PI + (rnd() - 0.5) * 1.2, LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)]);
    }
  }
}

function drawHerbs(ctx: Ctx, x: number, y: number, rnd: () => number) {
  ctx.strokeStyle = 'rgba(70,50,25,0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 14);
  ctx.stroke();
  const cols = ['#6a6a30', '#7a5a2a', '#5a5a2c', '#8a4a22'];
  for (let i = 0; i < 9; i++) {
    const a = (rnd() - 0.5) * 0.9;
    const len = 30 + rnd() * 22;
    const ex = x + Math.sin(a) * len;
    const ey = y + 14 + Math.cos(a) * len;
    ctx.strokeStyle = '#5a4424';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 16);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    for (let k = 0.35; k <= 1; k += 0.16) {
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.beginPath();
      ctx.ellipse(x + (ex - x) * k + (rnd() - 0.5) * 4, y + 16 + (ey - y - 16) * k, 2.4, 4.2, a + (rnd() - 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(x - 4, y + 13, 8, 4);
}

function drawBranch(ctx: Ctx, ax: number, ay: number, rnd: () => number) {
  const p0: Pt = [ax - 70, 18];
  const p1: Pt = [ax - 18, ay + 8];
  const p2: Pt = [ax + 46, ay - 6];
  ctx.lineCap = 'round';
  for (const [wd, col] of [[7, '#24160c'], [5, '#4e3220'], [1.6, 'rgba(255,200,140,0.25)']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1] - (wd === 1.6 ? 1.5 : 0));
    ctx.quadraticCurveTo(p1[0], p1[1] - (wd === 1.6 ? 1.5 : 0), p2[0], p2[1] - (wd === 1.6 ? 1.5 : 0));
    ctx.stroke();
  }
  // Yan filiz ve yapraklar
  ctx.strokeStyle = '#3a2516';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax + 22, ay - 1);
  ctx.quadraticCurveTo(ax + 34, ay + 6, ax + 40, ay + 16);
  ctx.stroke();
  drawLeaf(ctx, ax + 41, ay + 20, 7, 0.4, LEAF_COLORS[0]);
  drawLeaf(ctx, ax + 50, ay - 9, 6, -0.9, LEAF_COLORS[3]);
  drawLeaf(ctx, ax - 40, ay + 6, 6, 2.6, LEAF_COLORS[2]);
  // Kirişe bağlandığı ip
  ctx.strokeStyle = '#a8874e';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(p0[0] + 6 + i * 3, 12);
    ctx.lineTo(p0[0] + 2 + i * 3, 26);
    ctx.stroke();
  }
  void rnd;
}

// ---------------------------------------------------------------- ışık

function drawLighting(ctx: Ctx, W: number, H: number, L: GameLayout, info: WorkshopLights) {
  ctx.save();
  // Pencere boşluğu ışıklandırmanın dışında kalır (manzara olduğu gibi görünür)
  if (info.window) {
    const w = info.window;
    const r = w.w / 2;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(w.x, w.y + w.h);
    ctx.lineTo(w.x + w.w, w.y + w.h);
    ctx.lineTo(w.x + w.w, w.y + r);
    ctx.arc(w.x + r, w.y + r, r, 0, Math.PI, true);
    ctx.closePath();
    ctx.clip('evenodd');
  }
  // Sıcak renk tonlaması
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = 'rgba(255,150,60,0.38)';
  ctx.fillRect(0, 0, W, H);

  // Kenarlara doğru kararma (sıcak gölge)
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(W * 0.38, H * 0.45, 120, W * 0.45, H * 0.5, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgb(235,225,215)');
  v.addColorStop(0.55, 'rgb(150,112,86)');
  v.addColorStop(1, 'rgb(44,28,20)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  // Kehribar ışık havuzları: sol üstteki fener, cadının çevresi, tahtanın arkası
  ctx.globalCompositeOperation = 'screen';
  const pool = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,176,84,${a})`);
    g.addColorStop(0.5, `rgba(230,120,40,${a * 0.4})`);
    g.addColorStop(1, 'rgba(200,90,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (const [lx, ly, s] of info.lights) pool(lx, ly, 340 * s, 0.38 * Math.min(1, s + 0.3));
  pool(L.witchX + 30, L.feetY - 20, 240, 0.22);
  pool(L.witchX - 40, 250, 300, 0.16);
  pool(L.boardX + BOARD_W / 2, HEIGHT * 0.42, 420, 0.14);
  if (info.window) {
    const w = info.window;
    const g = ctx.createRadialGradient(w.x + w.w / 2, w.y + w.h * 0.6, 10, w.x + w.w / 2, w.y + w.h * 0.6, w.w * 1.2);
    g.addColorStop(0, 'rgba(255,214,150,0.22)');
    g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(w.x - w.w, w.y - w.h * 0.6, w.w * 3, w.h * 2.2);
  }
  ctx.restore();
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(Math.min(255, Math.max(0, amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------- tahta, tılsım, gölge

export function generateBoardTextures(scene: Phaser.Scene) {
  // Mat koyu kahverengi yüzey ve ince ızgara
  canvasTexture(scene, 'board_back', BOARD_W, BOARD_H, (ctx) => {
    const rnd = seeded(97);
    ctx.fillStyle = '#24170e';
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.07})` : `rgba(255,210,160,${rnd() * 0.025})`;
      ctx.fillRect(rnd() * BOARD_W, rnd() * BOARD_H, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    const c = ctx.createRadialGradient(BOARD_W / 2, BOARD_H * 0.45, 20, BOARD_W / 2, BOARD_H * 0.45, BOARD_H * 0.7);
    c.addColorStop(0, 'rgba(120,76,38,0.16)');
    c.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    ctx.strokeStyle = 'rgba(214,172,104,0.19)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = CELL; x < BOARD_W; x += CELL) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, BOARD_H);
    }
    for (let y = CELL; y < BOARD_H; y += CELL) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(BOARD_W, y + 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(226,186,116,0.32)';
    for (let x = CELL; x < BOARD_W; x += CELL) for (let y = CELL; y < BOARD_H; y += CELL) ctx.fillRect(x - 0.5, y - 0.5, 2, 2);
    // Çerçevenin içe düşen gölgesi
    const edge = (x: number, y: number, w: number, h: number, x1: number, y1: number, x2: number, y2: number) => {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, 'rgba(0,0,0,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    };
    edge(0, 0, BOARD_W, 12, 0, 0, 0, 12);
    edge(0, 0, 10, BOARD_H, 0, 0, 10, 0);
    edge(BOARD_W - 8, 0, 8, BOARD_H, BOARD_W, 0, BOARD_W - 8, 0);
    edge(0, BOARD_H - 8, BOARD_W, 8, 0, BOARD_H, 0, BOARD_H - 8);
  });

  // İnce, eskitilmiş altın çerçeve ve zarif köşe süsleri
  const P = FRAME_PAD;
  const O = FRAME_ORN;
  const FW = BOARD_W + (P + O) * 2;
  const FH = BOARD_H + (P + O) * 2;
  canvasTexture(scene, 'board_frame', FW, FH, (ctx) => {
    const rnd = seeded(41);
    const x0 = O;
    const y0 = O;
    const w = BOARD_W + P * 2;
    const h = BOARD_H + P * 2;
    const gold = ctx.createLinearGradient(0, 0, FW, FH);
    gold.addColorStop(0, '#d9bb76');
    gold.addColorStop(0.3, '#9c7a3c');
    gold.addColorStop(0.5, '#d2b06a');
    gold.addColorStop(0.75, '#8a6a32');
    gold.addColorStop(1, '#c4a25e');
    // Bant
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, w, h);
    ctx.rect(x0 + P, y0 + P, BOARD_W, BOARD_H);
    ctx.fillStyle = '#2a1a0d';
    ctx.fill('evenodd');
    ctx.restore();
    // Dış ve iç altın çizgiler
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x0 + P - 2.5, y0 + P - 2.5, BOARD_W + 5, BOARD_H + 5);
    ctx.lineWidth = 0.7;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
    ctx.globalAlpha = 1;
    // Eskitme: altında aşınma lekeleri
    for (let i = 0; i < 260; i++) {
      const side = Math.floor(rnd() * 4);
      const t = rnd();
      const px = side < 2 ? x0 + t * w : side === 2 ? x0 + rnd() * P : x0 + w - rnd() * P;
      const py = side < 2 ? (side === 0 ? y0 + rnd() * P : y0 + h - rnd() * P) : y0 + t * h;
      ctx.fillStyle = `rgba(30,18,6,${0.15 + rnd() * 0.3})`;
      ctx.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 1.5);
    }
    // Köşe süsleri
    const corner = (cx: number, cy: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      const scroll = () => {
        ctx.beginPath();
        ctx.moveTo(4, -1);
        ctx.bezierCurveTo(14, -12, 28, -11, 36, -4);
        ctx.bezierCurveTo(40, -1, 38, 4, 34, 3);
        ctx.bezierCurveTo(31, 2, 31, -2, 34, -3);
        ctx.moveTo(14, -6);
        ctx.quadraticCurveTo(20, -1, 26, -6);
      };
      for (const [lw, col] of [[3.4, 'rgba(20,12,4,0.85)'], [1.6, gold]] as const) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = col;
        scroll();
        ctx.stroke();
        ctx.save();
        ctx.rotate(Math.PI / 2);
        ctx.scale(1, -1);
        scroll();
        ctx.stroke();
        ctx.restore();
      }
      // Köşe gülü
      ctx.fillStyle = 'rgba(20,12,4,0.85)';
      ctx.beginPath();
      ctx.arc(1, 1, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gold;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 ? 3 : 6.5;
        ctx.lineTo(1 + Math.cos(a) * r, 1 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3a14';
      ctx.beginPath();
      ctx.arc(1, 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    corner(x0 + 3, y0 + 3, 1, 1);
    corner(x0 + w - 3, y0 + 3, -1, 1);
    corner(x0 + 3, y0 + h - 3, 1, -1);
    corner(x0 + w - 3, y0 + h - 3, -1, -1);
    // Kenar ortalarında küçük baklava
    const diamond = (cx: number, cy: number) => {
      ctx.fillStyle = 'rgba(20,12,4,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 6, cy);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx - 6, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.2);
      ctx.lineTo(cx + 4.2, cy);
      ctx.lineTo(cx, cy + 4.2);
      ctx.lineTo(cx - 4.2, cy);
      ctx.closePath();
      ctx.fill();
    };
    diamond(x0 + w / 2, y0 + 2);
    diamond(x0 + w / 2, y0 + h - 2);
    diamond(x0 + 2, y0 + h / 2);
    diamond(x0 + w - 2, y0 + h / 2);
  });

  // Düşen üçlünün sütununu aydınlatan düşük yoğunluklu kehribar ışık
  canvasTexture(scene, 'col_light', CELL, BOARD_H, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, CELL, 0);
    g.addColorStop(0, 'rgba(255,170,80,0.05)');
    g.addColorStop(0.5, 'rgba(255,176,88,0.15)');
    g.addColorStop(1, 'rgba(255,170,80,0.05)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CELL, BOARD_H);
    ctx.fillStyle = 'rgba(255,196,120,0.2)';
    ctx.fillRect(0, 0, 1, BOARD_H);
    ctx.fillRect(CELL - 1, 0, 1, BOARD_H);
  });

  // Ayak altındaki temas gölgesi
  canvasTexture(scene, 'fx_shadow', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** Sıradaki taşların durduğu dar, açık tasarımlı altın tel tılsım. */
export function generateAmulet(scene: Phaser.Scene) {
  canvasTexture(scene, 'amulet_frame', AMULET_W, AMULET_H, (ctx) => {
    const W = AMULET_W;
    const cx = W / 2;
    const top = 12;
    const bottom = AMULET_H - 12;
    const side = W / 2 - 8;
    const shape = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, top + inset * 1.6);
      ctx.quadraticCurveTo(cx + side - inset, top + 14, cx + side - inset, top + 52);
      ctx.lineTo(cx + side - inset, bottom - 50);
      ctx.quadraticCurveTo(cx + side - inset, bottom - 14, cx, bottom - inset * 1.6);
      ctx.quadraticCurveTo(cx - side + inset, bottom - 14, cx - side + inset, bottom - 50);
      ctx.lineTo(cx - side + inset, top + 52);
      ctx.quadraticCurveTo(cx - side + inset, top + 14, cx, top + inset * 1.6);
      ctx.closePath();
    };
    const gold = ctx.createLinearGradient(0, 0, W, AMULET_H);
    gold.addColorStop(0, '#e2c482');
    gold.addColorStop(0.5, '#a8823e');
    gold.addColorStop(1, '#d4b06a');

    // Arkası açık: yalnızca çok hafif koyu bir cam
    shape(3);
    ctx.fillStyle = 'rgba(16,9,4,0.34)';
    ctx.fill();

    // İnce tel işçiliği: dış tel, iç tel ve aralarındaki kıvrımlar
    for (const [lw, col] of [[3, 'rgba(20,12,4,0.55)'], [1.5, gold]] as const) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = col;
      shape(0);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = gold;
    shape(5);
    ctx.stroke();
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    for (const y of [top + 84, top + 136, top + 188]) {
      for (const s of [-1, 1]) {
        const x = cx + s * (side - 2.5);
        ctx.beginPath();
        ctx.arc(x, y, 3, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI * 1.2 : Math.PI * 0.2 + Math.PI * 2, s < 0);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Askı halkası ve alt uçtaki damla
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, top - 5, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.moveTo(cx, bottom + 1);
    ctx.quadraticCurveTo(cx + 4, bottom + 7, cx, bottom + 10);
    ctx.quadraticCurveTo(cx - 4, bottom + 7, cx, bottom + 1);
    ctx.fill();
    // Taş yuvalarının hafif halkaları
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    for (const y of amuletGemYs()) {
      ctx.beginPath();
      ctx.arc(cx, y, 25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

/** Tılsım dokusundaki taş merkezlerinin y'si (doku koordinatı). */
export function amuletGemYs(): [number, number, number] {
  return [96, 148, 200];
}

// ---------------------------------------------------------------- göstergeler ve simgeler

/** Puan levhası, iksir şişesi göstergesi ve simge düğmelerin dokuları. */
export function generateHudTextures(scene: Phaser.Scene) {
  // Koyu ahşap levha, ince altın kenar, köşelerde pirinç çiviler
  canvasTexture(scene, 'score_plaque', PLAQUE_W + 12, PLAQUE_H + 14, (ctx) => {
    const rnd = seeded(5);
    const x = 4;
    const y = 4;
    const w = PLAQUE_W;
    const h = PLAQUE_H;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, x, y, w, h, 8);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#4a2c16');
    g.addColorStop(1, '#2a180c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, w, h, 8);
    ctx.clip();
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,200,140'},${0.05 + rnd() * 0.07})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      const yy = y + rnd() * h;
      ctx.moveTo(x, yy);
      ctx.bezierCurveTo(x + w * 0.3, yy + 2, x + w * 0.7, yy - 2, x + w, yy + 1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 1.4;
    roundRect(ctx, x + 0.7, y + 0.7, w - 1.4, h - 1.4, 8);
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 0.8;
    roundRect(ctx, x + 4.5, y + 4.5, w - 9, h - 9, 5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (const [nx, ny] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
      const n = ctx.createRadialGradient(nx - 0.8, ny - 0.8, 0.2, nx, ny, 2.4);
      n.addColorStop(0, '#f0d49a');
      n.addColorStop(1, '#6a4a1c');
      ctx.fillStyle = n;
      ctx.beginPath();
      ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // İksir şişesi: cam (üstte) ve sıvı (altta, renklendirilip kırpılarak dolar)
  const fw = FLASK_W;
  const fh = FLASK_H;
  const flask = (ctx: Ctx, inset: number) => {
    const cx = fw / 2;
    const r = fw / 2 - 6 - inset;
    const cy = fh - r - 6 - inset;
    const nw = 11 - inset;
    const neckTop = 16 + inset;
    const d = Math.asin(nw / r);
    ctx.beginPath();
    ctx.moveTo(cx - nw, neckTop);
    ctx.lineTo(cx - nw, cy - r * Math.cos(d));
    ctx.arc(cx, cy, r, -Math.PI / 2 - d, -Math.PI / 2 + d, true);
    ctx.lineTo(cx + nw, neckTop);
    ctx.closePath();
  };
  canvasTexture(scene, 'gauge_liquid', fw, fh, (ctx) => {
    flask(ctx, 3);
    const g = ctx.createLinearGradient(0, 0, fw, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#d8d8d8');
    g.addColorStop(1, '#8a8a8a');
    ctx.fillStyle = g;
    ctx.fill();
  });
  canvasTexture(scene, 'gauge_flask', fw, fh, (ctx) => {
    // Şişenin içi: koyu, yarı saydam cam
    flask(ctx, 0);
    ctx.fillStyle = 'rgba(20,12,6,0.0)';
    ctx.fill();
    ctx.save();
    flask(ctx, 0);
    ctx.clip();
    const sh = ctx.createRadialGradient(fw * 0.34, fh * 0.55, 2, fw * 0.5, fh * 0.65, fw * 0.6);
    sh.addColorStop(0, 'rgba(255,255,255,0.10)');
    sh.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, fw, fh);
    // Sol üstten gelen ışığın parlaması
    ctx.strokeStyle = 'rgba(255,245,225,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fw / 2, fh - (fw / 2 - 6) - 6, fw / 2 - 14, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,245,225,0.4)';
    ctx.fillRect(fw / 2 - 7, 22, 2, 26);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,236,200,0.65)';
    ctx.lineWidth = 1.6;
    flask(ctx, 0);
    ctx.stroke();
    // Ağız halkası ve mantar
    ctx.fillStyle = '#8a5a32';
    ctx.fillRect(fw / 2 - 9, 3, 18, 12);
    ctx.fillStyle = 'rgba(255,220,170,0.25)';
    ctx.fillRect(fw / 2 - 9, 3, 18, 2);
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(fw / 2 - 12.5, 15, 25, 4);
    // Ölçü çizgileri
    ctx.strokeStyle = 'rgba(240,214,160,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const yy = fh - 12 - i * 18;
      ctx.beginPath();
      ctx.moveTo(fw / 2 + 16, yy);
      ctx.lineTo(fw / 2 + 24, yy);
      ctx.stroke();
    }
  });

  // Simgeler (beyaz; düğmede renklendirilir)
  const icon = (key: string, draw: (ctx: Ctx) => void) =>
    canvasTexture(scene, key, 48, 48, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      draw(ctx);
    });
  icon('icon_pause', (ctx) => {
    roundRect(ctx, 14, 12, 7, 24, 2);
    ctx.fill();
    roundRect(ctx, 27, 12, 7, 24, 2);
    ctx.fill();
  });
  icon('icon_restart', (ctx) => {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(24, 25, 11, -Math.PI * 0.35, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(29, 7);
    ctx.lineTo(37, 15);
    ctx.lineTo(26, 18);
    ctx.closePath();
    ctx.fill();
  });
  icon('icon_home', (ctx) => {
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(10, 24);
    ctx.lineTo(24, 11);
    ctx.lineTo(38, 24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, 22);
    ctx.lineTo(15, 37);
    ctx.lineTo(33, 37);
    ctx.lineTo(33, 22);
    ctx.stroke();
    roundRect(ctx, 21, 27, 6, 10, 1);
    ctx.fill();
  });
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
