import Phaser from 'phaser';
import { addCandle } from '../render/Decor';
import { HEIGHT, WIDTH } from '../render/layout';
import { HAS_SELECT, PROFILES, backgroundKey, saveMuted } from '../render/profiles';
import { sfx } from '../render/Sfx';
import { coverImage, goTo, makeButton, shadowText, showDialog } from '../render/ui';

const SLIDE_MS = 5200;

/** Ana menü: oyunun adı, arkada yavaşça değişen arka planlar, ana butonlar. */
export class TitleScene extends Phaser.Scene {
  private dialogOpen = false;

  constructor() {
    super('Title');
  }

  create() {
    this.dialogOpen = false;
    this.registry.set('transitioning', false);

    // Tüm cadıların arka planları sırayla, hafif yakınlaşarak
    const keys = PROFILES.flatMap((p) => p.backdrops.map((_, i) => backgroundKey(p, i)));
    const slides = keys.map((k) => coverImage(this, k).setAlpha(0));
    let current = Phaser.Math.Between(0, slides.length - 1);
    const show = (i: number) => {
      const img = slides[i];
      const base = Math.max(WIDTH / img.width, HEIGHT / img.height);
      img.setScale(base).setAlpha(0).setDepth(1);
      slides.forEach((s, k) => k !== i && s.setDepth(0));
      this.tweens.add({ targets: img, alpha: 1, duration: 1600, ease: 'Sine.inOut' });
      this.tweens.add({ targets: img, scale: base * 1.06, duration: SLIDE_MS + 1600, ease: 'Linear' });
    };
    show(current);
    this.time.addEvent({
      delay: SLIDE_MS,
      loop: true,
      callback: () => {
        current = (current + 1) % slides.length;
        show(current);
      },
    });

    // Yazıların okunması için ortada yumuşak karartma
    const shade = this.add.graphics().setDepth(2);
    for (let i = 0; i < 24; i++) {
      shade.fillStyle(0x000000, 0.035);
      shade.fillEllipse(WIDTH / 2, HEIGHT / 2 + 10, 380 + i * 34, 300 + i * 20);
    }

    const d = 3;
    addCandle(this, 90, 705, 1.1);
    addCandle(this, 1190, 712, 0.95);

    shadowText(this, WIDTH / 2, 150, 'Mystery of the Witches', 64, '#f6e6c2', true).setDepth(d);
    shadowText(this, WIDTH / 2, 212, 'Cadıların Gizemi', 28, '#e2c98f').setDepth(d);

    makeButton(this, WIDTH / 2, 330, 'Oyna', () => this.play(), { primary: true, w: 280, h: 62, size: 26, depth: d });
    makeButton(this, WIDTH / 2, 410, 'Nasıl Oynanır', () => this.howTo(), { w: 280, depth: d });
    const sound = makeButton(this, WIDTH / 2, 480, '', () => {
      sfx.muted = !sfx.muted;
      saveMuted(sfx.muted);
      sound.setLabel(soundLabel());
    }, { w: 280, depth: d });
    const soundLabel = () => (sfx.muted ? 'Ses: Kapalı' : 'Ses: Açık');
    sound.setLabel(soundLabel());

    shadowText(this, WIDTH / 2, 690, 'Enter: oyna', 15, '#cdb487').setDepth(d);

    this.input.keyboard?.on('keydown-ENTER', () => !this.dialogOpen && this.play());
    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  private play() {
    sfx.unlock();
    goTo(this, HAS_SELECT ? 'Select' : 'Backdrop');
  }

  private howTo() {
    this.dialogOpen = true;
    showDialog(
      this,
      'Nasıl Oynanır',
      'Düşen üçlü taş sütununu yerleştir. Aynı taştan 3 ya da daha fazlasını\nyatay, dikey veya çapraz dizince cadın asasıyla onları patlatır.\nArka arkaya gelen eşleşmeler zincir olur, puanı katlar.\n\n← → kaydır · ↑ döndür · ↓ hızlandır · Boşluk bırak · P duraklat\nDokunmatik: dokun döndür, yana kaydır, aşağı hızla çek bırak.\nCadın seviye 4, 7 ve 10’da güçlenip dönüşür.',
      [{ label: 'Anladım', primary: true, keys: ['Enter', 'Escape', 'Space'], onClick: () => this.time.delayedCall(50, () => (this.dialogOpen = false)) }],
    );
  }
}
