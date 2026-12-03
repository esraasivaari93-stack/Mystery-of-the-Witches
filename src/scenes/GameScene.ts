import Phaser from 'phaser';
import { CONFIG, STAGE_LEVELS, TOTAL_ROWS, stageForLevel } from '../core/config';
import { Game } from '../core/Game';
import { ClearedGem, Gem, GameEvent, NORMAL_GEMS } from '../core/types';
import {
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  FONT,
  FRAME_PAD,
  HEIGHT,
  HUD_X,
  INK,
  WIDTH,
  colX,
  rowY,
} from '../render/layout';
import { Portrait } from '../render/Portrait';
import {
  Profile,
  backgroundKey,
  loadBackdrop,
  gemStyle,
  gemTextureKey,
  getProfile,
  loadBest,
  loadProfileId,
  saveBest,
} from '../render/profiles';
import { sfx } from '../render/Sfx';
import { Dialog, coverImage, goTo, makeButton, showDialog } from '../render/ui';

const GEM_SIZE = CELL * 0.94;
const DAS_DELAY = 170;
const DAS_REPEAT = 50;
const SWIPE_STEP = 36;
/** Büyünün asadan taşa uçuş süresi (ms). */
const BOLT_MS = 250;
const MAX_BOLTS = 8;
const STAGE_NAMES = ['Yaşlı Cadı', 'Bilge Cadı', 'Genç Cadı', 'Kudretli Cadı'];

interface CollapseAnim {
  fromR: number;
  toR: number;
  start: number;
}

interface GemFx {
  shards: Phaser.GameObjects.Particles.ParticleEmitter;
  cloud: Phaser.GameObjects.Particles.ParticleEmitter;
  sparks: Phaser.GameObjects.Particles.ParticleEmitter;
}

export class GameScene extends Phaser.Scene {
  private core!: Game;
  private profile!: Profile;
  private portrait!: Portrait;
  private layer!: Phaser.GameObjects.Container;
  private cells: Phaser.GameObjects.Image[][] = [];
  private pieceImgs: Phaser.GameObjects.Image[] = [];
  private nextImgs: Phaser.GameObjects.Image[] = [];
  private fx = new Map<Gem, GemFx>();

  private collapse = new Map<number, CollapseAnim>();
  private squash = new Map<number, number>();
  private landSoundPlayed = false;

  private texts!: Record<'score' | 'best' | 'level' | 'stage' | 'progress' | 'stats', Phaser.GameObjects.Text>;
  private progressBar!: Phaser.GameObjects.Rectangle;
  /** Açık iletişim kutusu (duraklatma, onay, oyun sonu); açıkken oyun durur. */
  private dialog: Dialog | null = null;

  private keys!: Record<'left' | 'right' | 'down', Phaser.Input.Keyboard.Key>;
  private dasDir = 0;
  private dasTimer = 0;
  private paused = false;
  private best = 0;
  private touch = { active: false, startX: 0, startY: 0, lastX: 0, time: 0, moved: false };

  constructor() {
    super('Game');
  }

  create() {
    this.profile = getProfile(this.registry.get('profile') ?? loadProfileId());
    // Test kolaylığı: adrese ?seviye=7 eklenirse oyun o seviyeden başlar.
    const startLevel = Math.max(1, Number(new URLSearchParams(location.search).get('seviye')) || 1);
    this.core = new Game({ startLevel });
    this.best = loadBest(this.profile);
    this.collapse.clear();
    this.squash.clear();
    this.fx.clear();
    this.paused = false;
    this.dialog = null;
    this.registry.set('transitioning', false);

    const backdrop = this.registry.get('backdrop') ?? loadBackdrop(this.profile);
    coverImage(this, backgroundKey(this.profile, backdrop));
    // Oyun alanı öne çıksın diye arka planı hafifçe karart
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.3);

    this.portrait = new Portrait(this, this.profile, stageForLevel(this.core.level));
    this.buildBoard();
    this.buildHud();
    this.buildMenuButtons();
    this.setupInput();

    this.time.addEvent({ delay: 650, loop: true, callback: () => this.glint() });
    this.cameras.main.fadeIn(450, 0, 0, 0);
  }

  // ------------------------------------------------------------ kurulum

  private buildBoard() {
    this.add.image(BOARD_X, BOARD_Y, 'cabinet_back').setOrigin(0).setDisplaySize(BOARD_W, BOARD_H);

    this.layer = this.add.container(0, 0);
    const maskShape = this.make.graphics({}, false).fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    this.layer.setMask(maskShape.createGeometryMask());

    const key0 = gemTextureKey(this.profile, Gem.Amethyst);
    this.cells = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      const row: Phaser.GameObjects.Image[] = [];
      for (let c = 0; c < CONFIG.cols; c++) {
        const img = this.add.image(colX(c), rowY(r), key0).setVisible(false);
        this.layer.add(img);
        row.push(img);
      }
      this.cells.push(row);
    }
    this.pieceImgs = [0, 1, 2].map(() => {
      const img = this.add.image(0, 0, key0);
      this.layer.add(img);
      return img;
    });

    for (const gem of [...NORMAL_GEMS, Gem.WitchEye]) {
      const tint = gemStyle(this.profile, gem).particle;
      const shards = this.add.particles(0, 0, 'fx_shard', {
        emitting: false,
        speed: { min: 70, max: 260 },
        angle: { min: 0, max: 360 },
        gravityY: 650,
        lifespan: { min: 450, max: 850 },
        scale: { start: 0.9, end: 0.3 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        tint,
      });
      // Taşın renginde kabaran toz bulutu
      const cloud = this.add.particles(0, 0, 'fx_smoke', {
        emitting: false,
        speed: { min: 12, max: 75 },
        angle: { min: 0, max: 360 },
        gravityY: -22,
        lifespan: { min: 900, max: 1600 },
        scale: { start: 0.3, end: 1.35 },
        alpha: { start: 0.85, end: 0 },
        rotate: { min: 0, max: 360 },
        tint,
      });
      const sparks = this.add.particles(0, 0, 'fx_dust', {
        emitting: false,
        speed: { min: 30, max: 140 },
        lifespan: { min: 300, max: 700 },
        scale: { start: 0.35, end: 0 },
        alpha: { start: 1, end: 0 },
        tint,
        blendMode: Phaser.BlendModes.ADD,
      });
      this.layer.add([shards, cloud, sparks]);
      this.fx.set(gem, { shards, cloud, sparks });
    }

    this.add.image(BOARD_X, BOARD_Y, 'cabinet_glass').setOrigin(0).setDisplaySize(BOARD_W, BOARD_H);
    this.add
      .image(BOARD_X - FRAME_PAD, BOARD_Y - FRAME_PAD, 'cabinet_frame')
      .setOrigin(0)
      .setDisplaySize(BOARD_W + FRAME_PAD * 2, BOARD_H + FRAME_PAD * 2);
  }

  private buildHud() {
    const label = (y: number, s: string) =>
      this.add.text(HUD_X, y, s, { fontFamily: FONT, fontSize: '16px', color: '#6b4422', fontStyle: 'italic' }).setOrigin(0.5);
    const value = (y: number, size: number) =>
      this.add.text(HUD_X, y, '0', { fontFamily: FONT, fontSize: `${size}px`, color: INK }).setOrigin(0.5);

    // Sıradaki parça tepsisi
    this.add.image(HUD_X, 150, 'parchment_next');
    label(48, 'Sıradaki');
    const tray = this.add.graphics();
    tray.fillStyle(0x3a2412, 0.88).fillRoundedRect(HUD_X - 40, 66, 80, 168, 10);
    tray.lineStyle(2, 0x9c7038, 0.9).strokeRoundedRect(HUD_X - 40, 66, 80, 168, 10);
    this.nextImgs = [0, 1, 2].map((i) =>
      this.add.image(HUD_X, 96 + i * 54, gemTextureKey(this.profile, Gem.Amethyst)).setDisplaySize(50, 50),
    );

    // Puan
    this.add.image(HUD_X, 385, 'parchment_small');
    label(315, 'Puan');
    const score = value(352, 38);
    label(398, 'En iyi');
    const best = value(428, 22);

    // Seviye ve cadının aşaması
    this.add.image(HUD_X, 597, 'parchment_small');
    label(522, 'Seviye');
    const level = value(552, 28);
    const stage = this.add
      .text(HUD_X, 590, '', { fontFamily: FONT, fontSize: '17px', color: '#4a2a10', fontStyle: 'italic' })
      .setOrigin(0.5);
    this.add.rectangle(HUD_X, 615, 180, 8, 0x3a2412, 0.35).setStrokeStyle(1, 0x6b4422, 0.6);
    this.progressBar = this.add.rectangle(HUD_X - 90, 615, 0, 8, this.profile.magic, 0.95).setOrigin(0, 0.5);
    const progress = this.add.text(HUD_X, 633, '', { fontFamily: FONT, fontSize: '13px', color: '#6b4422' }).setOrigin(0.5);
    const stats = this.add.text(HUD_X, 660, '', { fontFamily: FONT, fontSize: '14px', color: INK }).setOrigin(0.5);

    this.texts = { score, best, level, stage, progress, stats };
  }

  /** Sağ üstte oyun içi butonlar. */
  private buildMenuButtons() {
    const x = 1203;
    const o = { w: 140, h: 44, size: 16, depth: 60 };
    makeButton(this, x, 52, 'Duraklat', () => this.openPause(), o);
    makeButton(this, x, 106, 'Yeniden Başla', () => this.confirmRestart(), o);
    makeButton(this, x, 160, 'Ana Menü', () => this.confirmMenu(), o);
  }

  private openDialog(title: string, body: string, buttons: Parameters<typeof showDialog>[3]) {
    this.paused = true;
    this.core.setSoftDrop(false);
    this.dialog = showDialog(this, title, body, buttons);
  }

  private resume() {
    this.dialog = null;
    if (this.core.phase !== 'gameOver') this.paused = false;
  }

  private openPause() {
    if (this.dialog || this.core.phase === 'gameOver') return;
    this.openDialog('Duraklatıldı', 'Cadın seni bekliyor.', [
      { label: 'Devam', primary: true, keys: ['Enter', 'KeyP', 'Escape', 'Space'], onClick: () => this.resume() },
      { label: 'Yeniden Başla', keys: ['KeyR'], onClick: () => this.restart() },
      { label: 'Ana Menü', keys: ['KeyM'], onClick: () => this.toMenu() },
    ]);
  }

  private confirmRestart() {
    if (this.dialog) return;
    if (this.core.phase === 'gameOver') return this.restart();
    this.openDialog('Yeniden başlatılsın mı?', 'Bu oyundaki puanın kaybolacak.', [
      { label: 'Yeniden Başla', primary: true, keys: ['Enter'], onClick: () => this.restart() },
      { label: 'Vazgeç', keys: ['Escape'], onClick: () => this.resume() },
    ]);
  }

  private confirmMenu() {
    if (this.dialog) return;
    if (this.core.phase === 'gameOver') return this.toMenu();
    this.openDialog('Ana menüye dönülsün mü?', 'Bu oyundaki puanın kaybolacak.', [
      { label: 'Ana Menü', primary: true, keys: ['Enter'], onClick: () => this.toMenu() },
      { label: 'Vazgeç', keys: ['Escape'], onClick: () => this.resume() },
    ]);
  }

  private restart() {
    this.dialog = null;
    this.scene.restart();
  }

  private setupInput() {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = { left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), down: kb.addKey(K.DOWN) };
    kb.addCapture([K.UP, K.SPACE]);
    const onKey = (e: KeyboardEvent) => this.onKeyDown(e);
    kb.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      sfx.unlock();
      // Buton ya da iletişim kutusu üzerindeki dokunuşlar oyunu yönetmez.
      if (over.length > 0 || this.dialog) {
        this.touch.active = false;
        return;
      }
      this.touch = { active: true, startX: p.x, startY: p.y, lastX: p.x, time: p.downTime, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const t = this.touch;
      if (!t.active || this.paused) return;
      let dx = p.x - t.lastX;
      while (Math.abs(dx) >= SWIPE_STEP) {
        const dir = dx > 0 ? 1 : -1;
        this.core.move(dir);
        t.lastX += dir * SWIPE_STEP;
        dx = p.x - t.lastX;
        t.moved = true;
      }
      if (!t.moved && p.y - t.startY > 50) this.core.setSoftDrop(true);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const t = this.touch;
      if (!t.active) return;
      t.active = false;
      this.core.setSoftDrop(false);
      if (this.paused || this.core.phase === 'gameOver') return;
      const dx = p.x - t.startX;
      const dy = p.y - t.startY;
      const dt = p.upTime - t.time;
      if (!t.moved && Math.abs(dx) < 20 && Math.abs(dy) < 20) this.core.rotate();
      else if (!t.moved && dy > 80 && dt < 280) this.core.hardDrop();
    });
  }

  // ------------------------------------------------------------ döngü

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50);
    this.handleHeldKeys(dt);
    if (!this.paused) this.core.update(dt);
    for (const e of this.core.drainEvents()) this.onEvent(e, time);
    this.draw(time);
  }

  /** Tekil eylemler olayla işlenir; tek karede basılıp bırakılan tuşlar da kaçmaz. */
  private onKeyDown(e: KeyboardEvent) {
    sfx.unlock();
    // İletişim kutusu açıkken tuşları o yönetir; basılı tutma tekrarlarını DAS yönetir.
    if (this.dialog || this.paused || this.core.phase === 'gameOver' || e.repeat) return;
    switch (e.code) {
      case 'KeyP':
      case 'Escape':
        this.openPause();
        return;
      case 'KeyR':
        this.confirmRestart();
        return;
      case 'KeyM':
        this.confirmMenu();
        return;
      case 'ArrowLeft':
      case 'ArrowRight': {
        if (e.repeat) return;
        const dir = e.code === 'ArrowLeft' ? -1 : 1;
        this.core.move(dir);
        this.dasDir = dir;
        this.dasTimer = DAS_DELAY;
        break;
      }
      case 'ArrowUp':
      case 'KeyX':
      case 'KeyZ':
        if (!e.repeat) this.core.rotate();
        break;
      case 'Space':
        if (!e.repeat) this.core.hardDrop();
        break;
      case 'KeyL':
        // Yalnızca geliştirme sürümünde: aşama geçişlerini denemek için seviye atla.
        if (import.meta.env.DEV) this.core.debugLevelUp();
        break;
    }
  }

  /** Basılı tutulan yön tuşu için otomatik tekrar (DAS) ve yumuşak düşüş. */
  private handleHeldKeys(dt: number) {
    if (this.paused || this.core.phase === 'gameOver') return;
    const k = this.keys;
    const held = this.dasDir === -1 ? k.left.isDown : this.dasDir === 1 ? k.right.isDown : false;
    if (!held) {
      this.dasDir = k.left.isDown && !k.right.isDown ? -1 : k.right.isDown && !k.left.isDown ? 1 : 0;
      this.dasTimer = DAS_DELAY;
    } else {
      this.dasTimer -= dt;
      while (this.dasTimer <= 0) {
        this.core.move(this.dasDir as -1 | 1);
        this.dasTimer += DAS_REPEAT;
      }
    }
    if (!this.touch.active) this.core.setSoftDrop(k.down.isDown);
  }

  private toMenu() {
    this.dialog = null;
    goTo(this, 'Title', 350);
  }

  // ------------------------------------------------------------ olaylar

  private onEvent(e: GameEvent, now: number) {
    switch (e.type) {
      case 'spawn':
        this.landSoundPlayed = false;
        break;
      case 'move':
      case 'rotate':
        sfx.tick();
        break;
      case 'land': {
        const p = this.core.piece;
        sfx.land(p ? p.gems[2] : null, 0.6);
        this.landSoundPlayed = true;
        break;
      }
      case 'lock': {
        for (const g of e.cells) this.squash.set(g.r * CONFIG.cols + g.c, now);
        if (!this.landSoundPlayed) {
          const bottom = e.cells[e.cells.length - 1];
          sfx.land(bottom.gem, 1);
          this.cameras.main.shake(70, 0.0025);
          this.fx.get(bottom.gem)?.cloud.explode(3, colX(bottom.c), rowY(bottom.r) + CELL * 0.4);
        }
        break;
      }
      case 'clear':
        this.castSpell(e.gems, e.chain, e.points, e.witchEye);
        break;
      case 'collapse':
        for (const m of e.moves) this.collapse.set(m.toR * CONFIG.cols + m.c, { fromR: m.fromR, toR: m.toR, start: now });
        break;
      case 'levelUp':
        this.onLevelUp(e.level);
        break;
      case 'gameOver':
        this.onGameOver();
        break;
    }
  }

  private onLevelUp(level: number) {
    sfx.magic();
    const stage = stageForLevel(level);
    if (stage > this.portrait.stage) {
      this.portrait.transform(stage);
      this.floatText(BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 - 30, STAGE_NAMES[stage], 40, this.profile.accent, 2200);
      this.floatText(BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 + 14, 'Cadın güç kazandı', 20, '#f1dfb8', 2200);
    } else {
      this.floatText(BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2, `Seviye ${level}`, 44, '#ffe2a8');
    }
  }

  /**
   * Cadı asasını kaldırır, ışık asanın ucundan taşlara uçar; ulaştığı taş
   * kendi renginde bir toz bulutuyla patlar.
   */
  private castSpell(gems: ClearedGem[], chain: number, points: number, witchEye: boolean) {
    const magic = this.profile.magic;
    const [tx, ty] = this.portrait.tip();
    this.portrait.cast(Math.min(1 + (chain - 1) * 0.5 + (witchEye ? 1 : 0), 3));
    if (witchEye) sfx.magic();

    // Patlayana kadar taşlar yerinde görünsün (çekirdek onları çoktan sildi).
    const imgs = gems.map((g) => {
      const img = this.add.image(colX(g.c), rowY(g.r), gemTextureKey(this.profile, g.gem)).setDisplaySize(GEM_SIZE, GEM_SIZE);
      this.layer.add(img);
      return img;
    });

    // Her büyü topu bir grup taşa gider.
    const boltCount = Math.min(gems.length, MAX_BOLTS);
    const groups: number[][] = Array.from({ length: boltCount }, () => []);
    gems.forEach((_, i) => groups[i % boltCount].push(i));

    let soundPlayed = false;
    groups.forEach((group, b) => {
      const first = gems[group[0]];
      this.flyBolt(tx, ty, colX(first.c), rowY(first.r), b * 28, magic, witchEye ? 1.4 : 1, () => {
        if (!soundPlayed) {
          soundPlayed = true;
          sfx.shatter(gems.length, chain);
          if (witchEye) this.cameras.main.flash(300, 160, 255, 210);
        }
        for (const i of group) this.burst(gems[i], imgs[i]);
      });
    });

    let sx = 0;
    let sy = 0;
    for (const g of gems) {
      sx += colX(g.c);
      sy += rowY(g.r);
    }
    const n = Math.max(gems.length, 1);
    this.time.delayedCall(BOLT_MS, () => {
      if (points > 0) this.floatText(sx / n, sy / n, `+${points}`, 22 + Math.min(chain, 5) * 3, '#ffe6a8');
      if (chain >= 2) this.floatText(BOARD_X + BOARD_W / 2, BOARD_Y + 60, `Zincir ×${chain}`, 30 + chain * 2, this.profile.accent);
    });
  }

  /** Asanın ucundan hedefe kavisli uçan ışık topu ve izi. */
  private flyBolt(x0: number, y0: number, x1: number, y1: number, delay: number, tint: number, size: number, onHit: () => void) {
    const cx = (x0 + x1) / 2 + Phaser.Math.Between(-40, 40);
    const cy = Math.min(y0, y1) - Phaser.Math.Between(60, 160);
    const orb = this.add
      .image(x0, y0, 'fx_dust')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.9 * size)
      .setDepth(41)
      .setVisible(false);
    const core = this.add.image(x0, y0, 'fx_dust').setBlendMode(Phaser.BlendModes.ADD).setScale(0.35 * size).setDepth(42).setVisible(false);
    const trail = this.add
      .particles(0, 0, 'fx_dust', {
        speed: { min: 4, max: 30 },
        lifespan: { min: 220, max: 480 },
        scale: { start: 0.55 * size, end: 0 },
        alpha: { start: 0.85, end: 0 },
        tint,
        blendMode: Phaser.BlendModes.ADD,
        frequency: 10,
        emitting: false,
      })
      .setDepth(40);
    trail.startFollow(orb);

    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(x0, y0),
      new Phaser.Math.Vector2(cx, cy),
      new Phaser.Math.Vector2(x1, y1),
    );
    const pos = new Phaser.Math.Vector2();
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay,
      duration: BOLT_MS,
      ease: 'Sine.in',
      onStart: () => {
        orb.setVisible(true);
        core.setVisible(true);
        trail.start();
      },
      onUpdate: (tw) => {
        curve.getPoint(tw.getValue() ?? 0, pos);
        orb.setPosition(pos.x, pos.y);
        core.setPosition(pos.x, pos.y);
      },
      onComplete: () => {
        orb.destroy();
        core.destroy();
        trail.stop();
        this.time.delayedCall(600, () => trail.destroy());
        onHit();
      },
    });
  }

  /** Taşın patlaması: içten parlama, kırık parçalar, renkli toz bulutu. */
  private burst(g: ClearedGem, img: Phaser.GameObjects.Image) {
    const x = colX(g.c);
    const y = rowY(g.r);
    const fx = this.fx.get(g.gem);
    const flash = this.add
      .image(x, y, img.texture.key)
      .setDisplaySize(GEM_SIZE, GEM_SIZE)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.9);
    this.layer.add(flash);
    const base = img.scaleX;
    this.tweens.add({ targets: flash, alpha: 0, scale: base * 1.5, duration: 260, onComplete: () => flash.destroy() });
    this.tweens.add({
      targets: img,
      scale: base * 1.18,
      duration: 70,
      yoyo: true,
      onComplete: () => {
        fx?.shards.explode(8, x, y);
        fx?.cloud.explode(7, x, y);
        fx?.sparks.explode(6, x, y);
        img.destroy();
      },
    });
  }

  private floatText(x: number, y: number, s: string, size: number, color: string, duration = 1100) {
    const t = this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'italic' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6, true, true)
      .setDepth(50);
    this.tweens.add({ targets: t, y: y - 40, alpha: { from: 1, to: 0 }, duration, ease: 'Sine.out', onComplete: () => t.destroy() });
  }

  private onGameOver() {
    sfx.gameOver();
    this.cameras.main.shake(400, 0.006);
    const g = this.core;
    const record = g.score > this.best;
    if (record) {
      this.best = g.score;
      saveBest(this.profile, g.score);
    }
    // Kısa bir gecikme: son basışlar kazara bir butonu tetiklemesin.
    this.time.delayedCall(700, () => {
      this.dialog?.close();
      this.dialog = showDialog(
        this,
        'Dolap taştı',
        `${record ? 'Yeni rekor!\n' : ''}Puan: ${g.score}\nSeviye ${g.level} · ${g.gemsCleared} taş · en uzun zincir ×${g.bestChain}`,
        [
          { label: 'Yeniden Başla', primary: true, keys: ['Enter', 'Space', 'KeyR'], onClick: () => this.restart() },
          { label: 'Ana Menü', keys: ['KeyM', 'Escape'], onClick: () => this.toMenu() },
        ],
      );
    });
  }

  /** Yerleşik bir taşın yüzeyinde ara sıra ışık parıltısı. */
  private glint() {
    if (this.paused) return;
    const filled: [number, number][] = [];
    for (let r = CONFIG.hiddenRows; r < TOTAL_ROWS; r++)
      for (let c = 0; c < CONFIG.cols; c++) if (this.core.board.get(r, c) !== null) filled.push([r, c]);
    if (!filled.length) return;
    const [r, c] = filled[Phaser.Math.Between(0, filled.length - 1)];
    const s = this.add
      .image(colX(c) - CELL * 0.15, rowY(r) - CELL * 0.18, 'fx_glint')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0)
      .setAlpha(0.9);
    this.layer.add(s);
    this.tweens.add({ targets: s, scale: 0.45, angle: 45, duration: 260, yoyo: true, ease: 'Sine.inOut', onComplete: () => s.destroy() });
  }

  // ------------------------------------------------------------ çizim

  private place(img: Phaser.GameObjects.Image, gem: Gem, x: number, y: number, sx = 1, sy = 1) {
    const key = gemTextureKey(this.profile, gem);
    if (img.texture.key !== key) img.setTexture(key);
    const base = GEM_SIZE / img.width;
    img.setPosition(x, y).setScale(base * sx, base * sy).setVisible(true);
  }

  private draw(now: number) {
    const g = this.core;
    const G = CONFIG.collapseGravity;

    for (let r = 0; r < TOTAL_ROWS; r++) {
      for (let c = 0; c < CONFIG.cols; c++) {
        const img = this.cells[r][c];
        const gem = g.board.get(r, c);
        if (gem === null) {
          img.setVisible(false);
          continue;
        }
        const k = r * CONFIG.cols + c;
        let y = rowY(r);
        let sx = 1;
        let sy = 1;

        // Yerçekimiyle hızlanarak düşüş + hafif sekme
        const a = this.collapse.get(k);
        if (a) {
          const t = (now - a.start) / 1000;
          const dist = a.toR - a.fromR;
          const fallen = 0.5 * G * t * t;
          if (fallen < dist) {
            y = rowY(a.fromR + fallen);
          } else {
            const tl = Math.sqrt((2 * dist) / G);
            const p = (t - tl) / 0.12;
            if (p < 1) {
              const b = Math.sin(p * Math.PI) * Math.min(dist, 3) * 0.05;
              y = rowY(r) - b * CELL;
              sy = 1 - Math.sin(p * Math.PI) * 0.06;
              sx = 2 - sy;
            } else this.collapse.delete(k);
          }
        }

        // Kilitlenirken ezilme (ağırlık hissi)
        const sq = this.squash.get(k);
        if (sq !== undefined) {
          const p = (now - sq) / 140;
          if (p < 1) {
            const s = Math.sin(p * Math.PI);
            sy *= 1 - s * 0.09;
            sx *= 1 + s * 0.05;
            y += s * CELL * 0.04;
          } else this.squash.delete(k);
        }

        this.place(img, gem, colX(c), y, sx, sy);
      }
    }

    const p = g.piece;
    this.pieceImgs.forEach((img, i) => {
      if (!p) {
        img.setVisible(false);
        return;
      }
      this.place(img, p.gems[i], colX(p.col), rowY(p.row + p.progress + i));
    });

    g.next.forEach((gem, i) => {
      const img = this.nextImgs[i];
      const key = gemTextureKey(this.profile, gem);
      if (img.texture.key !== key) img.setTexture(key).setDisplaySize(50, 50);
    });

    this.texts.score.setText(String(g.score));
    this.texts.best.setText(String(Math.max(this.best, g.score)));
    this.texts.level.setText(String(g.level));
    const stage = stageForLevel(g.level);
    this.texts.stage.setText(`${STAGE_NAMES[stage]} · ${stage + 1}/4`);
    if (stage < STAGE_LEVELS.length - 1) {
      const from = (STAGE_LEVELS[stage] - 1) * CONFIG.gemsPerLevel;
      const to = (STAGE_LEVELS[stage + 1] - 1) * CONFIG.gemsPerLevel;
      const f = Phaser.Math.Clamp((g.gemsCleared - from) / (to - from), 0, 1);
      this.progressBar.width = 180 * f;
      this.texts.progress.setText(`Dönüşüme ${Math.max(0, to - g.gemsCleared)} taş`);
    } else {
      this.progressBar.width = 180;
      this.texts.progress.setText('Tüm güçler uyandı');
    }
    this.texts.stats.setText(`${g.gemsCleared} taş · en uzun zincir ×${g.bestChain}`);
  }
}
