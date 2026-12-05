import Phaser from 'phaser';
import { ANIM_ART, Sheet, StageArt, WitchClip } from './animArt';
import { FRAME_ORN, FRAME_PAD, GameLayout } from './layout';
import { Profile } from './profiles';

/** Atölyenin sıcak ışığı: figürler bu tonla boyanır. */
export const WARM_TINT = 0xfff0dc;

/** Bir aşamanın kare sayfalarının doku anahtarı. */
const stagePrefix = (id: string, stage: number) => `anim_${id}_${stage}`;

/** Kare n'nin dokusu ve sayfadaki sırası. */
export const sheetFrame = (prefix: string, sheet: Sheet, n: number): [string, number] => [
  `${prefix}_${Math.floor(n / sheet.per)}`,
  n % sheet.per,
];

/** Kare sayfalarını yükleme kuyruğuna ekler (yüklüyse atlar). */
export function queueSheets(scene: Phaser.Scene, prefix: string, url: string, sheet: Sheet) {
  for (let k = 0; k < sheet.n; k++) {
    const key = `${prefix}_${k}`;
    if (!scene.textures.exists(key))
      scene.load.spritesheet(key, `${url}_${k}.webp`, { frameWidth: sheet.w, frameHeight: sheet.h, spacing: sheet.sp });
  }
}

/** Bir aşamanın bütün karelerini yükleme kuyruğuna ekler (yüklüyse atlar). */
export function queueStage(scene: Phaser.Scene, p: Profile, stage: number) {
  queueSheets(scene, stagePrefix(p.id, stage), `assets/anim/${p.id}/s${stage + 1}`, ANIM_ART[p.id].stages[stage].sheet);
}

/** Aşamanın bütün kare sayfaları yüklü mü. */
export function stageLoaded(scene: Phaser.Scene, p: Profile, stage: number) {
  const n = ANIM_ART[p.id].stages[stage].sheet.n;
  for (let k = 0; k < n; k++) if (!scene.textures.exists(`${stagePrefix(p.id, stage)}_${k}`)) return false;
  return true;
}

/** Gerekmeyen aşamaların dokularını bellekten atar. */
export function dropStages(scene: Phaser.Scene, p: Profile, keep: number[]) {
  for (const id of Object.keys(ANIM_ART)) {
    ANIM_ART[id].stages.forEach((art, s) => {
      if (id === p.id && keep.includes(s)) return;
      for (let k = 0; k < art.sheet.n; k++) {
        const key = `${stagePrefix(id, s)}_${k}`;
        if (scene.textures.exists(key)) scene.textures.remove(key);
      }
    });
  }
}

/** Kliplerin hızı (kare/saniye). */
const FPS = { idle: 5, crouch: 12, reach: 8, pet: 8, cast: 12 } as const;

/** Bir aşamanın karelerinin ekrandaki yeri ve ölçeği. */
export interface Placement {
  art: StageArt;
  /** Kaynak pikseli başına ekran pikseli. */
  s: number;
  /** Kırpma kutusunun ortası ve ayak hizasının ekrandaki yeri. */
  cx: number;
  feetY: number;
  flip: 1 | -1;
}

/** Ayakta duran cadının ekrandaki boyu (yerleşimin cadı ölçeğiyle çarpılır). */
const STAND_H = 860;
/** Cadının (asa ucu dahil) ekranın üstünden en az bu kadar aşağıda kalması (düğme sırası). */
const TOP_CLEAR = 96;

/**
 * Kareler, tahta ile ekran kenarı arasına sığacak biçimde yerleşir; cadının boyu
 * yerleşimin cadı ölçeğinden gelir, sığmazsa küçültülür.
 */
export function placeStage(profile: Profile, stage: number, L: GameLayout): Placement {
  const art = ANIM_ART[profile.id].stages[stage];
  const edge = FRAME_PAD + FRAME_ORN;
  const [a, b] = L.witchX < L.boardX ? [6, L.boardX - edge - 4] : [L.boardR + edge + 4, L.W - 6];
  const standH = art.witch[3] - art.witch[1];
  // Asanın tepesi de dahil cadı, üstteki menü düğmelerinin altında kalsın.
  const fitTop = (L.feetY - TOP_CLEAR) / (art.feet - art.witch[1]);
  const s = Math.min((STAND_H * L.witchScale) / standH, (b - a) / (art.crop[2] - art.crop[0]), fitTop);
  // Cadı her zaman tahtaya baksın. Çizimlerde cadı kedisine dönük durur (catSide: kedinin yanı),
  // tahta soldaysa sola, sağdaysa sağa bakması gerekir; gerekiyorsa kareler yatay çevrilir.
  const toBoard = L.witchX < L.boardX ? 1 : -1;
  return { art, s, cx: (a + b) / 2, feetY: L.feetY, flip: (toBoard * art.catSide) as 1 | -1 };
}

/** Kaynak pikselini ekran koordinatına çevirir. */
export function toScreen(P: Placement, x: number, y: number): [number, number] {
  const mid = (P.art.crop[0] + P.art.crop[2]) / 2;
  return [P.cx + (x - mid) * P.s * P.flip, P.feetY + (y - P.art.feet) * P.s];
}

/** Oynatılacak bir kare: klip, klipteki sırası ve ekranda kalma süresi. */
interface Step {
  clip: WitchClip;
  i: number;
  dur: number;
  /** Bu kare gösterilirken çalışacak iş (ör. dönüşümde aşama değişimi). */
  at?: () => void;
}

const steps = (clip: WitchClip, idx: number[], fps: number = FPS[clip]): Step[] => idx.map((i) => ({ clip, i, dur: 1 / fps }));
/** Klibin bu aşamadaki hızı: 24 fps video kareleri varsa onların hızı, yoksa varsayılan. */
const clipFps = (art: StageArt, clip: WitchClip) => art.fps[clip] ?? FPS[clip];
const range = (a: number, b: number) => {
  const r: number[] = [];
  for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) r.push(i);
  return r;
};

/**
 * Cadı. Her aşamada ortak tuvalde çizilmiş kliplerden oluşur (12 fps, varsa 24 fps video kareleri): ayakta
 * bekleme, iniş, uzanma, okşama ve büyü. Hareket yalnızca kare değişimiyle olur.
 */
export class Witch {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  stage: number;
  place: Placement;
  private readonly body: Phaser.GameObjects.Image;
  private readonly shadows: Phaser.GameObjects.Image[];
  private readonly tipGlow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Particles.ParticleEmitter;

  /** Oynayan dizi; boşsa ayakta bekleme döngüsü sürer. */
  private queue: Step[] = [];
  private stepT = 0;
  private onDone: (() => void) | null = null;
  private clip: WitchClip = 'idle';
  private idx = 0;
  private idleHold = 0;
  /** Okşama dizisinin uzunluğu ve geçen süre (kedinin örtüşmesi için). */
  private petLen = 0;
  private petT = -1;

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
    this.body = scene.add.image(0, 0, ...this.key()).setTint(WARM_TINT).setDepth(3);
    this.layout();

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

  /** Gösterilen karenin dokusu ve sayfadaki sırası. */
  private key(): [string, number] {
    const art = this.place.art;
    return sheetFrame(stagePrefix(this.profile.id, this.stage), art.sheet, art.clips[this.clip][this.idx]);
  }

  /** Gövdeyi ve gölgeleri aşamanın yerleşimine oturtur. */
  private layout() {
    const P = this.place;
    const { crop, ds, feet } = P.art;
    this.body
      .setTexture(...this.key())
      .setOrigin(0.5, (feet - crop[1]) / (crop[3] - crop[1]))
      .setPosition(P.cx, P.feetY)
      .setScale(P.s / ds)
      .setFlipX(P.flip < 0);
    const [x0, , x1] = P.art.witch;
    const [cx] = this.toScreen((x0 + x1) / 2, feet);
    const w = (x1 - x0) * P.s;
    this.shadows[0].setPosition(cx + 14 * P.flip, P.feetY - 2).setDisplaySize(w * 1.1, 40);
    this.shadows[1].setPosition(cx, P.feetY - 2).setDisplaySize(w * 0.75, 18);
  }

  /** Kaynak pikselini ekran koordinatına çevirir. */
  toScreen(x: number, y: number): [number, number] {
    return toScreen(this.place, x, y);
  }

  /** Kedinin, cadının hangi yanında oturduğu (ekranda; 1 sağ, -1 sol). */
  catSide(): 1 | -1 {
    return (this.place.art.catSide * this.place.flip) as 1 | -1;
  }

  /** Cadı bir dizi oynatıyor mu (ayakta bekleme dışında). */
  busy() {
    return this.queue.length > 0;
  }

  /**
   * Karelere çizili kedinin ne kadar görünmesi gerektiği (0..1). Okşama
   * başlarken ayrı oturan kedi bu kediye, biterken yeniden ayrı kediye geçer.
   */
  catCover() {
    if (this.petT < 0) return 0;
    const fade = 0.22;
    return Math.min(1, this.petT / fade, (this.petLen - this.petT) / fade);
  }

  private play(seq: Step[], onDone?: () => void) {
    this.queue = seq;
    this.stepT = 0;
    this.onDone = onDone ?? null;
    this.petT = -1;
    this.show(seq[0]);
  }

  private show(st: Step) {
    this.clip = st.clip;
    this.idx = st.i;
    st.at?.();
    this.body.setTexture(...this.key());
  }

  /** Kediyi okşar: çömelir, uzanır, `strokes` kez okşar, kalkar. */
  pet(strokes: number, onDone?: () => void) {
    const art = this.place.art;
    const at = (clip: WitchClip, idx: number[]) => steps(clip, idx, clipFps(art, clip));
    // Bağlantı kareleri ortak: çömelmenin sonu = uzanmanın başı, uzanmanın sonu = okşamanın başı ve sonu.
    const last = art.clips.crouch.length - 1;
    const reach = art.clips.reach.length - 1;
    const stroke = art.clips.pet.length - 1;
    const seq = [
      ...at('crouch', range(0, last)),
      ...at('reach', range(1, reach)),
      ...Array.from({ length: strokes }, () => at('pet', range(1, stroke))).flat(),
      ...at('reach', range(reach - 1, 0)),
      ...at('crouch', range(last - 1, 0)),
    ];
    this.play(seq, onDone);
    this.petLen = seq.reduce((a, s) => a + s.dur, 0);
    this.petT = 0;
  }

  /** Oynayan diziyi keser, ayakta duruşa döner. */
  stop() {
    this.queue = [];
    this.petT = -1;
    this.clip = 'idle';
    this.idx = 0;
    this.body.setTexture(...this.key());
    const done = this.onDone;
    this.onDone = null;
    done?.();
  }

  private update(dt: number) {
    if (this.petT >= 0) this.petT += dt;
    if (this.queue.length) {
      this.stepT += dt;
      while (this.queue.length && this.stepT >= this.queue[0].dur) {
        this.stepT -= this.queue[0].dur;
        this.queue.shift();
        if (this.queue.length) this.show(this.queue[0]);
      }
      if (!this.queue.length) {
        this.petT = -1;
        this.clip = 'idle';
        this.idx = 0;
        this.idleHold = 0.3 + Math.random() * 0.8;
        this.stepT = 0;
        this.body.setTexture(...this.key());
        const done = this.onDone;
        this.onDone = null;
        done?.();
      }
    } else {
      // Ayakta bekleme: nefes döngüsü, aralarda kısa duraklar
      this.stepT += dt;
      const n = this.place.art.clips.idle.length - 1; // son kare ilk kareyle aynı
      if (this.idx === 0 && this.stepT < this.idleHold) {
        // duraklama
      } else if (this.stepT >= 1 / clipFps(this.place.art, 'idle')) {
        this.stepT = 0;
        this.idx = (this.idx + 1) % n;
        if (this.idx === 0) this.idleHold = 0.3 + Math.random() * 0.9;
        this.body.setTexture(...this.key());
      }
    }
    const [tx, ty] = this.tip();
    this.tipGlow?.setPosition(tx, ty);
  }

  /** Asanın başının ekran koordinatı (gösterilen kareye göre). */
  tip(): [number, number] {
    const n = this.place.art.clips[this.clip][this.idx];
    const [x, y] = this.place.art.tips[n];
    return this.toScreen(x, y);
  }

  /** Büyü: cadı asasını kaldırıp indirir, asanın başı parlar, ışık tozu saçılır. */
  cast(strength = 1) {
    if (!this.busy()) this.play(steps('cast', range(1, 7)));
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

  /** Gösterilen karenin ışıklı silueti (dönüşüm ve yer değiştirme parıltısı). */
  private silhouette() {
    return this.scene.add
      .image(this.body.x, this.body.y, ...this.key())
      .setOrigin(this.body.originX, this.body.originY)
      .setScale(this.body.scaleX, this.body.scaleY)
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

  /** Işık patlaması: siluet parlar ve söner. */
  private flash(peak = 0.75) {
    const fl = this.silhouette();
    this.scene.tweens.add({ targets: fl, alpha: peak, duration: 160, yoyo: true, hold: 140, onComplete: () => fl.destroy() });
    const [x, y] = this.tip();
    this.aura.explode(26, x, y);
  }

  /**
   * Bir sonraki aşamaya dönüşüm: cadı asasını kaldırır, zirvede ışık patlar ve
   * yeni aşamanın cadısı asasını indirir.
   */
  transform(stage: number) {
    if (stage === this.stage) return;
    this.stop();
    const swap = () => {
      this.flash(0.9);
      this.stage = stage;
      this.place = placeStage(this.profile, stage, this.L);
      this.layout();
      this.sparkle(6);
    };
    this.play([
      ...steps('cast', range(1, 3)),
      { ...steps('cast', [4])[0], dur: 0.35, at: swap },
      ...steps('cast', range(5, 7)),
    ]);
  }

  /** Asasını kaldırıp ışığa dönüşerek kaybolur (yer değiştirmeden önce). */
  vanish(duration = 600) {
    this.stop();
    this.play(steps('cast', range(1, 4)));
    this.scene.time.delayedCall(300, () => {
      const fl = this.silhouette();
      this.scene.tweens.add({ targets: fl, alpha: 0.85, duration: duration * 0.4, ease: 'Sine.in' });
      this.scene.tweens.add({ targets: [this.body, this.tipGlow], alpha: 0, delay: duration * 0.2, duration: duration * 0.5 });
      this.scene.tweens.add({ targets: fl, alpha: 0, scaleY: fl.scaleY * 1.08, delay: duration * 0.4, duration: duration * 0.4 });
    });
    this.sparkle(5);
  }

  /** Işıktan belirip asasını indirerek yerine gelir (yer değiştirmeden sonra). */
  appear(duration = 700) {
    this.clip = 'cast';
    this.idx = 4;
    this.body.setTexture(...this.key()).setAlpha(0);
    const fl = this.silhouette().setAlpha(0.85);
    this.scene.tweens.add({ targets: this.body, alpha: 1, duration, ease: 'Sine.out' });
    this.scene.tweens.add({ targets: fl, alpha: 0, delay: duration * 0.3, duration: duration * 0.9, onComplete: () => fl.destroy() });
    this.scene.time.delayedCall(duration * 0.5, () => {
      if (!this.busy() && this.clip === 'cast') this.play(steps('cast', range(5, 7)));
    });
    this.sparkle(5);
  }
}
