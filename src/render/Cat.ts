import Phaser from 'phaser';
import { ANIM_ART } from './animArt';
import { BOARD_W, FRAME_ORN, FRAME_PAD, GameLayout, SIDE_W } from './layout';
import { Profile } from './profiles';
import { WARM_TINT, Witch, animKey, placeStage, toScreen } from './Witch';

/** Yürüme (0..3) ve eteğe sürünme (0..3) kareleri; yüz sağa bakar. */
export const catAnimKey = (p: Profile, kind: 'walk' | 'rub', i: number) => `cat${kind}_${p.id}_${i}`;

/** Okşama sırası: [kare, bekleme saniyesi]. Kareler kesme ile değişir (geçiş yok). */
const PET_SEQ: [number, number][] = [
  [1, 0.13], [2, 0.13], [3, 0.2], [4, 0.28], [5, 1.0], [6, 0.32], [7, 1.3], [6, 0.3],
  [5, 0.8], [6, 0.3], [7, 1.1], [4, 0.28], [3, 0.2], [2, 0.13], [1, 0.13],
];
const PET_TOTAL = PET_SEQ.reduce((a, [, d]) => a + d, 0);

/** Arka planda yürüyen kedinin zemin çizgisi (cadının ayaklarından biraz geride). */
const WALK_Y = 650;
const WALK_SPEED = 66;
/** Sürünme: yaklaşma kareleri, sonra başını eteğe sürtme kareleri sırayla. */
const RUB_IN = 0.9;
const RUB_STEP = 0.42;
const RUB_TIMES = 6;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type State = 'sit' | 'leave' | 'walk' | 'linger' | 'return' | 'rub' | 'settle' | 'pet';

/**
 * Cadının kedisi. Çoğu zaman cadının yanında oturur; ara sıra kalkıp oyun
 * tahtasının arkasından atölyenin öbür yanına yürür, orada biraz oyalanır,
 * döner, cadının eteğine sürünür ve yerine oturur. Cadı ara sıra çömelip
 * kedisinin başını ve sırtını okşar.
 */
export class Cat {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  private readonly witch: Witch;
  private sitter: Phaser.GameObjects.Image;
  private readonly sitShadow: Phaser.GameObjects.Image;
  /** Yürüyen ya da sürünen kedi (tek resim, karesi değişir). */
  private readonly mover: Phaser.GameObjects.Image;
  private readonly moveShadow: Phaser.GameObjects.Image;

  private state: State = 'sit';
  private stateT = 0;
  private t = Math.random() * 50;
  private wait: number;
  private nextPet: number;
  private pendingPet = false;
  /** Yürüyen kedinin konumu, yönü ve yürüdüğü yol (adım karesi için). */
  private x = 0;
  private y = WALK_Y;
  private dir: 1 | -1 = 1;
  private dist = 0;
  private targetX = 0;
  private lingerFor = 0;
  /** Yerine varış anı (oturma geçişi için); -1 henüz yolda. */
  private arrivedAt = -1;
  /** Dönüşümde yeni oturan kedinin belirmesi. */
  private sitFade = { v: 1 };

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout, witch: Witch) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.witch = witch;
    this.wait = 9 + Math.random() * 6;
    this.nextPet = this.t + 12 + Math.random() * 8;

    const CA = ANIM_ART[profile.id].cat;
    this.sitShadow = scene.add.image(0, 0, 'fx_shadow').setAlpha(0.6).setDepth(2);
    this.moveShadow = scene.add.image(0, 0, 'fx_shadow').setAlpha(0).setDepth(2.5);
    this.mover = scene.add
      .image(0, 0, catAnimKey(profile, 'walk', 0))
      .setOrigin(0.5, CA.ground / CA.size[1])
      .setTint(WARM_TINT)
      .setAlpha(0)
      .setDepth(2.6);
    this.sitter = this.makeSitter(stage);

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    this.update(0);
  }

  private makeSitter(stage: number) {
    const P = placeStage(this.profile, stage, this.L);
    const [x0, , x1, y1] = P.art.cat;
    const [x, y] = toScreen(P, (x0 + x1) / 2, y1);
    return this.scene.add
      .image(x, y, animKey(this.profile, stage, 'cat'))
      .setOrigin(0.5, 1)
      .setScale(P.s)
      .setFlipX(P.flip < 0)
      .setTint(WARM_TINT)
      .setDepth(3.2);
  }

  /** Oturan kedinin ekrandaki yeri (alt orta), boyu ve eni. */
  private home() {
    const P = this.witch.place;
    const [x0, y0, x1, y1] = P.art.cat;
    const [x, y] = this.witch.toScreen((x0 + x1) / 2, y1);
    return { x, y, w: (x1 - x0) * P.s, h: (y1 - y0) * P.s };
  }

  /** Yürüme/sürünme karelerinin ölçeği: kuyruk dahil boyu oturan kedinin boyuna yakın. */
  private moverScale() {
    return this.home().h / ANIM_ART[this.profile.id].cat.height;
  }

  /** Cadı dönüşünce kedi de yeni aşamanın resmine geçer. */
  transform(stage: number) {
    this.stopPet();
    const old = this.sitter;
    this.sitter = this.makeSitter(stage);
    this.sitFade.v = 0;
    this.scene.tweens.add({ targets: this.sitFade, v: 1, delay: 400, duration: 1200 });
    this.scene.tweens.add({ targets: old, alpha: 0, delay: 700, duration: 1000, onComplete: () => old.destroy() });
    if (this.state !== 'sit') {
      this.mover.setAlpha(0);
      this.go('sit');
    }
  }

  /** Okşamayı hemen bitirir (cadı yer değiştirmeden ya da dönüşmeden önce). */
  stopPet() {
    this.pendingPet = false;
    if (this.state !== 'pet') return;
    this.witch.showFrame(null);
    this.go('sit');
  }

  // ------------------------------------------------------------ davranış

  private go(state: State) {
    this.state = state;
    this.stateT = 0;
  }

  /** Atölyenin öbür yanında, tahtanın arkasından çıkınca durulacak yer. */
  private farPoint() {
    const L = this.L;
    const toRight = L.boardX + BOARD_W / 2 > L.witchX;
    const edge = FRAME_PAD + FRAME_ORN;
    if (toRight) {
      const a = L.boardR + edge + 40;
      const b = L.sideX - SIDE_W / 2 - 30;
      return b - a > 40 ? (a + b) / 2 : L.boardR + edge + 30;
    }
    const a = L.sideX + SIDE_W / 2 + 30;
    const b = L.boardX - edge - 40;
    return b - a > 40 ? (a + b) / 2 : L.boardX - edge - 30;
  }

  /** Cadının arkasında, yürüyen kedinin kaybolduğu/çıktığı yer. */
  private behindWitch() {
    const [x0, , x1] = this.witch.place.art.witch;
    return this.witch.toScreen((x0 + x1) / 2, 0)[0];
  }

  /** Eteğin kedi tarafındaki kenarı (ekranda). */
  private skirtX() {
    return this.witch.toScreen(this.witch.place.art.skirt, 0)[0];
  }

  private walkTo(x: number, dt: number) {
    const d = x - this.x;
    const step = Math.sign(d) * Math.min(Math.abs(d), WALK_SPEED * dt);
    this.x += step;
    this.dist += Math.abs(step);
    if (step !== 0) this.dir = step > 0 ? 1 : -1;
    return Math.abs(d) < 1;
  }

  private update(dt: number) {
    this.t += dt;
    this.stateT += dt;
    const T = this.stateT;
    const side = this.witch.catSide();
    const home = this.home();
    let sitAlpha = 1;
    let sitDx = 0;
    // Yürüyen/sürünen kedinin karesi ve görünürlüğü
    let kind: 'walk' | 'rub' = 'walk';
    let frame = Math.floor(this.dist / (home.w * 0.32)) % 4;
    let moveA = 0;
    let front = false;

    switch (this.state) {
      case 'sit':
        if (this.pendingPet && T > 0.7) {
          this.pendingPet = false;
          this.go('pet');
          break;
        }
        if (this.t > this.nextPet && T > 3) {
          this.nextPet = this.t + 24 + Math.random() * 16;
          this.go('pet');
          break;
        }
        if (T > this.wait) this.go('leave');
        break;

      case 'leave': {
        // Cadının arkasına süzülür, oradan yürüyen kedi çıkar
        const p = Math.min(1, T / 0.6);
        sitAlpha = 1 - p;
        sitDx = -side * p * 26 * this.witch.place.s;
        if (p >= 1) {
          this.x = this.behindWitch();
          this.y = WALK_Y;
          this.targetX = this.farPoint();
          this.go('walk');
        }
        break;
      }

      case 'walk':
      case 'return':
        sitAlpha = 0;
        moveA = Math.min(1, T / 0.35);
        if (this.walkTo(this.targetX, dt)) {
          if (this.state === 'walk') {
            this.lingerFor = 3 + Math.random() * 3;
            this.go('linger');
          } else this.go('rub');
        }
        break;

      case 'linger':
        sitAlpha = 0;
        moveA = 1;
        frame = 0;
        if (T > this.lingerFor) {
          this.targetX = this.behindWitch();
          this.go('return');
        }
        break;

      case 'rub': {
        // Cadının arkasından çıkıp eteğine yaklaşır, başını eteğe sürter
        sitAlpha = 0;
        kind = 'rub';
        front = true;
        const facing = -side as 1 | -1;
        this.dir = facing;
        const k = this.moverScale();
        const CA = ANIM_ART[this.profile.id].cat;
        const nose = this.skirtX() + facing * 6;
        const approach = (1 - smooth(0, RUB_IN, T)) * 46;
        let push = 0;
        if (T < RUB_IN) frame = T < RUB_IN / 2 ? 0 : 1;
        else {
          const n = Math.floor((T - RUB_IN) / RUB_STEP);
          frame = n % 2 === 0 ? 2 : 3;
          push = frame === 3 ? 3 : 0;
        }
        this.x = nose - facing * ((CA.nose - CA.size[0] / 2) * k + approach) + facing * push;
        this.y = home.y;
        moveA = Math.min(1, T / 0.3);
        if (T > RUB_IN + RUB_STEP * RUB_TIMES) {
          this.arrivedAt = -1;
          this.go('settle');
        }
        break;
      }

      case 'settle': {
        // Dönüp birkaç adımla yerine gider, oturur
        front = true;
        sitAlpha = 0;
        moveA = 1;
        if (this.arrivedAt < 0) {
          if (this.walkTo(home.x, dt)) this.arrivedAt = T;
        } else {
          const f = smooth(0, 0.35, T - this.arrivedAt);
          sitAlpha = f;
          moveA = 1 - f;
          frame = 0;
          if (f >= 1) {
            this.wait = 16 + Math.random() * 14;
            this.pendingPet = true;
            this.go('sit');
          }
        }
        break;
      }

      case 'pet': {
        // Cadı çömelir, kediye uzanır, başını ve sırtını okşar, kalkar. Kedi karelerin içindedir.
        sitAlpha = 0;
        let u = T;
        let k: number | null = null;
        for (const [fr, hold] of PET_SEQ) {
          if (u < hold) {
            k = fr;
            break;
          }
          u -= hold;
        }
        this.witch.showFrame(k);
        if (T >= PET_TOTAL) {
          this.witch.showFrame(null);
          this.wait = Math.max(this.wait, 10 + Math.random() * 8);
          this.go('sit');
          sitAlpha = 1;
        }
        break;
      }
    }

    // Oturan kedi: çok hafif nefes
    const breath = 1 + 0.006 * Math.sin(this.t * 2.4);
    const s = this.witch.place.s;
    this.sitter
      .setPosition(home.x + sitDx, home.y)
      .setScale(s, s * breath)
      .setAlpha(sitAlpha * this.sitFade.v);
    this.sitShadow
      .setPosition(home.x + sitDx, home.y - 2)
      .setDisplaySize(home.w * 1.2, 16)
      .setAlpha(0.6 * (this.state === 'pet' ? 1 : sitAlpha));

    // Yürüyen/sürünen kedi
    const k = this.moverScale();
    const CA = ANIM_ART[this.profile.id].cat;
    this.mover
      .setTexture(catAnimKey(this.profile, kind, frame))
      .setScale(k)
      .setFlipX(this.dir < 0)
      .setPosition(this.x, front ? (this.state === 'settle' ? home.y : this.y) : WALK_Y)
      .setDepth(front ? 3.25 : 2.6)
      .setAlpha(moveA);
    this.moveShadow
      .setPosition(this.mover.x, this.mover.y - 1)
      .setDisplaySize(CA.size[0] * k * 0.8, 12)
      .setAlpha(0.45 * moveA);
  }
}
