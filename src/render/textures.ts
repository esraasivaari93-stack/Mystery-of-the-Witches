import Phaser from 'phaser';

/**
 * Geçici (placeholder) görseller. Gerçek görseller `public/assets/manifest.json`
 * ile yüklenirse aynı anahtardaki doku zaten vardır ve burada üretilmez.
 */

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** Basit tekrarlanabilir gürültü (doku ayrıntıları için). */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function pathPoly(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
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

/** Kabarık toz/duman bulutu (beyaz; renk tint ile verilir). */
export function generateSmoke(scene: Phaser.Scene) {
  canvasTexture(scene, 'fx_smoke', 96, 96, (ctx) => {
    const rnd = seeded(77);
    for (let i = 0; i < 14; i++) {
      const x = 48 + (rnd() - 0.5) * 40;
      const y = 48 + (rnd() - 0.5) * 40;
      const r = 14 + rnd() * 20;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    }
  });
}

/** Cadı portresi için yaldızlı ahşap çerçeve (ortası boş). */
export function generatePortraitFrame(scene: Phaser.Scene, key: string, innerW: number, innerH: number, pad: number) {
  const w = innerW + pad * 2;
  const h = innerH + pad * 2;
  canvasTexture(scene, key, w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#6b4a1c');
    g.addColorStop(0.3, '#d9b062');
    g.addColorStop(0.5, '#8a6424');
    g.addColorStop(0.7, '#e8c77a');
    g.addColorStop(1, '#5a3a12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Oyma desen hissi
    const rnd = seeded(21);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,235,180' : '40,20,0'},${0.08 + rnd() * 0.12})`;
      const edge = rnd() * 4;
      const along = rnd();
      const off = rnd() * pad;
      const [x, y] =
        edge < 1 ? [along * w, off] : edge < 2 ? [along * w, h - off] : edge < 3 ? [off, along * h] : [w - off, along * h];
      ctx.beginPath();
      ctx.arc(x, y, 1 + rnd() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,20,0,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.strokeStyle = 'rgba(255,230,170,0.5)';
    ctx.strokeRect(pad * 0.45, pad * 0.45, w - pad * 0.9, h - pad * 0.9);
    ctx.strokeStyle = 'rgba(30,15,0,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(pad - 1.5, pad - 1.5, innerW + 3, innerH + 3);
    ctx.clearRect(pad, pad, innerW, innerH);
  });
}
