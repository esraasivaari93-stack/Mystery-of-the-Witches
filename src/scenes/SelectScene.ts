import Phaser from 'phaser';
import { NORMAL_GEMS } from '../core/types';
import { CARD_H, CARD_W, FONT, HEIGHT, WIDTH } from '../render/layout';
import {
  PROFILES,
  Profile,
  backgroundKey,
  gemTextureKey,
  getProfile,
  loadBackdrop,
  loadBest,
  loadProfileId,
  saveProfileId,
  stageTextureKey,
} from '../render/profiles';
import { sfx } from '../render/Sfx';
import { goTo, makeButton } from '../render/ui';

interface Card {
  profile: Profile;
  root: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Image;
  images: Phaser.GameObjects.Image[];
  name: Phaser.GameObjects.Text;
}

const CARD_Y = 292;
const CARD_XS = [340, 640, 940];
const STAGE_CYCLE_MS = 1700;

/** Cadı (profil) seçimi. Ardından arka plan seçimine geçilir. */
export class SelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private bgs: Phaser.GameObjects.Image[] = [];
  private desc!: Phaser.GameObjects.Text;
  private cycleStage = 0;
  private starting = false;

  constructor() {
    super('Select');
  }

  create() {
    this.cards = [];
    this.starting = false;
    this.selected = Math.max(0, PROFILES.indexOf(getProfile(loadProfileId())));

    this.bgs = PROFILES.map((p) => {
      const bg = this.add.image(WIDTH / 2, HEIGHT / 2, backgroundKey(p, loadBackdrop(p))).setAlpha(0);
      bg.setScale(Math.max(WIDTH / bg.width, HEIGHT / bg.height));
      return bg;
    });
    // Kartların okunması için arka planı hafifçe karart
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.3);

    this.add
      .text(WIDTH / 2, 50, 'Cadını Seç', { fontFamily: FONT, fontSize: '44px', color: '#f1dfb8', fontStyle: 'italic' })
      .setOrigin(0.5)
      .setShadow(0, 3, '#000000', 10, true, true);

    PROFILES.forEach((p, i) => this.cards.push(this.buildCard(p, i)));

    this.desc = this.add
      .text(WIDTH / 2, 652, '', { fontFamily: FONT, fontSize: '18px', color: '#f1dfb8', align: 'center', wordWrap: { width: 700 } })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6, true, true);
    this.add
      .text(WIDTH / 2, 698, '← → seç   ·   Enter: devam   ·   Esc: geri', { fontFamily: FONT, fontSize: '15px', color: '#cdb487' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 4, true, true);

    this.select(this.selected, true);

    this.time.addEvent({
      delay: STAGE_CYCLE_MS,
      loop: true,
      callback: () => {
        this.cycleStage = (this.cycleStage + 1) % 4;
        this.showStage(this.cards[this.selected], this.cycleStage);
      },
    });

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select((this.selected + PROFILES.length - 1) % PROFILES.length));
    kb.on('keydown-RIGHT', () => this.select((this.selected + 1) % PROFILES.length));
    kb.on('keydown-ENTER', () => this.start());
    kb.on('keydown-SPACE', () => this.start());
    kb.on('keydown-ESC', () => goTo(this, 'Title'));

    makeButton(this, 120, 660, '← Ana Menü', () => goTo(this, 'Title'), { w: 190, h: 48, size: 19, depth: 2 });
    makeButton(this, WIDTH - 120, 660, 'Devam →', () => this.start(), { w: 190, h: 48, size: 19, primary: true, depth: 2 });
    this.input.on('pointerdown', () => sfx.unlock());

    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  private buildCard(p: Profile, index: number): Card {
    const x = CARD_XS[index];
    const root = this.add.container(x, CARD_Y);
    const glow = this.add.image(0, 0, 'fx_glow').setTint(p.magic).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4, 3.2).setAlpha(0);
    const shadow = this.add.rectangle(6, 10, CARD_W + 20, CARD_H + 20, 0x000000, 0.5);
    const images = [0, 1, 2, 3].map((s) =>
      this.add.image(0, 0, stageTextureKey(p, s)).setDisplaySize(CARD_W, CARD_H).setAlpha(s === 0 ? 1 : 0),
    );
    const frame = this.add.image(0, 0, 'card_frame');
    const name = this.add
      .text(0, CARD_H / 2 + 30, p.name, { fontFamily: FONT, fontSize: '26px', color: p.accent, fontStyle: 'italic' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6, true, true);
    const epithet = this.add
      .text(0, CARD_H / 2 + 60, p.epithet, { fontFamily: FONT, fontSize: '15px', color: '#e8d6b0' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 4, true, true);
    const gems = NORMAL_GEMS.map((g, k) =>
      this.add.image((k - 2.5) * 30, CARD_H / 2 + 92, gemTextureKey(p, g)).setDisplaySize(26, 26),
    );
    const best = loadBest(p);
    const bestText = this.add
      .text(0, CARD_H / 2 + 120, best ? `En iyi: ${best}` : 'Henüz oynanmadı', { fontFamily: FONT, fontSize: '14px', color: '#cbb28a' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 4, true, true);
    root.add([glow, shadow, ...images, frame, name, epithet, ...gems, bestText]);

    const hit = this.add.zone(x, CARD_Y + 60, CARD_W + 40, CARD_H + 160).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      sfx.unlock();
      if (this.selected === index) this.start();
      else this.select(index);
    });
    return { profile: p, root, glow, images, name };
  }

  private select(index: number, instant = false) {
    if (this.starting) return;
    if (!instant && index !== this.selected) sfx.tick();
    const prev = this.cards[this.selected];
    this.selected = index;
    this.cycleStage = 0;

    this.cards.forEach((c, i) => {
      const on = i === index;
      this.tweens.add({ targets: c.root, scale: on ? 1.05 : 0.9, alpha: on ? 1 : 0.6, duration: instant ? 0 : 300, ease: 'Sine.out' });
      this.tweens.add({ targets: c.glow, alpha: on ? 0.45 : 0, duration: instant ? 0 : 300 });
      if (!on) this.showStage(c, 0);
    });
    if (prev && prev !== this.cards[index]) this.showStage(prev, 0);

    this.bgs.forEach((bg, i) => this.tweens.add({ targets: bg, alpha: i === index ? 1 : 0, duration: instant ? 0 : 600 }));
    this.desc.setText(this.cards[index].profile.description);
  }

  private showStage(card: Card, stage: number) {
    card.images.forEach((img, s) => this.tweens.add({ targets: img, alpha: s <= stage ? 1 : 0, duration: 700, ease: 'Sine.inOut' }));
  }

  private start() {
    if (this.starting) return;
    this.starting = true;
    sfx.unlock();
    const p = this.cards[this.selected].profile;
    saveProfileId(p.id);
    this.registry.set('profile', p.id);
    goTo(this, 'Backdrop');
  }
}
