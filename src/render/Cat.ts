import Phaser from 'phaser';
import { BOARD_W, FRAME_ORN, FRAME_PAD, GameLayout, SIDE_W } from './layout';
import { Puppet, gridLines, smooth } from './Puppet';
import { Profile } from './profiles';
import { CAT_ART } from './catArt';
import { StageRig } from './rig';
import { WARM_TINT, Witch, catLayerKey, stageRig } from './Witch';

export const catWalkKey = (p: Profile, i: number) => `catwalk_${p.id}_${i}`;
export const catRubKey = (p: Profile, i: number) => `catrub_${p.id}_${i}`;
export const petKey = (p: Profile, stage: number, i: number) => `pet_${p.id}_${stage}_${i}`;

/** Okşama sırası: [kare, bekleme saniyesi]. 0 uzanır, 1 başını okşar, 2 sırtını okşar. */
const PET_SEQ: [number, number][] = [
  [0, 0.9], [1, 1.5], [0, 0.45], [1, 1.3], [2, 2.1], [1, 1.0], [0, 0.7],
];
const PET_FADE = 0.24;

/** Yürüyen kedinin zemindeki çizgisi (cadının ayaklarından biraz geride). */
const WALK_Y = 650;
const WALK_SPEED = 66;

type State = 'sit' | 'leave' | 'walk' | 'linger' | 'return' | 'rub' | 'pet';

/** Oturan kedinin resmi; ızgarada bükülerek nefes alır, başını oynatır, kuyruğunu sallar. */
class Sitter {
  readonly puppet: Puppet;
  readonly rig: StageRig;
  private readonly headW: Float32Array;
  private readonly tailW: Float32Array;
  private readonly neck: [number, number];

  constructor(scene: Phaser.Scene, key: string, rig: StageRig) {
    this.rig = rig;
    const frame = scene.textures.getFrame(key);
    const w = frame.width;
    const h = frame.height;
    this.puppet = new Puppet(scene, key, gridLines(w, 10), gridLines(h, 12), WARM_TINT);
    const [hx, hy] = rig.head;
    this.neck = [hx, hy + h * 0.13];
    const [tx, ty] = rig.tailTip;
    const n = this.puppet.px.length;
    this.headW = new Float32Array(n);
    this.tailW = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const x = this.puppet.px[k];
      const y = this.puppet.py[k];
      this.headW[k] = 1 - smooth(this.neck[1] - 26, this.neck[1] + 10, y);
      this.tailW[k] = (1 - smooth(14, 58, Math.hypot(x - tx, y - ty))) * smooth(h * 0.7, h * 0.85, y);
    }
  }

  pose(t: number, headAng: number, tailAmp: number, breath: number) {
    const [nx, ny] = this.neck;
    const c = Math.cos(headAng);
    const s = Math.sin(headAng);
    const h = this.puppet.h;
    const tw = Math.sin(t * 2.2) * tailAmp;
    this.puppet.update((k, x, y, out) => {
      let X = x;
      let Y = y - (h - y) * 0.012 * breath;
      const hw = this.headW[k];
      if (hw > 0) {
        const dx = X - nx;
        const dy = Y - ny;
        X += (nx + dx * c - dy * s - X) * hw;
        Y += (ny + dx * s + dy * c - Y) * hw;
      }
      const tl = this.tailW[k];
      if (tl > 0) {
        X += tl * tw * 6;
        Y -= tl * Math.abs(tw) * 3;
      }
      out.x = X;
      out.y = Y;
    });
  }
}

/**
 * Cadının kedisi. Çoğu zaman cadının yanında oturur; ara sıra kalkıp oyun
 * tahtasının arkasından atölyenin öbür yanına yürür, orada biraz oyalanır,
 * döner ve cadının eteklerine sürünür. Cadı ara sıra çömelip kedisinin
 * başını ve sırtını okşar (her aşamanın kendi kareleriyle).
 */
export class Cat {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  private readonly witch: Witch;
  private sitter: Sitter;
  private oldSitter: Sitter | null = null;
  private readonly sitShadow: Phaser.GameObjects.Image;
  private readonly walkShadow: Phaser.GameObjects.Image;
  private readonly walkers: Phaser.GameObjects.Image[];
  private readonly rubs: Phaser.GameObjects.Image[];
  private pets: Phaser.GameObjects.Image[] = [];
  /** Okşama karelerinin ait olduğu aşama. */
  private petStage = 0;

  private state: State = 'sit';
  private stateT = 0;
  private t = Math.random() * 50;
  private wait: number;
  /** Yürüyen kedinin konumu ve yönü. */
  private x = 0;
  private dir: 1 | -1 = 1;
  private phase = 0;
  private walking = 0;
  private walkAlpha = 0;
  private targetX = 0;
  private lingerFor = 0;
  private nextGlance = 6;
  private nextPet = 0;
  /** Cadının ayakta duran hâlinin görünürlüğü (okşamada söner). */
  private standAlpha = 1;
  private pendingPet = false;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout, witch: Witch) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.witch = witch;
    this.wait = 9 + Math.random() * 6;
    this.nextPet = this.t + 14 + Math.random() * 10;

    this.sitShadow = scene.add.image(0, 0, 'fx_shadow').setAlpha(0.6).setDepth(2);
    this.walkShadow = scene.add.image(0, WALK_Y - 1, 'fx_shadow').setAlpha(0).setDepth(2.5);
    this.walkers = [0, 1].map((i) =>
      scene.add.image(0, WALK_Y, catWalkKey(profile, i)).setOrigin(0.5, 1).setDepth(2.6).setTint(WARM_TINT).setAlpha(0),
    );
    this.rubs = [0, 1].map((i) =>
      scene.add.image(0, 0, catRubKey(profile, i)).setOrigin(0.5, 1).setDepth(3.25).setTint(WARM_TINT).setAlpha(0),
    );
    this.makePets(stage);
    this.sitter = this.makeSitter(stage);

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    this.update(0);
  }

  /** Aşamanın okşama kareleri (cadının o aşamadaki hâliyle çizildi). */
  private makePets(stage: number) {
    this.pets.forEach((p) => p.destroy());
    this.petStage = stage;
    this.pets = [0, 1, 2].map((i) =>
      this.scene.add.image(0, 0, petKey(this.profile, stage, i)).setOrigin(0.5, 1).setDepth(3.1).setTint(WARM_TINT).setAlpha(0),
    );
  }

  private makeSitter(stage: number) {
    const s = new Sitter(this.scene, catLayerKey(this.profile, stage), stageRig(this.profile, stage));
    s.puppet.mesh.setDepth(3.2).setScale(this.witch.scale * this.witch.flip, this.witch.scale);
    return s;
  }

  /** Oturan kedinin ekrandaki yeri (alt orta noktası). */
  private home(rig = this.sitter.rig): [number, number] {
    const [x0, , x1, y1] = rig.cat;
    return this.witch.toScreen((x0 + x1) / 2, y1, rig);
  }

  /** Oturan kedinin ekrandaki boyu ve eni. */
  private sitSize(): [number, number] {
    const [x0, y0, x1, y1] = this.sitter.rig.cat;
    return [(x1 - x0) * this.witch.scale, (y1 - y0) * this.witch.scale];
  }

  /** Cadı dönüşünce kedi de yeni aşamanın resmine geçer. */
  transform(stage: number) {
    this.stopPet();
    this.makePets(stage);
    const old = this.sitter;
    this.oldSitter?.puppet.destroy();
    this.oldSitter = old;
    this.sitter = this.makeSitter(stage);
    const visible = old.puppet.mesh.alpha;
    this.sitter.puppet.mesh.setAlpha(0);
    this.scene.tweens.add({ targets: this.sitter.puppet.mesh, alpha: visible, delay: 400, duration: 1200 });
    this.scene.tweens.add({
      targets: old.puppet.mesh,
      alpha: 0,
      delay: 700,
      duration: 1000,
      onComplete: () => {
        old.puppet.destroy();
        if (this.oldSitter === old) this.oldSitter = null;
      },
    });
  }

  /** Okşamayı hemen bitirir (cadı yer değiştirmeden önce). */
  stopPet() {
    if (this.state !== 'pet' && this.standAlpha >= 1) return;
    this.pets.forEach((p) => p.setAlpha(0));
    this.standAlpha = 1;
    this.witch.setStanding(1);
    this.witch.setTipOverride(null);
    this.sitter.puppet.mesh.setAlpha(1);
    this.pendingPet = false;
    if (this.state === 'pet') this.go('sit');
  }

  /** Dönüşüm sürerken okşanmaz. */
  private canPet() {
    return !this.oldSitter && this.petStage === this.witch.stage;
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

  private update(dt: number) {
    this.t += dt;
    this.stateT += dt;
    const t = this.t;
    const mesh = this.sitter.puppet.mesh;
    const side = this.witch.catSide();
    let rubVis = 0;
    let rubPush = 0;

    switch (this.state) {
      case 'sit':
        if (this.pendingPet && this.stateT > 0.6 && this.canPet()) {
          this.pendingPet = false;
          this.go('pet');
          this.witch.lookAtCat(true);
          break;
        }
        // Ara sıra cadı kedisine bakıp gülümser, ya da çömelip onu okşar
        if (t > this.nextPet && this.canPet() && this.stateT > 3) {
          this.nextPet = t + 22 + Math.random() * 16;
          this.go('pet');
          this.witch.lookAtCat(true);
          break;
        }
        if (t > this.nextGlance) {
          this.nextGlance = t + 9 + Math.random() * 9;
          this.witch.lookAtCat(true);
          this.scene.time.delayedCall(2200, () => this.state === 'sit' && this.witch.lookAtCat(false));
        }
        if (this.stateT > this.wait) {
          this.go('leave');
          this.witch.lookAtCat(false);
        }
        break;
      case 'leave': {
        // Eteklerin arkasına süzülür, oradan yürüyen kedi çıkar
        const p = Math.min(1, this.stateT / 0.6);
        mesh.setAlpha(1 - p);
        if (p >= 1) {
          this.x = this.L.witchX + side * 10;
          this.targetX = this.farPoint();
          this.dir = this.targetX > this.x ? 1 : -1;
          this.go('walk');
        }
        break;
      }
      case 'walk':
      case 'return': {
        const d = this.targetX - this.x;
        const step = Math.sign(d) * Math.min(Math.abs(d), WALK_SPEED * dt);
        this.x += step;
        this.walking = Math.min(1, this.walking + dt * 3);
        this.walkAlpha = Math.min(1, this.walkAlpha + dt * 3);
        if (Math.abs(d) < 1) {
          if (this.state === 'walk') {
            this.lingerFor = 3 + Math.random() * 3;
            this.go('linger');
          } else {
            this.go('rub');
            this.witch.lookAtCat(true);
          }
        }
        break;
      }
      case 'linger':
        this.walking = Math.max(0, this.walking - dt * 3);
        if (this.stateT > this.lingerFor) {
          this.targetX = this.L.witchX + side * 10;
          this.dir = this.targetX > this.x ? 1 : -1;
          this.go('return');
        }
        break;
      case 'rub': {
        // Yürüyen kedi eteklerin arkasında kaybolur, cadının yanından çıkıp eteğine sürünür,
        // sonra yanına oturur.
        const T = this.stateT;
        this.walkAlpha = Math.max(0, this.walkAlpha - dt * 4);
        this.walking = Math.max(0, this.walking - dt * 3);
        rubVis = smooth(0.25, 0.7, T) * (1 - smooth(3.9, 4.5, T));
        rubPush = 0.5 - 0.5 * Math.cos(Math.max(0, T - 0.7) * Math.PI * 1.45);
        mesh.setAlpha(smooth(3.9, 4.5, T));
        if (T > 4.6) {
          this.wait = 16 + Math.random() * 14;
          this.go('sit');
          if (this.canPet()) this.pendingPet = true;
          else this.scene.time.delayedCall(1200, () => this.witch.lookAtCat(false));
        }
        break;
      }
      case 'pet':
        this.updatePet(dt);
        break;
    }

    // Oturan kedi
    const [hx, hy] = this.home();
    const slideIn = this.state === 'leave' ? Math.min(1, this.stateT / 0.6) : 0;
    const sx = hx - side * slideIn * 26 * this.witch.scale;
    mesh.setPosition(sx, hy);
    const [sw, sh] = this.sitSize();
    const shadowA = Math.max(mesh.alpha, rubVis);
    this.sitShadow.setPosition(sx, hy - 2).setDisplaySize(sw * 1.2, 16).setAlpha(0.6 * shadowA).setVisible(shadowA > 0.01);
    const flip = this.witch.flip;
    const headAng = Math.sin(t * 0.7) * 0.05 + Math.sin(t * 1.9) * 0.02;
    const tailAmp = 0.35 + 0.5 * Math.max(0, Math.sin(t * 0.31));
    this.sitter.pose(t, headAng * flip, tailAmp, Math.sin(t * 2.4));
    if (this.oldSitter) {
      const [ox, oy] = this.home(this.oldSitter.rig);
      this.oldSitter.puppet.mesh.setPosition(ox, oy);
      this.oldSitter.pose(t, headAng, tailAmp, Math.sin(t * 2.4));
    }

    this.drawRub(hx, hy, sw, sh, side, rubVis, rubPush);
    this.phase += dt * this.walking * 7.5;
    this.drawWalker(sh);
  }

  /** Eteğe sürünen kedi: kareler arasında yumuşak geçiş, başını eteğe doğru iter. */
  private drawRub(hx: number, hy: number, sw: number, sh: number, side: 1 | -1, vis: number, push: number) {
    const art = CAT_ART[this.profile.id];
    const n = this.rubs.length;
    // Kareler sırayla: her biri ~0.9 sn, aralarında 0.3 sn geçiş
    const u = Math.max(0, this.stateT - 0.7) / 0.9;
    const k = Math.floor(u) % n;
    const f = n > 1 ? smooth(0.65, 1, u - Math.floor(u)) : 0;
    this.rubs.forEach((img, i) => {
      if (vis <= 0.001) {
        img.setAlpha(0);
        return;
      }
      const [w, h] = art.rub;
      const s = (sh * 0.94) / h;
      // Kedi cadıya bakar; burnu oturan kedinin cadı tarafındaki kenarına gelir
      const toWitch = -side;
      const nose = hx + toWitch * (sw * 0.5 + 4 + push * 5 * this.witch.scale);
      const enter = (1 - smooth(0.25, 0.9, this.stateT)) * 30;
      img
        .setScale(s)
        .setFlipX(toWitch < 0)
        .setPosition(nose - toWitch * (w * s * 0.5 + enter), hy + 2)
        .setRotation(toWitch * push * 0.03);
      const a = i === k ? 1 - f : i === (k + 1) % n ? f : 0;
      img.setAlpha(vis * (n > 1 ? a : 1));
    });
  }

  /** Arka planda yürüyen kedi: iki adım karesi, hafif inip kalkma. */
  private drawWalker(sitH: number) {
    const art = CAT_ART[this.profile.id];
    const a = this.walkAlpha;
    const s = (sitH * 0.98) / art.walk[1];
    this.walkShadow.setAlpha(0.45 * a).setPosition(this.x, WALK_Y - 1).setDisplaySize(art.walk[0] * s * 0.9, 12);
    const step = Math.floor(this.phase / 1.6) % 2;
    const bob = this.walking * Math.abs(Math.sin(this.phase * (Math.PI / 1.6))) * 1.2;
    this.walkers.forEach((img, i) => {
      img
        .setScale(s)
        .setFlipX(this.dir < 0)
        .setPosition(this.x, WALK_Y - bob)
        .setAlpha(a > 0.01 && i === (this.walking > 0.3 ? step : 0) ? a : 0);
    });
  }

  // ------------------------------------------------------------ okşama

  /** Okşama karelerinin ekrandaki ölçeği ve yeri: kareler kediyi oturan kedinin üstüne oturtur. */
  private petPlace() {
    const pa = CAT_ART[this.profile.id].pet[this.petStage];
    const [hx, hy] = this.home();
    const [, sh] = this.sitSize();
    const [cx0, cy0, cx1, cy1] = pa.cat;
    const [W, H] = pa.size;
    const side = this.witch.catSide();
    const catMid = (cx0 + cx1) / 2;
    // Kedi, oturan kedinin boyunda ve yerinde; çömelmiş cadı tahta ile ekran kenarı
    // arasına sığmıyorsa sahne kaydırılır, gerekirse küçültülür.
    const L = this.L;
    const edge = FRAME_PAD + FRAME_ORN;
    const [a, b] = L.witchX < L.boardX ? [6, L.boardX - edge - 4] : [L.boardR + edge + 4, L.W - 6];
    const s = Math.min(sh / (cy1 - cy0), (b - a) / W);
    let ox = hx;
    const left = Math.min(ox - catMid * s * side, ox + (W - catMid) * s * side);
    if (left < a) ox += a - left;
    else if (left + W * s > b) ox -= left + W * s - b;
    const cx = ox + (W / 2 - catMid) * s * side;
    const by = hy + (H - cy1) * s;
    const toScreen = (x: number, y: number): [number, number] => [ox + (x - catMid) * s * side, by - (H - y) * s];
    return { s, cx, by, side, toScreen };
  }


  private updatePet(dt: number) {
    const T = this.stateT;
    const total = PET_SEQ.reduce((a, [, d]) => a + d, 0) + PET_FADE * (PET_SEQ.length - 1);
    const IN = 0.55;
    // Ayakta duran cadı ve oturan kedi söner, çömelmiş cadı belirir (ve sonunda tersi)
    const stand = 1 - smooth(0, IN, T) + smooth(IN + total, IN * 2 + total, T);
    this.standAlpha = stand;
    this.witch.setStanding(stand);
    this.sitter.puppet.mesh.setAlpha(stand);

    // Sıradaki karelerin görünürlüğü
    const alphas = [0, 0, 0];
    let u = T - IN;
    if (u < 0) alphas[PET_SEQ[0][0]] = 1;
    else {
      for (let i = 0; i < PET_SEQ.length; i++) {
        const [fr, hold] = PET_SEQ[i];
        if (u <= hold || i === PET_SEQ.length - 1) {
          alphas[fr] = 1;
          break;
        }
        u -= hold;
        if (u < PET_FADE) {
          const f = smooth(0, 1, u / PET_FADE);
          alphas[fr] += 1 - f;
          alphas[PET_SEQ[i + 1][0]] += f;
          break;
        }
        u -= PET_FADE;
      }
    }
    const vis = 1 - stand;
    const { s, cx, by, side, toScreen } = this.petPlace();
    const breath = 1 + 0.006 * Math.sin(this.t * 1.75);
    this.pets.forEach((img, i) => {
      img
        .setScale(s, s * breath)
        .setFlipX(side < 0)
        .setPosition(cx, by)
        .setAlpha(vis * alphas[i]);
    });
    const tips = CAT_ART[this.profile.id].pet[this.petStage].tips;
    let tx = 0;
    let ty = 0;
    alphas.forEach((a, i) => {
      tx += tips[i][0] * a;
      ty += tips[i][1] * a;
    });
    this.witch.setTipOverride(vis > 0.5 ? toScreen(tx, ty) : null);
    if (Math.floor((T - dt) / 3) !== Math.floor(T / 3)) this.witch.lookAtCat(true);

    if (T > IN * 2 + total) {
      this.pets.forEach((img) => img.setAlpha(0));
      this.witch.setStanding(1);
      this.witch.setTipOverride(null);
      this.standAlpha = 1;
      this.sitter.puppet.mesh.setAlpha(1);
      this.wait = Math.max(this.wait, 10 + Math.random() * 8);
      this.go('sit');
      this.scene.time.delayedCall(600, () => this.witch.lookAtCat(false));
    }
  }
}
