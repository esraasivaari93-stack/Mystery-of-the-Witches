import Phaser from 'phaser';
import { PORTRAIT_H, PORTRAIT_PAD, PORTRAIT_W, PORTRAIT_X, PORTRAIT_Y } from './layout';
import { Profile, stageTextureKey } from './profiles';

/**
 * Sol taraftaki çerçeveli cadı portresi. Aşama ilerledikçe cadı dönüşür;
 * eşleşmelerde asanın ucu parlar ve büyü oradan çıkar.
 */
export class Portrait {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private image: Phaser.GameObjects.Image;
  private readonly tipGlow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Particles.ParticleEmitter;
  stage: number;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number) {
    this.scene = scene;
    this.profile = profile;
    this.stage = stage;

    // Çerçevenin arkasında hafif gölge
    scene.add
      .rectangle(PORTRAIT_X + 6, PORTRAIT_Y + 10, PORTRAIT_W + PORTRAIT_PAD * 2, PORTRAIT_H + PORTRAIT_PAD * 2, 0x000000, 0.5)
      .setDepth(1);
    this.image = this.makeImage(stage).setDepth(2);
    scene.add.image(PORTRAIT_X, PORTRAIT_Y, 'portrait_frame').setDepth(4);

    // Asa ucundaki sürekli, zayıf büyü ışığı
    const [tx, ty] = this.tip();
    this.tipGlow = scene.add
      .image(tx, ty, 'fx_dust')
      .setTint(profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.4)
      .setAlpha(0.35)
      .setDepth(3);
    scene.tweens.add({ targets: this.tipGlow, alpha: 0.6, scale: 1.8, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.aura = scene.add
      .particles(0, 0, 'fx_dust', {
        emitting: false,
        speed: { min: 20, max: 140 },
        lifespan: { min: 600, max: 1400 },
        scale: { start: 0.5, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: profile.magic,
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(5);
  }

  private makeImage(stage: number) {
    return this.scene.add.image(PORTRAIT_X, PORTRAIT_Y, stageTextureKey(this.profile, stage)).setDisplaySize(PORTRAIT_W, PORTRAIT_H);
  }

  /** Asanın ucunun ekran koordinatı. */
  tip(stage = this.stage): [number, number] {
    const [u, v] = this.profile.stages[stage].tip;
    return [PORTRAIT_X + (u - 0.5) * PORTRAIT_W, PORTRAIT_Y + (v - 0.5) * PORTRAIT_H];
  }

  /** Büyü yaparken asanın ucu parlar. */
  cast(strength = 1) {
    const [x, y] = this.tip();
    const flare = this.scene.add
      .image(x, y, 'fx_glow')
      .setTint(this.profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.2)
      .setAlpha(0.95)
      .setDepth(6);
    this.scene.tweens.add({
      targets: flare,
      scale: 0.55 + strength * 0.25,
      alpha: 0,
      duration: 420,
      ease: 'Quad.out',
      onComplete: () => flare.destroy(),
    });
    this.aura.explode(Math.round(10 + strength * 8), x, y);
  }

  /** Bir sonraki aşamaya dönüşüm: ışık patlaması ve yavaş geçiş. */
  transform(stage: number) {
    if (stage === this.stage) return;
    this.stage = stage;
    const old = this.image;
    const next = this.makeImage(stage).setDepth(2).setAlpha(0);
    this.image = next;

    const flash = this.scene.add
      .rectangle(PORTRAIT_X, PORTRAIT_Y, PORTRAIT_W, PORTRAIT_H, this.profile.magic, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(3);
    this.scene.tweens.add({ targets: flash, fillAlpha: 0.55, duration: 500, yoyo: true, hold: 250, onComplete: () => flash.destroy() });
    this.scene.tweens.add({ targets: next, alpha: 1, delay: 400, duration: 1200, ease: 'Sine.inOut', onComplete: () => old.destroy() });

    // Portrenin her yerinden yükselen ışık zerreleri
    for (let i = 0; i < 6; i++) {
      this.scene.time.delayedCall(i * 160, () => {
        const x = PORTRAIT_X + Phaser.Math.Between(-PORTRAIT_W / 2.4, PORTRAIT_W / 2.4);
        const y = PORTRAIT_Y + Phaser.Math.Between(-PORTRAIT_H / 2.4, PORTRAIT_H / 2.4);
        this.aura.explode(14, x, y);
      });
    }
    const [tx, ty] = this.tip(stage);
    this.scene.tweens.add({ targets: this.tipGlow, x: tx, y: ty, duration: 1200, ease: 'Sine.inOut' });
  }
}
