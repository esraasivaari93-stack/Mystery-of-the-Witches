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
