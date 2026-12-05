import Phaser from 'phaser';
import { ANIM_ART, CatArt, CatClip } from './animArt';
import { BOARD_W, FRAME_ORN, FRAME_PAD, GameLayout, SIDE_W } from './layout';
import { Profile } from './profiles';
import { WARM_TINT, Witch } from './Witch';

/** Kedi karelerinin dokuları (bütün kediler ortak tuvalde, yüz sağa bakar). */
export const catKey = (p: Profile, n: number) => `cat_${p.id}_${n}`;

export function queueCat(scene: Phaser.Scene, p: Profile) {
  const art = ANIM_ART[p.id].cat;
  for (let n = 0; n < art.count; n++) {
    const key = catKey(p, n);
    if (!scene.textures.exists(key)) scene.load.image(key, `assets/anim/${p.id}/c_${n}.webp`);
  }
}

/** Arka planda yürüyen kedinin zemin çizgisi (cadının ayaklarından biraz geride). */
const WALK_Y = 650;
/** Yürürken bir karede alınan yol, gövde boyunun oranı olarak; yürüyüş ~10 kare/sn. */
const STRIDE = 0.07;
const WALK_FPS = 10;
const FPS = { sit: 8, rise: 12, turn: 12, rub: 10 } as const;

type State = 'sit' | 'pet' | 'busy';

/** Sırayla yapılacak bir iş: süresi dolunca ya da `done` doğru dönünce biter. */
interface Act {
  run: (dt: number, t: number) => boolean;
}

/**
 * Cadının kedisi. Çoğu zaman cadının yanında oturur, kuyruğunu oynatır; ara
 * sıra kalkıp oyun tahtasının arkasından atölyenin öbür yanına yürür, orada
 * oturup biraz oyalanır, döner, cadının eteğine sürtünür ve yerine oturur.
 * Cadı ara sıra çömelip kedisini okşar; o sırada kedi cadının karelerindedir.
 */
export class Cat {
  private readonly profile: Profile;
  private readonly L: GameLayout;
  private readonly witch: Witch;
  private readonly art: CatArt;
  private readonly img: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;

  private state: State = 'sit';
  private stateT = 0;
  private t = Math.random() * 50;
  private wait: number;
  private nextPet: number;
  private pendingPet = false;
  /** Sırada bekleyen işler. */
  private acts: Act[] = [];
  private actT = 0;

  /** Gösterilen kare. */
  private clip: CatClip = 'sit';
  private idx = 0;
  private frameT = 0;
  private sitHold = 1;
  /** Kedinin ekrandaki yeri (kare tuvalinin referans noktası), yönü ve derinliği. */
  private x = 0;
  private y = 0;
  private dir: 1 | -1 = 1;
  private front = true;
  private dist = 0;
  private visible = 1;

  constructor(scene: Phaser.Scene, profile: Profile, _stage: number, L: GameLayout, witch: Witch) {
    this.profile = profile;
    this.L = L;
    this.witch = witch;
    this.art = ANIM_ART[profile.id].cat;
    this.wait = 9 + Math.random() * 6;
    this.nextPet = this.t + 10 + Math.random() * 8;

    const A = this.art;
    const refX = (A.sitBox[0] + A.sitBox[2]) / 2;
    this.shadow = scene.add.image(0, 0, 'fx_shadow').setAlpha(0.55).setDepth(2.5);
    this.img = scene.add
      .image(0, 0, catKey(profile, 0))
      .setOrigin((refX - A.crop[0]) / (A.crop[2] - A.crop[0]), (A.ground - A.crop[1]) / (A.crop[3] - A.crop[1]))
      .setTint(WARM_TINT)
      .setDepth(3.2);
    this.snapHome();

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    this.update(0);
  }

  // ------------------------------------------------------------ yerleşim

  /** Kedi karelerinin ekran ölçeği (kaynak pikseli başına). */
  private k() {
    return this.witch.place.s * this.witch.place.art.catScale;
  }

  /** Oturduğu yer: cadı karelerindeki kediyle örtüşen nokta ve yönü. */
  private home() {
    const P = this.witch.place;
    const a = P.art;
    const A = this.art;
    const refX = (A.sitBox[0] + A.sitBox[2]) / 2;
    const m = a.catMirror ? -1 : 1;
    const [x, y] = this.witch.toScreen(a.catOrigin[0] + m * refX * a.catScale, a.catOrigin[1] + A.ground * a.catScale);
    return { x, y, dir: (m * P.flip) as 1 | -1 };
  }

  private snapHome() {
    const h = this.home();
    this.x = h.x;
    this.y = h.y;
    this.dir = h.dir;
    this.front = true;
    this.clip = 'sit';
    this.idx = 0;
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

  /** Eteğe sürtünme yeri: kedi cadıya dönük, burnu eteğe değer. */
  private rubSpot() {
    const side = this.witch.catSide();
    const facing = -side as 1 | -1;
    const skirt = this.witch.toScreen(this.witch.place.art.skirt, 0)[0];
    const A = this.art;
    const refX = (A.sitBox[0] + A.sitBox[2]) / 2;
    return { x: skirt + facing * 8 - facing * (A.nose - refX) * this.k(), facing };
  }

  // ------------------------------------------------------------ işler

  private frames(clip: CatClip) {
    return this.art.clips[clip];
  }

  /** Bir klibi baştan sona (ya da verilen sırayla) bir kez oynatır. */
  private clipAct(clip: CatClip, order?: number[], fps = FPS[clip as keyof typeof FPS] ?? 12): Act {
    const seq = order ?? this.frames(clip).map((_, i) => i);
    return {
      run: (_dt, t) => {
        const i = Math.floor(t * fps);
        this.clip = clip;
        this.idx = seq[Math.min(i, seq.length - 1)];
        return i >= seq.length;
      },
    };
  }

  /** Yön değiştirir (gerekmiyorsa hemen biter). */
  private turnAct(to: () => 1 | -1): Act {
    let inner: Act | null = null;
    return {
      run: (dt, t) => {
        if (!inner) {
          if (to() === this.dir) return true;
          inner = this.clipAct('turn');
        }
        if (inner.run(dt, t)) {
          this.dir = -this.dir as 1 | -1;
          this.clip = 'walk';
          this.idx = 0;
          return true;
        }
        return false;
      },
    };
  }

  /**
   * Hedefe yürür. Arkaya giderken ilk adımlarda geri çekilir (tahtanın ve cadının
   * arkasına geçer); öne gelirken hedefe `settleFrom` piksel kala öne süzülür.
   */
  private walkAct(tx: () => number, ty: number, front: boolean, settleFrom = 140): Act {
    let y0 = 0;
    let went = 0;
    let started = false;
    return {
      run: (dt) => {
        const target = tx();
        if (!started) {
          started = true;
          y0 = this.y;
          if (!front) this.front = false;
        }
        const step = this.art.bodyW * this.k() * STRIDE;
        const d = target - this.x;
        const mv = Math.sign(d) * Math.min(Math.abs(d), step * WALK_FPS * dt);
        this.x += mv;
        went += Math.abs(mv);
        this.dist += Math.abs(mv);
        this.clip = 'walk';
        this.idx = Math.floor(this.dist / step) % this.frames('walk').length;
        const left = Math.abs(target - this.x);
        const f = front ? 1 - Math.min(1, left / settleFrom) : Math.min(1, went / 80);
        this.y = y0 + (ty - y0) * f;
        if (left < 1) {
          this.y = ty;
          if (front) this.front = true;
          this.idx = 0;
          return true;
        }
        return false;
      },
    };
  }

  private waitAct(sec: number, idle = false): Act {
    return {
      run: (dt, t) => {
        if (idle) this.sitIdle(dt);
        return t >= sec;
      },
    };
  }

  private doAct(fn: () => void): Act {
    return {
      run: () => {
        fn();
        return true;
      },
    };
  }

  /** Otururken kuyruk ve kulak oynatma, aralarda durur. */
  private sitIdle(dt: number) {
    this.clip = 'sit';
    this.frameT += dt;
    if (this.idx === 0 && this.frameT < this.sitHold) return;
    if (this.frameT >= 1 / FPS.sit) {
      this.frameT = 0;
      this.idx = (this.idx + 1) % this.frames('sit').length;
      if (this.idx === 0) this.sitHold = 1.2 + Math.random() * 3.5;
    }
  }

  /** Kalkıp tahtanın arkasından öbür yana gider, oyalanır, döner, sürtünür, oturur. */
  private stroll() {
    const far = this.farPoint();
    const back = () => (far > this.x ? 1 : -1) as 1 | -1;
    const sitDown = this.clipAct('rise', [4, 3, 2, 1, 0]);
    const rise = this.clipAct('rise');
    this.acts = [
      this.clipAct('rise'),
      this.turnAct(back),
      this.walkAct(() => far, WALK_Y, false),
      sitDown,
      this.waitAct(2.5 + Math.random() * 3, true),
      rise,
      this.turnAct(() => (this.rubSpot().x > this.x ? 1 : -1)),
      this.walkAct(() => this.rubSpot().x, this.home().y, true),
      this.turnAct(() => this.rubSpot().facing),
      this.clipAct('rub'),
      this.clipAct('rub'),
      this.turnAct(() => (Math.abs(this.home().x - this.x) < 2 ? this.dir : this.home().x > this.x ? 1 : -1)),
      this.walkAct(() => this.home().x, this.home().y, true, 1),
      this.turnAct(() => this.home().dir),
      this.clipAct('rise', [4, 3, 2, 1, 0]),
      this.doAct(() => {
        this.snapHome();
        this.wait = 16 + Math.random() * 14;
        this.pendingPet = true;
        this.go('sit');
      }),
    ];
    this.actT = 0;
    this.go('busy');
  }

  // ------------------------------------------------------------ dış

  /** Cadı dönüşünce kedi yerine oturur (yeni aşamanın yerleşimi kendiliğinden gelir). */
  transform(_stage: number) {
    this.stopPet();
    if (this.state !== 'sit') {
      this.acts = [];
      this.snapHome();
      this.go('sit');
    }
  }

  /** Okşamayı hemen bitirir (cadı yer değiştirmeden ya da dönüşmeden önce). */
  stopPet() {
    this.pendingPet = false;
    if (this.state !== 'pet') return;
    this.go('sit');
    this.witch.stop();
  }

  /** Test ve gösterim için: hemen bir hareket başlatır. */
  go(state: State | 'stroll' | 'petNow') {
    if (state === 'stroll') {
      this.stopPet();
      return this.stroll();
    }
    if (state === 'petNow') return this.startPet();
    this.state = state;
    this.stateT = 0;
  }

  private startPet() {
    this.acts = [];
    this.snapHome();
    this.state = 'pet';
    this.stateT = 0;
    this.witch.pet(2 + Math.floor(Math.random() * 2), () => {
      if (this.state !== 'pet') return;
      this.wait = Math.max(this.wait, 10 + Math.random() * 8);
      this.go('sit');
    });
  }

  private update(dt: number) {
    this.t += dt;
    this.stateT += dt;
    this.visible = 1;

    switch (this.state) {
      case 'sit': {
        this.sitIdle(dt);
        const T = this.stateT;
        if (this.witch.busy()) break;
        if ((this.pendingPet && T > 0.8) || (this.t > this.nextPet && T > 3)) {
          this.pendingPet = false;
          this.nextPet = this.t + 22 + Math.random() * 16;
          this.startPet();
          break;
        }
        if (T > this.wait) this.stroll();
        break;
      }
      case 'pet':
        // Kedi cadının karelerinde; ayrı kedi okşama başında ve sonunda örtüşerek geçer
        this.clip = 'sit';
        this.idx = 0;
        this.visible = 1 - this.witch.catCover();
        break;
      case 'busy':
        while (this.acts.length) {
          this.actT += dt;
          if (!this.acts[0].run(dt, this.actT)) break;
          this.acts.shift();
          this.actT = 0;
          dt = 0;
        }
        break;
    }

    if (this.state === 'sit') {
      // Cadı aşama değiştirince ya da yerleşim değişince yerinde kalsın
      const h = this.home();
      this.x = h.x;
      this.y = h.y;
      this.dir = h.dir;
    }
    const k = this.k();
    const A = this.art;
    this.img
      .setTexture(catKey(this.profile, A.clips[this.clip][this.idx]))
      .setScale(k / A.ds)
      .setFlipX(this.dir < 0)
      .setPosition(this.x, this.y)
      .setDepth(this.front ? 3.2 : 2.6)
      .setAlpha(this.visible);
    const sitting = this.clip === 'sit' || (this.clip === 'rise' && this.idx < 2);
    const w = (sitting ? A.sitBox[2] - A.sitBox[0] : A.bodyW * 0.8) * k;
    this.shadow
      .setPosition(this.x, this.y - 2)
      .setDisplaySize(w * 1.15, 14)
      .setDepth(this.front ? 2.5 : 2.4)
      .setAlpha(0.5 * this.visible);
  }
}
