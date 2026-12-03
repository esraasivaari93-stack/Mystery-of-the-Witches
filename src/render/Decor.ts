import Phaser from 'phaser';
import { HEIGHT, WIDTH } from './layout';

/** Arka plan görselini ekrana sığdırır (gerçek görsel farklı ölçüde olabilir). */
export function addBackground(scene: Phaser.Scene, key = 'bg_cottage') {
  const bg = scene.add.image(WIDTH / 2, HEIGHT / 2, key);
  const s = Math.max(WIDTH / bg.width, HEIGHT / bg.height);
  bg.setScale(s);
  return bg;
}

/**
 * Titreyen alevli bir mum ve ortama yaydığı ışık. Mumlar sahnenin tek ışık kaynağı;
 * titremeleri hafif ve düzensiz (gerçek alev gibi).
 */
export function addCandle(scene: Phaser.Scene, x: number, y: number, scale = 1) {
  const glow = scene.add.image(x, y - 110 * scale, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD);
  glow.setScale(2.2 * scale).setAlpha(0.45);
  scene.add.image(x, y, 'candle_body').setOrigin(0.5, 1).setScale(scale);
  const flame = scene.add
    .image(x, y - 118 * scale, 'candle_flame')
    .setOrigin(0.5, 0.95)
    .setScale(scale)
    .setBlendMode(Phaser.BlendModes.ADD);

  let phase = Math.random() * 1000;
  let gust = 0;
  scene.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
    phase += dt * 0.001;
    if (Math.random() < 0.004) gust = 1;
    gust *= 0.96;
    const n = Math.sin(phase * 7.3) * 0.5 + Math.sin(phase * 13.1) * 0.3 + Math.sin(phase * 23.7) * 0.2;
    const flicker = 1 + n * 0.06 - gust * 0.15;
    flame.setScale(scale * (1 - n * 0.04), scale * flicker);
    flame.setRotation(n * 0.05 + gust * Math.sin(phase * 30) * 0.15);
    glow.setAlpha(0.38 + n * 0.05 - gust * 0.1);
    glow.setScale(2.2 * scale * (1 + n * 0.02));
  });
  return { flame, glow };
}
