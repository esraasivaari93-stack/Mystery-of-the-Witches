import Phaser from 'phaser';
import { ANIM_ART, StageArt } from './animArt';
import { FRAME_ORN, FRAME_PAD, GameLayout } from './layout';
import { Profile } from './profiles';

/** Atölyenin sıcak ışığı: figürler bu tonla boyanır. */
export const WARM_TINT = 0xfff0dc;

/** Hareket karelerinin dokuları; `k` 0..7 okşama sırası, 'stand' kedisiz cadı, 'cat' oturan kedi. */
export const animKey = (p: Profile, stage: number, k: number | 'stand' | 'cat') => `anim_${p.id}_${stage}_${k}`;
export const ANIM_FRAMES = 8;

/** Bir aşamanın karelerinin ekrandaki yeri ve ölçeği. */
export interface Placement {
  art: StageArt;
  s: number;
  /** Karenin ortası ve ayak hizasının ekrandaki yeri. */
  cx: number;
  feetY: number;
  flip: 1 | -1;
}

/** Ayakta duran cadının ekrandaki boyu (eski figürlerle aynı). */
const STAND_H = 840;

/**
 * Kareler, tahta ile ekran kenarı arasına sığacak biçimde yerleşir; cadının boyu
 * yerleşimin cadı ölçeğinden gelir, sığmazsa küçültülür.
 */
export function placeStage(profile: Profile, stage: number, L: GameLayout): Placement {
  const art = ANIM_ART[profile.id].stages[stage];
  const edge = FRAME_PAD + FRAME_ORN;
  const [a, b] = L.witchX < L.boardX ? [6, L.boardX - edge - 4] : [L.boardR + edge + 4, L.W - 6];
  const standH = art.witch[3] - art.witch[1];
  const s = Math.min((STAND_H * L.witchScale) / standH, (b - a) / art.size[0]);
  return { art, s, cx: (a + b) / 2, feetY: L.feetY, flip: L.mirrored ? -1 : 1 };
}

/** Kare pikselini ekran koordinatına çevirir. */
export function toScreen(P: Placement, x: number, y: number): [number, number] {
  return [P.cx + (x - P.art.size[0] / 2) * P.s * P.flip, P.feetY + (y - P.art.feet) * P.s];
}

/**
 * Cadı. Her aşamada ortak tuvalde çizilmiş karelerden oluşur: ayakta duran
 * (kedisiz) kare ve kediyi okşarken oynatılan sekiz kare. Hareketi kare
 * değişimiyle olur; resim bükülmez.
 */
export class Witch {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  stage: number;
  place: Placement;
  private body: Phaser.GameObjects.Image;
  private readonly shadows: Phaser.GameObjects.Image[];
  private readonly tipGlow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Gösterilen okşama karesi; null ayakta duruş. */
  private frame: number | null = null;
  private t = Math.random() * 100;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.stage = stage;
    this.place = placeStage(profile, stage, L);

    // Ayakların altındaki temas gölgeleri
    this.shadows = [
      scene.add.image(0, 0, 'fx_shadow').setAlpha(0.7).setDepth(2),
      scene.add.image(0, 0, 'fx_shadow').setAlpha(0.75).setDepth(2),
    ];
    this.body = this.makeBody(stage);
    this.layoutShadows();

    const [tx, ty] = this.tip();
    this.tipGlow = scene.add
      .image(tx, ty, 'fx_dust')
      .setTint(profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.3)
      .setAlpha(0.2)
      .setDepth(4);
    scene.tweens.add({ targets: this.tipGlow, alpha: 0.4, scale: 1.7, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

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

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
  }

  private makeBody(stage: number) {
    const P = placeStage(this.profile, stage, this.L);
    return this.scene.add
      .image(P.cx, P.feetY, animKey(this.profile, stage, 'stand'))
      .setOrigin(0.5, P.art.feet / P.art.size[1])
      .setScale(P.s)
      .setFlipX(P.flip < 0)
      .setTint(WARM_TINT)
      .setDepth(3);
  }

  private layoutShadows() {
    const P = this.place;
    const [x0, , x1] = P.art.witch;
    const [cx] = toScreen(P, (x0 + x1) / 2, P.art.feet);
    const w = (x1 - x0) * P.s;
    this.shadows[0].setPosition(cx + 14 * P.flip, P.feetY - 2).setDisplaySize(w * 1.1, 40);
    this.shadows[1].setPosition(cx, P.feetY - 2).setDisplaySize(w * 0.75, 18);
  }

  /** Kare pikselini ekran koordinatına çevirir. */
  toScreen(x: number, y: number): [number, number] {
    return toScreen(this.place, x, y);
  }

  /** Kedinin, cadının hangi yanında oturduğu (ekranda; 1 sağ, -1 sol). */
  catSide(): 1 | -1 {
    return (this.place.art.catSide * this.place.flip) as 1 | -1;
  }

  /** Okşama karelerinden birini (0..7) ya da ayakta duruşu (null) gösterir. */
  showFrame(k: number | null) {
    if (k === this.frame) return;
    this.frame = k;
    this.body.setTexture(animKey(this.profile, this.stage, k ?? 'stand'));
  }

  private update(dt: number) {
    this.t += dt;
    // Ayakta dururken çok hafif nefes
    const breath = this.frame === null ? 1 + 0.0035 * Math.sin(this.t * 1.75) : 1;
    this.body.setScale(this.place.s, this.place.s * breath);
    const [tx, ty] = this.tip();
    this.tipGlow?.setPosition(tx, ty);
  }

  /** Asanın başının ekran koordinatı (gösterilen kareye göre). */
  tip(): [number, number] {
    const [x, y] = this.place.art.tips[this.frame ?? 0];
    return this.toScreen(x, y);
  }

  /** Büyü: asanın başı parlar, ışık tozu saçılır. */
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

  /** Ayakta duran figürün ışıklı silueti (dönüşüm ve yer değiştirme parıltısı). */
  private silhouette() {
    return this.scene.add
      .image(this.body.x, this.body.y, animKey(this.profile, this.stage, 'stand'))
      .setOrigin(this.body.originX, this.body.originY)
      .setScale(this.place.s)
      .setFlipX(this.place.flip < 0)
      .setTintFill(this.profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(4);
  }

  private sparkle(count: number) {
    const [x0, y0, x1, y1] = this.place.art.witch;
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * 110, () => {
        const [x, y] = this.toScreen(Phaser.Math.Between(x0, x1), Phaser.Math.Between(y0 + (y1 - y0) * 0.08, y1 - 10));
        this.aura.explode(12, x, y);
      });
    }
  }

  /** Bir sonraki aşamaya dönüşüm: figür biçiminde ışık patlaması ve yavaş geçiş. */
  transform(stage: number) {
    if (stage === this.stage) return;
    this.showFrame(null);
    const flash = this.silhouette();
    const old = this.body;
    this.stage = stage;
    this.place = placeStage(this.profile, stage, this.L);
    this.body = this.makeBody(stage).setAlpha(0);
    this.layoutShadows();

    this.scene.tweens.add({ targets: flash, alpha: 0.7, duration: 500, yoyo: true, hold: 250, onComplete: () => flash.destroy() });
    this.scene.tweens.add({ targets: this.body, alpha: 1, delay: 400, duration: 1200, ease: 'Sine.inOut' });
    this.scene.tweens.add({ targets: old, alpha: 0, delay: 700, duration: 1000, onComplete: () => old.destroy() });
    this.sparkle(6);
  }

  /** Işığa dönüşüp kaybolur (yer değiştirmeden önce). */
  vanish(duration = 600) {
    this.showFrame(null);
    const flash = this.silhouette();
    this.scene.tweens.add({ targets: flash, alpha: 0.85, duration: duration * 0.6, ease: 'Sine.in' });
    this.scene.tweens.add({ targets: [this.body, this.tipGlow], alpha: 0, delay: duration * 0.3, duration: duration * 0.7 });
    this.scene.tweens.add({ targets: flash, alpha: 0, scaleY: flash.scaleY * 1.08, delay: duration * 0.6, duration: duration * 0.4 });
    this.sparkle(5);
  }

  /** Işıktan belirerek yerine gelir (yer değiştirmeden sonra). */
  appear(duration = 700) {
    this.body.setAlpha(0);
    const flash = this.silhouette().setAlpha(0.85);
    this.scene.tweens.add({ targets: this.body, alpha: 1, duration, ease: 'Sine.out' });
    this.scene.tweens.add({ targets: flash, alpha: 0, delay: duration * 0.3, duration: duration * 0.9, onComplete: () => flash.destroy() });
    this.sparkle(5);
  }
}
