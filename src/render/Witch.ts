import Phaser from 'phaser';
import { GameLayout } from './layout';
import { Puppet, gridLines, smooth } from './Puppet';
import { Profile } from './profiles';
import { RIG, StageRig } from './rig';

/** Atölyenin sıcak ışığına uyması için figüre verilen hafif ton. */
export const WARM_TINT = 0xfff0dc;

export const witchLayerKey = (p: Profile, stage: number) => `witchl_${p.id}_${stage + 1}`;
export const catLayerKey = (p: Profile, stage: number) => `catl_${p.id}_${stage + 1}`;
export const stageRig = (p: Profile, stage: number): StageRig => RIG[`${p.id}_${stage + 1}`];

export type Mood = 'smile' | 'surprise' | 'worry';

/** Bir aşamanın kuklası ve köşe başına önceden hesaplanmış hareket ağırlıkları. */
class Body {
  readonly puppet: Puppet;
  readonly rig: StageRig;
  readonly head: Float32Array;
  readonly hair: Float32Array;
  readonly cloth: Float32Array;
  readonly arm: Float32Array;
  readonly staff: Float32Array;
  readonly torso: Float32Array;
  readonly face: Uint8Array;
  readonly neck: [number, number];
  readonly cx: number;

  constructor(scene: Phaser.Scene, key: string, rig: StageRig) {
    this.rig = rig;
    const [W, H] = rig.size;
    const [mx, my] = rig.mouth;
    const eyeY = Math.min(rig.eyes[0][1], rig.eyes[1][1]);
    const faceX: [number, number] = [mx - 46, mx + 46];
    const faceY: [number, number] = [eyeY - 24, my + 16];
    const xs = gridLines(W, 24, [faceX], 4);
    const ys = gridLines(H, 24, [faceY], 4);
    this.puppet = new Puppet(scene, key, xs, ys, WARM_TINT);
    const { px, py } = this.puppet;
    const n = px.length;
    this.head = new Float32Array(n);
    this.hair = new Float32Array(n);
    this.cloth = new Float32Array(n);
    this.arm = new Float32Array(n);
    this.staff = new Float32Array(n);
    this.torso = new Float32Array(n);
    this.face = new Uint8Array(n);
    this.cx = mx;
    // Boyun: ağzın biraz altında; baş ve şapka bu noktanın çevresinde döner.
    this.neck = [mx, my + 34];
    const ny = this.neck[1];
    const [tx, ty] = rig.tip;
    const [hx, hy] = rig.hand;
    // Asanın elin üstündeki kısmı elle birlikte kıpırdar; elin biraz altına kadar uzar.
    const sdx = hx - tx;
    const sdy = hy - ty;
    const slen = Math.hypot(sdx, sdy) || 1;
    const segEnd = 1 + 40 / slen;
    for (let k = 0; k < n; k++) {
      const x = px[k];
      const y = py[k];
      let t = ((x - tx) * sdx + (y - ty) * sdy) / (slen * slen);
      t = Math.max(-0.08, Math.min(segEnd, t));
      const dSeg = Math.hypot(x - (tx + sdx * t), y - (ty + sdy * t));
      const staff = 1 - smooth(12, 28, dSeg);
      const hand = 1 - smooth(26, 80, Math.hypot(x - hx, y - hy));
      const arm = Math.max(staff, hand);
      const rigid = Math.max(staff, 1 - smooth(16, 34, Math.hypot(x - hx, y - hy)));
      this.staff[k] = staff;
      this.arm[k] = arm;
      const free = 1 - rigid;
      const dxFace = Math.abs(x - mx);
      this.head[k] = (1 - smooth(ny - 44, ny + 4, y)) * (1 - smooth(150, 230, dxFace)) * free;
      this.hair[k] = smooth(ny - 70, ny + 10, y) * (1 - smooth(ny + 110, ny + 260, y)) * smooth(26, 64, dxFace) * (1 - arm);
      const edge = smooth(0, W * 0.42, Math.abs(x - mx));
      this.cloth[k] = smooth(H * 0.44, H * 0.8, y) * (1 - 0.8 * smooth(H * 0.9, H * 0.995, y)) * (0.3 + 0.9 * edge) * (1 - arm);
      this.torso[k] = 1 - smooth(H * 0.36, H * 0.56, y);
      this.face[k] = x >= faceX[0] && x <= faceX[1] && y >= faceY[0] && y <= faceY[1] ? 1 : 0;
    }
  }
}

/**
 * Atölyenin taş zemininde asasıyla duran cadı. Resim ince bir ızgarada bükülerek
 * canlandırılır: etekler ve saçlar dalgalanır, nefes alır, başını oynatır, göz
 * kırpar, gülümser; asayı tutan eli salınır, büyü yaparken asayı kaldırır.
 */
export class Witch {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  readonly scale: number;
  /** Ayna yerleşimde -1: figür yatay çevrilir. */
  readonly flip: 1 | -1;
  private body: Body;
  /** Dönüşüm sırasında sönen eski aşama. */
  private fading: Body | null = null;
  private readonly tipGlow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Particles.ParticleEmitter;
  stage: number;

  private t = Math.random() * 100;
  private smile = 0;
  private surprise = 0;
  private worry = 0;
  private moodTarget = { smile: 0, surprise: 0, worry: 0 };
  private moodUntil = 0;
  private blink = 0;
  private nextBlink = 1.5;
  private blinkStart = -1;
  private look = 0;
  private lookTarget = 0;
  private lift = 0;
  private gust = 0;
  /** Cadı çömelip kediyi okşarken asanın ucu (okşama karesinde). */
  private tipAt: [number, number] | null = null;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.stage = stage;
    // Tüm aşama görselleri aynı yükseklikte; ortak ölçek boyların tutarlı kalmasını sağlar.
    this.scale = L.witchScale;
    this.flip = L.mirrored ? -1 : 1;

    // Ayakların altındaki temas gölgeleri: ışık yandan üstten geldiği için öbür yana uzar
    const x = L.witchX;
    const y = L.feetY;
    const f = this.flip;
    const shadow = (dx: number, w: number, h: number, a: number) =>
      scene.add.image(x + dx * f, y - 2, 'fx_shadow').setDisplaySize(w, h).setAlpha(a).setDepth(2);
    shadow(26, 330 * L.witchScale * 1.25, 46, 0.7);
    shadow(10, 230 * L.witchScale * 1.25, 20, 0.75);

    this.body = this.makeBody(stage);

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

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    this.update(0);
  }

  private makeBody(stage: number) {
    const b = new Body(this.scene, witchLayerKey(this.profile, stage), stageRig(this.profile, stage));
    b.puppet.mesh.setPosition(this.L.witchX, this.L.feetY).setScale(this.scale * this.flip, this.scale).setDepth(3);
    return b;
  }

  get rig() {
    return this.body.rig;
  }

  /** Figür pikselini ekran koordinatına çevirir. */
  toScreen(x: number, y: number, rig = this.body.rig): [number, number] {
    const [W, H] = rig.size;
    return [this.L.witchX + (x - W / 2) * this.scale * this.flip, this.L.feetY - (H - y) * this.scale];
  }

  // ------------------------------------------------------------ ifadeler

  /** Kısa süreli yüz ifadesi. */
  express(mood: Mood, seconds = 1.4, strength = 1) {
    this.moodTarget = { smile: 0, surprise: 0, worry: 0 };
    this.moodTarget[mood] = strength;
    if (mood === 'surprise') this.moodTarget.smile = 0.5 * strength;
    this.moodUntil = this.t + seconds;
  }

  /** Kediye dönüp bakar ve gülümser (ya da bakmayı bırakır). */
  lookAtCat(on: boolean) {
    this.lookTarget = on ? 1 : 0;
    if (on) this.express('smile', 2.6, 1);
  }

  /** Kedinin, cadının hangi yanında oturduğu (ekranda; 1 sağ, -1 sol). */
  catSide(): 1 | -1 {
    const r = this.body.rig;
    return ((r.cat[0] + r.cat[2]) / 2 > r.size[0] / 2 ? 1 : -1) * this.flip > 0 ? 1 : -1;
  }

  // ------------------------------------------------------------ hareket

  private update(dt: number) {
    this.t += dt;
    const t = this.t;
    const ease = (cur: number, to: number, rate: number) => cur + (to - cur) * Math.min(1, dt * rate);

    if (t > this.moodUntil) this.moodTarget = { smile: this.look > 0.5 ? 0.8 : 0, surprise: 0, worry: 0 };
    this.smile = ease(this.smile, this.moodTarget.smile, 6);
    this.surprise = ease(this.surprise, this.moodTarget.surprise, 8);
    this.worry = ease(this.worry, this.moodTarget.worry, 5);
    this.look = ease(this.look, this.lookTarget, 2.2);
    this.lift = Math.max(0, this.lift - dt * 1.6);
    this.gust = Math.max(0, this.gust - dt * 0.9);

    // Göz kırpma: ara sıra, bazen iki kez üst üste
    if (this.blinkStart < 0 && t > this.nextBlink) this.blinkStart = t;
    if (this.blinkStart >= 0) {
      const p = (t - this.blinkStart) / 0.16;
      this.blink = p < 1 ? Math.sin(p * Math.PI) : 0;
      if (p >= 1) {
        this.blinkStart = -1;
        this.nextBlink = t + (Math.random() < 0.2 ? 0.18 : 2.2 + Math.random() * 3.8);
      }
    }

    this.pose(this.body, t);
    if (this.fading) this.pose(this.fading, t);

    const [tx, ty] = this.tip();
    this.tipGlow?.setPosition(tx, ty);
  }

  private pose(b: Body, t: number) {
    const r = b.rig;
    const W = r.size[0];
    const [nx, ny] = b.neck;
    const [hx, hy] = r.hand;
    const [mx, my] = r.mouth;
    const catDir = (r.cat[0] + r.cat[2]) / 2 > W / 2 ? 1 : -1;

    // Baş: yavaş salınım, kediye bakarken o yana eğilip aşağı bakar; şaşırınca hafif geri
    const headAng =
      0.022 * Math.sin(t * 0.53) + 0.012 * Math.sin(t * 1.31 + 1.7) + this.look * catDir * 0.085 - this.surprise * catDir * 0.02;
    const headDrop = this.look * 2.5;
    const ch = Math.cos(headAng);
    const sh = Math.sin(headAng);

    // El ve asa: hafif salınım, büyüde kalkış
    const bob = 2.2 * Math.sin(t * 1.05 + 0.4) + 1.2 * Math.sin(t * 2.3);
    const liftY = -9 * Math.sin(Math.min(1, this.lift) * Math.PI * 0.5) * (this.lift > 0 ? 1 : 0);
    const armAng = 0.03 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.1 + 0.8) - this.lift * 0.05 * (hx > W / 2 ? -1 : 1);
    const ca = Math.cos(armAng);
    const sa = Math.sin(armAng);

    const breath = Math.sin(t * 1.75);
    const wind = 1 + this.gust * 1.6;

    // Yüz ifadesi parametreleri
    const squint = this.blink * 0.9 + this.smile * 0.3 - this.surprise * 0.25;
    const browY = this.worry * 1.6 - this.surprise * 2.6 - this.smile * 0.4;
    const mouthUp = this.smile * 2.4 - this.worry * 1.4;
    const mouthOut = this.smile * 1.3;
    const [e0, e1] = r.eyes;

    b.puppet.update((k, x, y, out) => {
      let X = x;
      let Y = y;

      if (b.face[k]) {
        for (const [ex, ey] of [e0, e1]) {
          const dx = (x - ex) / 13;
          const dy = (y - ey) / 8;
          const d = Math.sqrt(dx * dx + dy * dy);
          const w = 1 - smooth(0.55, 1.5, d);
          if (w > 0) {
            Y -= (y - ey) * squint * w;
            Y += squint * w * 1.4;
          }
          const bw = 1 - smooth(0.5, 1.4, Math.hypot((x - ex) / 15, (y - (ey - 10)) / 6));
          if (bw > 0) Y += browY * bw;
          const cw = 1 - smooth(0.4, 1.3, Math.hypot((x - ex) / 12, (y - (ey + 13)) / 8));
          if (cw > 0) Y -= this.smile * 1.1 * cw;
        }
        for (const side of [-1, 1]) {
          const cx = mx + side * 8;
          const w = 1 - smooth(0.35, 1.3, Math.hypot((x - cx) / 7, (y - my) / 5.5));
          if (w > 0) {
            Y -= mouthUp * w;
            X += side * mouthOut * w;
          }
        }
      }

      // Kıyafet: kenarlara doğru güçlenen, aşağı inen dalgalar; esinti zaman zaman artar
      const cl = b.cloth[k];
      if (cl > 0) {
        const side = x > b.cx ? 1 : -1;
        X +=
          cl *
          wind *
          (5.5 * Math.sin(t * 1.7 - y * 0.017 + x * 0.004) + 2.2 * Math.sin(t * 3.4 - y * 0.05 + x * 0.02) +
            side * (1.5 + 1.2 * Math.sin(t * 0.45)));
        Y += cl * wind * 1.6 * Math.sin(t * 2.6 + x * 0.03);
      }

      // Saç uçları
      const hr = b.hair[k];
      if (hr > 0) X += hr * (2.4 * Math.sin(t * 1.35 - y * 0.02) + 0.8 * Math.sin(t * 2.9 - y * 0.05));

      // El ve asa
      const am = b.arm[k];
      if (am > 0) {
        const dx = X - hx;
        const dy = Y - hy;
        const rx = hx + dx * ca - dy * sa;
        const ry = hy + dx * sa + dy * ca;
        const rw = b.staff[k];
        X += (rx - X) * rw;
        Y += (ry - Y) * rw;
        Y += (bob * 0.5 + liftY) * am;
      }

      // Baş ve şapka boyun çevresinde
      const hd = b.head[k];
      if (hd > 0) {
        const dx = X - nx;
        const dy = Y - ny;
        X += (nx + dx * ch - dy * sh - X) * hd;
        Y += (ny + dx * sh + dy * ch - Y + headDrop) * hd;
      }

      // Nefes: üst gövde hafifçe kalkar, göğüs genişler
      const to = b.torso[k];
      if (to > 0) {
        Y -= breath * 1.3 * to;
        X += (x - b.cx) * 0.005 * breath * to;
      }
      out.x = X;
      out.y = Y;
    });
  }

  /** Ayakta duran figürün görünürlüğü (okşama karesine geçerken söner). */
  setStanding(alpha: number) {
    this.body.puppet.mesh.setAlpha(alpha);
  }

  /** Okşama sırasında asa ucunun yeri; null ayakta duran figüre döner. */
  setTipOverride(at: [number, number] | null) {
    this.tipAt = at;
  }

  /** Asanın ucunun ekran koordinatı (el hareketini izler). */
  tip(): [number, number] {
    if (this.tipAt) return this.tipAt;
    const b = this.body;
    const r = b.rig;
    const [tx, ty] = r.tip;
    const [hx, hy] = r.hand;
    const t = this.t;
    const W = r.size[0];
    const armAng = 0.03 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.1 + 0.8) - this.lift * 0.05 * (hx > W / 2 ? -1 : 1);
    const bob = 2.2 * Math.sin(t * 1.05 + 0.4) + 1.2 * Math.sin(t * 2.3);
    const liftY = -9 * Math.sin(Math.min(1, this.lift) * Math.PI * 0.5) * (this.lift > 0 ? 1 : 0);
    const dx = tx - hx;
    const dy = ty - hy;
    const x = hx + dx * Math.cos(armAng) - dy * Math.sin(armAng);
    const y = hy + dx * Math.sin(armAng) + dy * Math.cos(armAng) + bob * 0.5 + liftY;
    return this.toScreen(x, y, r);
  }

  /** Büyü yaparken asayı kaldırır, ucu parlar, etekler büyü rüzgârıyla savrulur. */
  cast(strength = 1) {
    this.lift = 1;
    this.gust = Math.min(1.5, this.gust + 0.5 * strength);
    if (strength >= 2) this.express('surprise', 1.2, 1);
    else this.express('smile', 1.2, 0.8);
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

  /** Figürün ışıklı silueti (dönüşüm ve yer değiştirme parıltısı). */
  private silhouette(stage: number) {
    return this.scene.add
      .image(this.L.witchX, this.L.feetY, witchLayerKey(this.profile, stage))
      .setOrigin(0.5, 1)
      .setScale(this.scale * this.flip, this.scale)
      .setTintFill(this.profile.magic)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(4);
  }

  private sparkle(count: number, spread = 1) {
    const h = this.body.rig.size[1] * this.scale;
    const w = this.body.rig.size[0] * this.scale;
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * 110, () => {
        const x = this.L.witchX + Phaser.Math.Between(-w / 2.8, w / 2.8) * spread;
        const y = this.L.feetY - Phaser.Math.Between(h * 0.08, h * 0.92);
        this.aura.explode(12, x, y);
      });
    }
  }

  /** Bir sonraki aşamaya dönüşüm: figür biçiminde ışık patlaması ve yavaş geçiş. */
  transform(stage: number) {
    if (stage === this.stage) return;
    const flash = this.silhouette(this.stage);
    this.stage = stage;
    const old = this.body;
    this.fading?.puppet.destroy();
    this.fading = old;
    const next = this.makeBody(stage);
    next.puppet.mesh.setAlpha(0);
    this.body = next;

    this.scene.tweens.add({ targets: flash, alpha: 0.7, duration: 500, yoyo: true, hold: 250, onComplete: () => flash.destroy() });
    this.scene.tweens.add({ targets: next.puppet.mesh, alpha: 1, delay: 400, duration: 1200, ease: 'Sine.inOut' });
    this.scene.tweens.add({
      targets: old.puppet.mesh,
      alpha: 0,
      delay: 700,
      duration: 1000,
      onComplete: () => {
        old.puppet.destroy();
        if (this.fading === old) this.fading = null;
      },
    });
    this.express('surprise', 2.2, 1);
    this.sparkle(6);
  }

  /** Işığa dönüşüp kaybolur (yer değiştirmeden önce). */
  vanish(duration = 600) {
    const flash = this.silhouette(this.stage);
    this.scene.tweens.add({ targets: flash, alpha: 0.85, duration: duration * 0.6, ease: 'Sine.in' });
    this.scene.tweens.add({ targets: [this.body.puppet.mesh, this.tipGlow], alpha: 0, delay: duration * 0.3, duration: duration * 0.7 });
    this.scene.tweens.add({ targets: flash, alpha: 0, scaleY: flash.scaleY * 1.08, delay: duration * 0.6, duration: duration * 0.4 });
    this.sparkle(5);
  }

  /** Işıktan belirerek yerine gelir (yer değiştirmeden sonra). */
  appear(duration = 700) {
    const mesh = this.body.puppet.mesh;
    mesh.setAlpha(0);
    const flash = this.silhouette(this.stage).setAlpha(0.85);
    this.scene.tweens.add({ targets: mesh, alpha: 1, duration, ease: 'Sine.out' });
    this.scene.tweens.add({ targets: flash, alpha: 0, delay: duration * 0.3, duration: duration * 0.9, onComplete: () => flash.destroy() });
    this.sparkle(5);
    this.express('smile', 1.6, 0.9);
  }
}
