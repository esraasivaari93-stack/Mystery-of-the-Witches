import Phaser from 'phaser';
import { generateGemSet } from '../render/gemArt';
import { generateCandle, generateFxTextures, generateParchment, generatePortraitFrame, generateSmoke } from '../render/textures';
import { generateAmulet, generateBoardTextures, generateHudTextures } from '../render/workshop';
import { CARD_H, CARD_PAD, CARD_W, FONT, HEIGHT, WIDTH } from '../render/layout';
import { PROFILES, backgroundKey, backgroundThumbKey, loadMuted, stageTextureKey } from '../render/profiles';
import { catLayerKey, witchLayerKey } from '../render/Witch';
import { catRubKey, catWalkKey, petKey } from '../render/Cat';
import { CAT_ART } from '../render/catArt';
import { sfx } from '../render/Sfx';

interface Manifest {
  images?: Record<string, string>;
}

/**
 * Görselleri yükler: profillerin cadı aşamaları ve arka planları, ayrıca
 * `public/assets/manifest.json` içinde listelenen ek görseller (bunlar geçici çizimlerin yerine geçer).
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const bar = this.add.rectangle(WIDTH / 2 - 150, HEIGHT / 2, 0, 4, 0xd9b062).setOrigin(0, 0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 30, 'Kazan kaynıyor…', { fontFamily: FONT, fontSize: '20px', color: '#d9c095' }).setOrigin(0.5);
    this.load.on('progress', (v: number) => (bar.width = 300 * v));

    for (const p of PROFILES) {
      for (let s = 0; s < 4; s++) {
        this.load.image(stageTextureKey(p, s), `assets/profiles/${p.id}/stage${s + 1}.webp`);
        // Oyun ekranında cadı ve kedisi ayrı katmanlar olarak canlandırılır.
        this.load.image(witchLayerKey(p, s), `assets/profiles/${p.id}/witch${s + 1}.webp`);
        this.load.image(catLayerKey(p, s), `assets/profiles/${p.id}/cat${s + 1}.webp`);
      }
      const art = CAT_ART[p.id];
      for (let i = 0; i < 2; i++) this.load.image(catWalkKey(p, i), `assets/profiles/${p.id}/walk${i + 1}.webp`);
      art.rub.forEach((_, i) => this.load.image(catRubKey(p, i), `assets/profiles/${p.id}/rub${i + 1}.webp`));
      for (let i = 0; i < 3; i++) this.load.image(petKey(p, i), `assets/profiles/${p.id}/pet${i + 1}.webp`);
      p.backdrops.forEach((b, i) => {
        this.load.image(backgroundKey(p, i), `assets/profiles/${p.id}/${b.file}.jpg`);
        this.load.image(backgroundThumbKey(p, i), `assets/profiles/${p.id}/${b.file}_thumb.jpg`);
      });
    }
    this.load.json('manifest', 'assets/manifest.json');
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn('Görsel yüklenemedi:', f.src));
  }

  create() {
    // Yazı tipi yüklenmeden metin çizilirse yedek yazı tipiyle ölçülür; önce onu bekle.
    const fonts = ['400 20px Lora', 'italic 400 20px Lora', '600 20px Lora'];
    Promise.all(fonts.map((f) => document.fonts.load(f, 'Sıradaki ğüşiöçİ')))
      .catch(() => undefined)
      .then(() => this.loadManifestImages());
  }

  private loadManifestImages() {
    const manifest = (this.cache.json.get('manifest') ?? {}) as Manifest;
    const images = Object.entries(manifest.images ?? {});
    if (images.length === 0) {
      this.finish();
      return;
    }
    for (const [key, file] of images) this.load.image(key, `assets/${file}`);
    this.load.once('complete', () => this.finish());
    this.load.start();
  }

  private finish() {
    // Gerçek görseli olmayan her şey için geçici çizim üret.
    for (const p of PROFILES) generateGemSet(this, p);
    generateFxTextures(this);
    generateSmoke(this);
    generateBoardTextures(this);
    generateAmulet(this);
    generateHudTextures(this);
    generatePortraitFrame(this, 'card_frame', CARD_W, CARD_H, CARD_PAD);
    generateParchment(this, 'parchment_next', 250, 250);
    generateParchment(this, 'parchment_small', 250, 190);
    generateParchment(this, 'parchment_wide', 460, 300);
    generateParchment(this, 'parchment_card', 250, 120);
    generateCandle(this);
    sfx.muted = loadMuted();
    this.scene.start('Title');
  }
}
