import Phaser from 'phaser';
import { FONT, HEIGHT, WIDTH } from '../render/layout';
import {
  Profile,
  HAS_SELECT,
  backgroundKey,
  backgroundThumbKey,
  getProfile,
  loadBackdrop,
  loadProfileId,
  saveBackdrop,
} from '../render/profiles';
import { sfx } from '../render/Sfx';
import { coverImage, goTo, makeButton, shadowText } from '../render/ui';

const THUMB_W = 300;
const THUMB_H = 169;
const THUMB_Y = 500;
const THUMB_XS = [310, 640, 970];

interface Thumb {
  root: Phaser.GameObjects.Container;
  border: Phaser.GameObjects.Graphics;
}

/** Seçilen cadıya ait üç arka plandan birini seçme ekranı (tam ekran önizlemeli). */
export class BackdropScene extends Phaser.Scene {
  private profile!: Profile;
  private selected = 0;
  private previews: Phaser.GameObjects.Image[] = [];
  private thumbs: Thumb[] = [];

  constructor() {
    super('Backdrop');
  }

  create() {
    this.profile = getProfile(this.registry.get('profile') ?? loadProfileId());
    this.selected = loadBackdrop(this.profile);
    this.thumbs = [];

    this.previews = this.profile.backdrops.map((_, i) => coverImage(this, backgroundKey(this.profile, i)).setAlpha(0));

    // Üst ve alt şeritte okunabilirlik için karartma
    const shade = this.add.graphics();
    for (let i = 0; i < 20; i++) {
      shade.fillStyle(0x000000, 0.035);
      shade.fillRect(0, 0, WIDTH, 30 + i * 6);
      shade.fillRect(0, HEIGHT - 60 - i * 13, WIDTH, 60 + i * 13);
    }

    shadowText(this, WIDTH / 2, 50, 'Arka Planını Seç', 44, '#f1dfb8', true);
    shadowText(this, WIDTH / 2, 94, this.profile.name, 22, this.profile.accent, true);

    this.profile.backdrops.forEach((b, i) => {
      const x = THUMB_XS[i];
      const shadow = this.add.rectangle(5, 8, THUMB_W + 12, THUMB_H + 12, 0x000000, 0.55);
      const img = this.add.image(0, 0, backgroundThumbKey(this.profile, i)).setDisplaySize(THUMB_W, THUMB_H);
      const border = this.add.graphics();
      const label = this.add
        .text(0, THUMB_H / 2 + 24, b.name, { fontFamily: FONT, fontSize: '18px', color: '#f1dfb8' })
        .setOrigin(0.5)
        .setShadow(0, 2, '#000000', 6, true, true);
      const root = this.add.container(x, THUMB_Y, [shadow, img, border, label]);
      root.setSize(THUMB_W + 20, THUMB_H + 60).setInteractive({ useHandCursor: true });
      root.on('pointerup', () => {
        sfx.unlock();
        if (this.selected === i) this.play();
        else this.select(i);
      });
      this.thumbs.push({ root, border });
    });

    makeButton(this, 120, 668, HAS_SELECT ? '← Geri' : '← Ana Menü', () => goTo(this, HAS_SELECT ? 'Select' : 'Title'), { w: 190, h: 48, size: 19 });
    makeButton(this, WIDTH - 120, 668, 'Oyna', () => this.play(), { w: 190, h: 48, size: 21, primary: true });
    shadowText(this, WIDTH / 2, 672, '← → seç   ·   Enter: oyna   ·   Esc: geri', 15, '#cdb487');

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select((this.selected + 2) % 3));
    kb.on('keydown-RIGHT', () => this.select((this.selected + 1) % 3));
    kb.on('keydown-ENTER', () => this.play());
    kb.on('keydown-SPACE', () => this.play());
    kb.on('keydown-ESC', () => goTo(this, HAS_SELECT ? 'Select' : 'Title'));

    this.select(this.selected, true);
    this.cameras.main.fadeIn(450, 0, 0, 0);
  }

  private select(i: number, instant = false) {
    if (!instant && i !== this.selected) sfx.tick();
    this.selected = i;
    this.previews.forEach((p, k) => this.tweens.add({ targets: p, alpha: k === i ? 1 : 0, duration: instant ? 0 : 500 }));
    this.thumbs.forEach((t, k) => {
      const on = k === i;
      t.border.clear();
      t.border.lineStyle(on ? 4 : 2, on ? this.profile.magic : 0xb08a48, 1);
      t.border.strokeRect(-THUMB_W / 2 - 2, -THUMB_H / 2 - 2, THUMB_W + 4, THUMB_H + 4);
      this.tweens.add({ targets: t.root, scale: on ? 1.06 : 0.94, alpha: on ? 1 : 0.75, duration: instant ? 0 : 250, ease: 'Sine.out' });
    });
  }

  private play() {
    if (this.registry.get('transitioning')) return;
    sfx.unlock();
    sfx.magic();
    saveBackdrop(this.profile, this.selected);
    this.registry.set('backdrop', this.selected);
    goTo(this, 'Game', 500);
  }
}
