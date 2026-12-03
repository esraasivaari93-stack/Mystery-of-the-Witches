import Phaser from 'phaser';
import {
  generateBackground,
  generateCabinet,
  generateCabinetBack,
  generateCandle,
  generateFxTextures,
  generateGemTextures,
  generateGlass,
  generateParchment,
} from '../render/textures';
import { BOARD_H, BOARD_W, CELL, FRAME_PAD, HEIGHT, WIDTH } from '../render/layout';

interface Manifest {
  images?: Record<string, string>;
}

/**
 * Görselleri yükler. `public/assets/manifest.json` içinde listelenen dosyalar
 * (ör. "gem_amethyst": "gems/amethyst.png") geçici çizimlerin yerine geçer.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.load.json('manifest', 'assets/manifest.json');
  }

  create() {
    const manifest = (this.cache.json.get('manifest') ?? {}) as Manifest;
    const images = Object.entries(manifest.images ?? {});
    if (images.length === 0) {
      this.finish();
      return;
    }
    for (const [key, file] of images) this.load.image(key, `assets/${file}`);
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn('Görsel yüklenemedi:', f.src));
    this.load.once('complete', () => this.finish());
    this.load.start();
  }

  private finish() {
    // Gerçek görseli olmayan her şey için geçici çizim üret.
    generateGemTextures(this);
    generateFxTextures(this);
    generateBackground(this, 'bg_cottage', WIDTH, HEIGHT);
    generateCabinet(this, 'cabinet_frame', BOARD_W, BOARD_H, FRAME_PAD);
    generateCabinetBack(this, 'cabinet_back', BOARD_W, BOARD_H, CELL);
    generateGlass(this, 'cabinet_glass', BOARD_W, BOARD_H);
    generateParchment(this, 'parchment_side', 250, 300);
    generateParchment(this, 'parchment_small', 250, 200);
    generateParchment(this, 'parchment_wide', 460, 300);
    generateCandle(this);
    this.scene.start('Menu');
  }
}
