import Phaser from 'phaser';
import { GameLayout } from './layout';
import { Profile, figureTextureKey } from './profiles';

/** Atölyenin sıcak ışığına uyması için figüre verilen hafif ton. */
const WARM_TINT = 0xfff0dc;

/**
 * Atölyenin taş zemininde asasıyla duran cadı ve hemen yanındaki kedisi.
 * Seviye ilerledikçe dönüşür; eşleşmelerde asanın ucu parlar ve büyü oradan çıkar.
 */
export class Witch {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  private readonly scale: number;
  private figure: Phaser.GameObjects.Image;
  private readonly tipGlow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Particles.ParticleEmitter;
  stage: number;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.stage = stage;
    // Tüm aşama görselleri aynı yükseklikte; ortak ölçek boyların tutarlı kalmasını sağlar.
    this.scale = L.witchScale;

    // Ayakların altındaki temas gölgeleri: ışık sol üstten geldiği için sağa doğru uzar
    const x = L.witchX;
    const y = L.feetY;
    const shadow = (dx: number, w: number, h: number, a: number) =>
      scene.add.image(x + dx, y - 2, 'fx_shadow').setDisplaySize(w, h).setAlpha(a).setDepth(2);
    shadow(26, 330 * L.witchScale * 1.25, 46, 0.7);
    shadow(10, 230 * L.witchScale * 1.25, 20, 0.75);
    shadow(66, 100 * L.witchScale * 1.25, 12, 0.6); // kedinin altı

    this.figure = this.makeFigure(stage).setDepth(3);

    // Asa ucundaki sürekli, zayıf büyü ışığı
    const [tx, ty] = this.tip();
    this.tipGlow = scene.add
      .image(tx, ty, 'fx_dust')
      .setTint(profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.3)
      .setAlpha(0.3)
      .setDepth(4);
    scene.tweens.add({ targets: this.tipGlow, alpha: 0.55, scale: 1.7, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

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

  private makeFigure(stage: number) {
    return this.scene.add
      .image(this.L.witchX, this.L.feetY, figureTextureKey(this.profile, stage))
      .setOrigin(0.5, 1)
      .setScale(this.scale)
      .setTint(WARM_TINT);
  }

  /** Asanın ucunun ekran koordinatı. */
  tip(stage = this.stage): [number, number] {
    const st = this.profile.stages[stage];
    const [x0, y0, x1, y1] = st.crop;
    const px = st.tip[0] * st.src[0] - x0;
    const py = st.tip[1] * st.src[1] - y0;
    return [this.L.witchX + (px - (x1 - x0) / 2) * this.scale, this.L.feetY - (y1 - y0 - py) * this.scale];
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

  /** Bir sonraki aşamaya dönüşüm: figür biçiminde ışık patlaması ve yavaş geçiş. */
  transform(stage: number) {
    if (stage === this.stage) return;
    this.stage = stage;
    const old = this.figure;
    const next = this.makeFigure(stage).setDepth(3).setAlpha(0);
    this.figure = next;

    // Eski figürün siluetinde parlayan ışık
    const flash = this.scene.add
      .image(old.x, old.y, old.texture.key)
      .setOrigin(0.5, 1)
      .setScale(this.scale)
      .setTintFill(this.profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(4);
    this.scene.tweens.add({ targets: flash, alpha: 0.7, duration: 500, yoyo: true, hold: 250, onComplete: () => flash.destroy() });
    this.scene.tweens.add({ targets: next, alpha: 1, delay: 400, duration: 1200, ease: 'Sine.inOut', onComplete: () => old.destroy() });

    const w = old.displayWidth;
    const h = old.displayHeight;
    for (let i = 0; i < 6; i++) {
      this.scene.time.delayedCall(i * 160, () => {
        const x = this.L.witchX + Phaser.Math.Between(-w / 2.6, w / 2.6);
        const y = this.L.feetY - Phaser.Math.Between(h * 0.1, h * 0.9);
        this.aura.explode(14, x, y);
      });
    }
    const [tx, ty] = this.tip(stage);
    this.scene.tweens.add({ targets: this.tipGlow, x: tx, y: ty, duration: 1200, ease: 'Sine.inOut' });
  }
}
