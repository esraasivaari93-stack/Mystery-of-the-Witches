import Phaser from 'phaser';
import { NORMAL_GEMS } from '../core/types';
import { addBackground, addCandle } from '../render/Decor';
import { gemTextureKey } from '../render/gemInfo';
import { FONT, HEIGHT, INK, WIDTH } from '../render/layout';
import { sfx } from '../render/Sfx';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    addBackground(this);
    addCandle(this, 210, 640, 1.2);
    addCandle(this, 1070, 650, 1);

    // Masada dağınık duran taşlar
    NORMAL_GEMS.forEach((gem, i) => {
      const x = WIDTH / 2 - 225 + i * 90;
      const img = this.add.image(x, 560, gemTextureKey(gem)).setDisplaySize(58, 58).setAngle((i % 2 ? 1 : -1) * 12);
      this.tweens.add({ targets: img, y: 552, duration: 1800 + i * 170, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });

    this.add.image(WIDTH / 2, 290, 'parchment_wide').setScale(1.35, 1.05);
    this.add
      .text(WIDTH / 2, 215, 'Mystery of the Witches', { fontFamily: FONT, fontSize: '46px', color: INK, fontStyle: 'italic' })
      .setOrigin(0.5);
    this.add.text(WIDTH / 2, 268, 'Cadıların Gizemi', { fontFamily: FONT, fontSize: '26px', color: '#5a3416' }).setOrigin(0.5);
    const prompt = this.add
      .text(WIDTH / 2, 335, 'Başlamak için Enter’a bas ya da dokun', { fontFamily: FONT, fontSize: '22px', color: INK })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add
      .text(
        WIDTH / 2,
        388,
        '← → kaydır   ↑ / X döndür   ↓ hızlı düşür   Boşluk bırak   P duraklat',
        { fontFamily: FONT, fontSize: '16px', color: '#4a2c12' },
      )
      .setOrigin(0.5);

    this.add
      .text(WIDTH / 2, HEIGHT - 24, 'Prototip v0.1 — geçici görseller', { fontFamily: FONT, fontSize: '13px', color: '#8a6a4a' })
      .setOrigin(0.5);

    const start = () => {
      sfx.unlock();
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game'));
    };
    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);
    this.input.once('pointerup', start);
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }
}
