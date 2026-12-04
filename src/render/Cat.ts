import Phaser from 'phaser';
import { BOARD_W, FRAME_ORN, FRAME_PAD, GameLayout, SIDE_W } from './layout';
import { Puppet, gridLines, smooth } from './Puppet';
import { Profile } from './profiles';
import { StageRig } from './rig';
import { WARM_TINT, Witch, catLayerKey, stageRig } from './Witch';

/** Arka planda yürüyen kedinin kürk renkleri (gövde, gölge tarafı, kenar ışığı). */
const FUR: Record<string, [number, number, number]> = {
  forest: [0xa45a26, 0x6a3510, 0xe09a56],
  moon: [0x1b151f, 0x0b080d, 0x6a5878],
  sun: [0xd8c49a, 0xa48c62, 0xfff0cc],
};

/** Gözlerin karanlıkta parlayan rengi. */
const EYE: Record<string, number> = { forest: 0xc8e060, moon: 0xd9c040, sun: 0xe8b040 };

/** Yürüyen kedinin zemindeki çizgisi (cadının ayaklarından biraz geride). */
const WALK_Y = 650;
const WALK_SPEED = 66;

type State = 'sit' | 'leave' | 'walk' | 'linger' | 'return' | 'rub';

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
 * döner, cadının eteklerinin arkasından çıkıp yanına oturur ve eteğine sürünür.
 * Cadı o sırada ona dönüp gülümser.
 */
export class Cat {
  private readonly scene: Phaser.Scene;
  private readonly profile: Profile;
  private readonly L: GameLayout;
  private readonly witch: Witch;
  private sitter: Sitter;
  private oldSitter: Sitter | null = null;
  private readonly sitShadow: Phaser.GameObjects.Image;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly walkShadow: Phaser.GameObjects.Image;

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
  /** Oturan kedinin cadıya doğru kayması ve eğilmesi. */
  private rub = 0;
  private nextGlance = 6;

  constructor(scene: Phaser.Scene, profile: Profile, stage: number, L: GameLayout, witch: Witch) {
    this.scene = scene;
    this.profile = profile;
    this.L = L;
    this.witch = witch;
    this.wait = 9 + Math.random() * 6;

    this.sitShadow = scene.add.image(0, 0, 'fx_shadow').setAlpha(0.6).setDepth(2);
    this.walkShadow = scene.add.image(0, WALK_Y - 1, 'fx_shadow').setAlpha(0).setDepth(2.5);
    this.g = scene.add.graphics().setDepth(2.6);
    this.sitter = this.makeSitter(stage);

    const tick = (_time: number, delta: number) => this.update(Math.min(delta, 50) / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    this.update(0);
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

  /** Cadı dönüşünce kedi de yeni aşamanın resmine geçer. */
  transform(stage: number) {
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

  /** Görünür olmayan bir yerdeyse kediyi hemen yanına oturtur (yer değiştirmede). */
  setVisible(on: boolean) {
    this.sitter.puppet.mesh.setVisible(on);
    this.g.setVisible(on);
    this.sitShadow.setVisible(on);
    this.walkShadow.setVisible(on);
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
    const toWitch = -this.witch.catSide();

    switch (this.state) {
      case 'sit':
        this.rub = Math.max(0, this.rub - dt * 2);
        // Ara sıra cadı kedisine bakıp gülümser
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
          this.x = this.L.witchX + this.witch.catSide() * 10;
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
          this.targetX = this.L.witchX + this.witch.catSide() * 10;
          this.dir = this.targetX > this.x ? 1 : -1;
          this.go('return');
        }
        break;
      case 'rub': {
        // Yürüyen kedi eteklerin arkasında kaybolur, resimdeki kedi yanında belirir ve sürünür
        this.walkAlpha = Math.max(0, this.walkAlpha - dt * 4);
        this.walking = Math.max(0, this.walking - dt * 3);
        mesh.setAlpha(Math.min(1, this.stateT / 0.5));
        const rubT = this.stateT - 0.5;
        this.rub = rubT > 0 && rubT < 3.4 ? 0.5 - 0.5 * Math.cos((rubT / 3.4) * Math.PI * 6) : Math.max(0, this.rub - dt * 2);
        if (this.stateT > 4.6) {
          this.wait = 16 + Math.random() * 14;
          this.go('sit');
          this.scene.time.delayedCall(800, () => this.witch.lookAtCat(false));
        }
        break;
      }
    }

    // Oturan kedi
    const slideIn = this.state === 'leave' ? Math.min(1, this.stateT / 0.6) : this.state === 'rub' ? 1 - Math.min(1, this.stateT / 0.5) : 0;
    const [hx, hy] = this.home();
    const sx = hx + toWitch * (slideIn * 26 + this.rub * 7) * this.witch.scale;
    mesh.setPosition(sx, hy).setRotation(toWitch * this.rub * 0.07);
    const sitVisible = mesh.alpha > 0.01;
    const w = (this.sitter.rig.cat[2] - this.sitter.rig.cat[0]) * this.witch.scale;
    this.sitShadow.setPosition(sx, hy - 2).setDisplaySize(w * 1.2, 16).setAlpha(0.6 * mesh.alpha).setVisible(sitVisible);
    const flip = this.witch.flip;
    const headAng = (Math.sin(t * 0.7) * 0.05 + Math.sin(t * 1.9) * 0.02) + toWitch * flip * this.rub * 0.12;
    const tailAmp = 0.35 + 0.5 * Math.max(0, Math.sin(t * 0.31)) + this.rub * 0.8;
    this.sitter.pose(t, headAng, tailAmp, Math.sin(t * 2.4));
    if (this.oldSitter) {
      const [ox, oy] = this.home(this.oldSitter.rig);
      this.oldSitter.puppet.mesh.setPosition(ox, oy);
      this.oldSitter.pose(t, headAng, tailAmp, Math.sin(t * 2.4));
    }

    // Arka planda yürüyen kedi
    this.phase += dt * (this.walking * 7.5);
    this.drawWalker();
  }

  private drawWalker() {
    const g = this.g;
    g.clear();
    const a = this.walkAlpha;
    this.walkShadow.setAlpha(0.45 * a).setPosition(this.x, WALK_Y - 1).setDisplaySize(96, 12);
    if (a <= 0.01) return;
    const [fur, shade, rim] = FUR[this.profile.id] ?? FUR.forest;
    const s = 78; // gövde boyu (piksel)
    const d = this.dir;
    const x0 = this.x;
    const y0 = WALK_Y;
    const ph = this.phase;
    const wk = this.walking;
    const P = (u: number, v: number): [number, number] => [x0 + u * s * d, y0 - v * s];
    const bob = Math.abs(Math.sin(ph)) * 0.018 * wk;
    const t = this.t;

    // Bacaklar: karşılıklı adımlar; uzaktakiler koyu
    const leg = (hipU: number, off: number, color: number, alpha: number) => {
      const swing = Math.sin(ph + off) * 0.13 * wk;
      const lift = Math.max(0, Math.cos(ph + off)) * 0.06 * wk;
      const [hx, hy] = P(hipU, 0.4 + bob);
      const [kx, ky] = P(hipU + swing * 0.5 + (hipU < 0 ? -0.04 : 0.02), 0.2 + lift);
      const [fx, fy] = P(hipU + swing, lift * 0.6);
      g.lineStyle(s * 0.075, color, alpha);
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(kx, ky);
      g.lineTo(fx, fy);
      g.strokePath();
      g.fillStyle(color, alpha).fillCircle(fx + d * s * 0.02, fy - s * 0.015, s * 0.045);
    };
    leg(0.3, Math.PI, shade, a);
    leg(-0.3, 0, shade, a);

    // Kuyruk: gövdenin arkasından yukarı kıvrılır, yürürken salınır
    const sway = Math.sin(t * 2.1) * 0.08 + Math.sin(ph * 0.5) * 0.05 * wk;
    const curve = new Phaser.Curves.CubicBezier(
      new Phaser.Math.Vector2(...P(-0.42, 0.5 + bob)),
      new Phaser.Math.Vector2(...P(-0.72, 0.52 + sway)),
      new Phaser.Math.Vector2(...P(-0.78 + sway, 0.95)),
      new Phaser.Math.Vector2(...P(-0.6 + sway * 1.5, 1.05 + sway * 0.3)),
    );
    const pts = curve.getPoints(18);
    pts.forEach((p, i) => {
      const r = s * (0.06 - 0.03 * (i / pts.length));
      g.fillStyle(fur, a).fillCircle(p.x, p.y, r);
    });

    // Gövde: sırtı kavisli, göğsü dolgun, karnı hafif sarkık yumuşak bir siluet
    const body = (pts: [number, number][]) =>
      new Phaser.Curves.Spline(pts.map(([u, v]) => new Phaser.Math.Vector2(...P(u, v + bob)))).getPoints(48);
    const outline = body([
      [0.5, 0.62], [0.3, 0.64], [0.0, 0.6], [-0.3, 0.63], [-0.47, 0.56], [-0.5, 0.42],
      [-0.4, 0.3], [-0.15, 0.27], [0.12, 0.27], [0.36, 0.3], [0.5, 0.42], [0.5, 0.62],
    ]);
    g.fillStyle(fur, a).fillPoints(outline, true);
    g.lineStyle(1.2, shade, a * 0.8).strokePoints(outline, true);
    // Sırttaki ışık, karındaki gölge
    g.fillStyle(rim, a * 0.28).fillPoints(
      body([[0.4, 0.6], [0.1, 0.6], [-0.2, 0.58], [-0.42, 0.53], [-0.2, 0.55], [0.1, 0.56], [0.4, 0.6]]),
      true,
    );
    g.fillStyle(shade, a * 0.45).fillPoints(body([[0.35, 0.32], [0.1, 0.28], [-0.2, 0.28], [-0.38, 0.32], [-0.1, 0.36], [0.2, 0.36], [0.35, 0.32]]), true);
    // Tekir çizgiler
    if (this.profile.id !== 'moon') {
      g.lineStyle(s * 0.03, shade, a * 0.55);
      for (const u of [-0.34, -0.2, -0.06, 0.08, 0.22]) {
        const [x1, y1] = P(u + 0.02, 0.6 + bob);
        const [x2, y2] = P(u - 0.03, 0.43 + bob);
        g.lineBetween(x1, y1, x2, y2);
      }
    }

    // Yakın bacaklar
    leg(0.32, 0, fur, a);
    leg(-0.28, Math.PI, fur, a);

    // Boyun ve baş; yürürken hafifçe iner kalkar, dururken etrafa bakar
    const look = (1 - wk) * Math.sin(t * 0.8) * 0.05;
    const nod = Math.sin(ph * 2) * 0.012 * wk;
    const [nkx, nky] = P(0.45, 0.6 + bob);
    const [hdx, hdy] = P(0.6 + look, 0.74 + bob + nod);
    g.lineStyle(s * 0.22, fur, a).lineBetween(nkx, nky, hdx, hdy);
    g.fillStyle(fur, a).fillEllipse(hdx, hdy, s * 0.3, s * 0.27);
    const [mzx, mzy] = P(0.71 + look, 0.7 + bob + nod);
    g.fillEllipse(mzx, mzy, s * 0.13, s * 0.1);
    g.fillStyle(rim, a * 0.25).fillEllipse(mzx, mzy + s * 0.02, s * 0.09, s * 0.05);
    g.fillStyle(shade, a * 0.9).fillCircle(mzx + d * s * 0.055, mzy - s * 0.005, s * 0.014);
    // Kulaklar
    const ear = (u: number) => {
      const [ax, ay] = P(0.6 + look + u - 0.06, 0.82 + bob + nod);
      const [bx2, by2] = P(0.6 + look + u, 1.0 + bob + nod);
      const [cx, cy] = P(0.6 + look + u + 0.06, 0.84 + bob + nod);
      g.fillStyle(fur, a).fillTriangle(ax, ay, bx2, by2, cx, cy);
      g.fillStyle(rim, a * 0.3).fillTriangle(ax, ay, bx2, by2, (ax + cx) / 2, (ay + cy) / 2);
    };
    ear(-0.07);
    ear(0.07);
    // Karanlıkta parlayan göz
    const [ex, ey] = P(0.69 + look, 0.77 + bob + nod);
    g.fillStyle(EYE[this.profile.id] ?? 0xd9c040, a * 0.95).fillCircle(ex, ey, s * 0.025);
  }
}
