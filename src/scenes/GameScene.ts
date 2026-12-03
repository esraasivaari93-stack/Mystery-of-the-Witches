import Phaser from 'phaser';
import { CONFIG, TOTAL_ROWS } from '../core/config';
import { Game } from '../core/Game';
import { ClearedGem, Gem, GameEvent } from '../core/types';
import { addBackground, addCandle } from '../render/Decor';
import { GEM_INFO, gemTextureKey } from '../render/gemInfo';
import {
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  FONT,
  FRAME_PAD,
  HEIGHT,
  INK,
  WIDTH,
  colX,
  rowY,
} from '../render/layout';
import { sfx } from '../render/Sfx';

const GEM_SIZE = CELL * 0.94;
const DAS_DELAY = 170;
const DAS_REPEAT = 50;
const SWIPE_STEP = 36;
const BEST_KEY = 'motw_best';

interface CollapseAnim {
  fromR: number;
  toR: number;
  start: number;
}

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(v: number) {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* depolama kapalı olabilir */
  }
}

export class GameScene extends Phaser.Scene {
  private core!: Game;
  private layer!: Phaser.GameObjects.Container;
  private cells: Phaser.GameObjects.Image[][] = [];
  private pieceImgs: Phaser.GameObjects.Image[] = [];
  private nextImgs: Phaser.GameObjects.Image[] = [];
  private emitters = new Map<Gem, { shards: Phaser.GameObjects.Particles.ParticleEmitter; dust: Phaser.GameObjects.Particles.ParticleEmitter }>();

  private collapse = new Map<number, CollapseAnim>();
  private squash = new Map<number, number>();
  private landSoundPlayed = false;

  private texts!: Record<'score' | 'best' | 'level' | 'gems' | 'chain', Phaser.GameObjects.Text>;
  private overlay!: Phaser.GameObjects.Container;
  private overlayTitle!: Phaser.GameObjects.Text;
  private overlayBody!: Phaser.GameObjects.Text;

  private keys!: Record<'left' | 'right' | 'down', Phaser.Input.Keyboard.Key>;
  private dasDir = 0;
  private dasTimer = 0;
  private paused = false;
  /** Oyun sonu ekranı görünene kadar yeniden başlatma kapalı (kazara basışlara karşı). */
  private canRestart = false;
  private best = 0;
  private touch = { active: false, startX: 0, startY: 0, lastX: 0, time: 0, moved: false };

  constructor() {
    super('Game');
  }

  create() {
    this.core = new Game();
    this.best = loadBest();
    this.collapse.clear();
    this.squash.clear();
    this.paused = false;
    this.canRestart = false;

    addBackground(this);
    addCandle(this, 70, 705, 0.9);
    addCandle(this, 1212, 712, 0.8);

    this.buildBoard();
    this.buildHud();
    this.buildOverlay();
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

    this.cells = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      const row: Phaser.GameObjects.Image[] = [];
      for (let c = 0; c < CONFIG.cols; c++) {
        const img = this.add.image(colX(c), rowY(r), gemTextureKey(Gem.Amethyst)).setVisible(false);
        this.layer.add(img);
        row.push(img);
      }
      this.cells.push(row);
    }
    this.pieceImgs = [0, 1, 2].map(() => {
      const img = this.add.image(0, 0, gemTextureKey(Gem.Amethyst));
      this.layer.add(img);
      return img;
    });

    for (const gem of Object.values(Gem).filter((v) => typeof v === 'number') as Gem[]) {
      const tint = GEM_INFO[gem].particle;
      const shards = this.add.particles(0, 0, 'fx_shard', {
        emitting: false,
        speed: { min: 60, max: 230 },
        angle: { min: 200, max: 340 },
        gravityY: 700,
        lifespan: { min: 450, max: 800 },
        scale: { start: 0.9, end: 0.3 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        tint,
      });
      const dust = this.add.particles(0, 0, 'fx_dust', {
        emitting: false,
        speed: { min: 8, max: 40 },
        gravityY: -25,
        lifespan: { min: 600, max: 1100 },
        scale: { start: 0.5, end: 1.4 },
        alpha: { start: 0.45, end: 0 },
        tint,
        blendMode: Phaser.BlendModes.ADD,
      });
      this.layer.add([shards, dust]);
      this.emitters.set(gem, { shards, dust });
    }

    this.add.image(BOARD_X, BOARD_Y, 'cabinet_glass').setOrigin(0).setDisplaySize(BOARD_W, BOARD_H);
    this.add
      .image(BOARD_X - FRAME_PAD, BOARD_Y - FRAME_PAD, 'cabinet_frame')
      .setOrigin(0)
      .setDisplaySize(BOARD_W + FRAME_PAD * 2, BOARD_H + FRAME_PAD * 2);
  }

  private buildHud() {
    const label = (x: number, y: number, s: string) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: '16px', color: '#6b4422', fontStyle: 'italic' }).setOrigin(0.5);
    const value = (x: number, y: number, size = 34) =>
      this.add.text(x, y, '0', { fontFamily: FONT, fontSize: `${size}px`, color: INK }).setOrigin(0.5);

    // Sol: puan
    const lx = 240;
    this.add.image(lx, 235, 'parchment_side');
    label(lx, 130, 'Puan');
    const score = value(lx, 172, 40);
    label(lx, 250, 'En iyi');
    const best = value(lx, 285, 26);
    this.add.image(lx, 520, 'parchment_small');
    label(lx, 450, 'Seviye');
    const level = value(lx, 482, 30);
    label(lx, 535, 'Silinen taş · En uzun zincir');
    const gems = value(lx, 568, 22);
    const chain = gems; // aynı satırda gösteriliyor
    this.texts = { score, best, level, gems, chain };

    // Sağ: sıradaki parça tepsisi
    const rx = 1040;
    this.add.image(rx, 235, 'parchment_side');
    label(rx, 115, 'Sıradaki');
    const tray = this.add.graphics();
    tray.fillStyle(0x3a2412, 0.85).fillRoundedRect(rx - 40, 140, 80, 168, 10);
    tray.lineStyle(2, 0x9c7038, 0.9).strokeRoundedRect(rx - 40, 140, 80, 168, 10);
    this.nextImgs = [0, 1, 2].map((i) => this.add.image(rx, 170 + i * 54, gemTextureKey(Gem.Amethyst)).setDisplaySize(50, 50));

    this.add.image(rx, 520, 'parchment_small');
    this.add
      .text(rx, 520, '← →  kaydır\n↑ / X  döndür\n↓  hızlı düşür\nBoşluk  bırak\nP  duraklat', {
        fontFamily: FONT,
        fontSize: '16px',
        color: INK,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);
  }

  private buildOverlay() {
    const dim = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.6);
    const sheet = this.add.image(WIDTH / 2, HEIGHT / 2, 'parchment_wide');
    this.overlayTitle = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 95, '', { fontFamily: FONT, fontSize: '40px', color: INK, fontStyle: 'italic' })
      .setOrigin(0.5);
    this.overlayBody = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 30, '', { fontFamily: FONT, fontSize: '20px', color: INK, align: 'center', lineSpacing: 8 })
      .setOrigin(0.5);
    this.overlay = this.add.container(0, 0, [dim, sheet, this.overlayTitle, this.overlayBody]).setDepth(100).setVisible(false);
  }

  private showOverlay(title: string, body: string) {
    this.overlayTitle.setText(title);
    this.overlayBody.setText(body);
    this.overlay.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 300 });
  }

  private setupInput() {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = { left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), down: kb.addKey(K.DOWN) };
    kb.addCapture([K.UP, K.SPACE]);
    const onKey = (e: KeyboardEvent) => this.onKeyDown(e);
    kb.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      sfx.unlock();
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
      if (this.core.phase === 'gameOver') {
        if (this.canRestart) this.scene.restart();
        return;
      }
      if (this.paused) {
        this.togglePause();
        return;
      }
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
    if (this.core.phase === 'gameOver') {
      if (this.canRestart && (e.code === 'Enter' || e.code === 'Space')) this.scene.restart();
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) this.togglePause();
      return;
    }
    if (this.paused) return;
    switch (e.code) {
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

  private togglePause() {
    if (this.core.phase === 'gameOver') return;
    this.paused = !this.paused;
    if (this.paused) this.showOverlay('Duraklatıldı', 'Devam etmek için P’ye bas ya da dokun');
    else this.overlay.setVisible(false);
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
          this.emitters.get(bottom.gem)?.dust.explode(5, colX(bottom.c), rowY(bottom.r) + CELL * 0.4);
        }
        break;
      }
      case 'clear':
        this.playClear(e.gems, e.chain, e.points, e.witchEye);
        break;
      case 'collapse':
        for (const m of e.moves) this.collapse.set(m.toR * CONFIG.cols + m.c, { fromR: m.fromR, toR: m.toR, start: now });
        break;
      case 'levelUp':
        sfx.magic();
        this.floatText(WIDTH / 2, BOARD_Y + BOARD_H / 2, `Seviye ${e.level}`, 44, '#ffe2a8');
        break;
      case 'gameOver':
        this.onGameOver();
        break;
    }
  }

  private playClear(gems: ClearedGem[], chain: number, points: number, witchEye: boolean) {
    sfx.shatter(gems.length, chain);
    if (witchEye) {
      sfx.magic();
      this.cameras.main.flash(350, 120, 255, 200);
    }
    let sx = 0;
    let sy = 0;
    for (const g of gems) {
      const x = colX(g.c);
      const y = rowY(g.r);
      sx += x;
      sy += y;
      const key = gemTextureKey(g.gem);
      const img = this.add.image(x, y, key).setDisplaySize(GEM_SIZE, GEM_SIZE);
      const flash = this.add.image(x, y, key).setDisplaySize(GEM_SIZE, GEM_SIZE).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.layer.add([img, flash]);
      const base = img.scaleX;
      // Önce içten parlar, sonra çatlayıp toza dönüşür.
      this.tweens.add({ targets: flash, alpha: 0.9, duration: CONFIG.clearMs * 0.35, yoyo: true, onComplete: () => flash.destroy() });
      this.tweens.add({
        targets: img,
        delay: CONFIG.clearMs * 0.3,
        scale: base * 0.55,
        alpha: 0,
        angle: Phaser.Math.Between(-25, 25),
        duration: CONFIG.clearMs * 0.7,
        ease: 'Quad.in',
        onStart: () => {
          const em = this.emitters.get(g.gem);
          em?.shards.explode(7, x, y);
          em?.dust.explode(4, x, y);
        },
        onComplete: () => img.destroy(),
      });
    }
    const n = Math.max(gems.length, 1);
    if (points > 0) this.floatText(sx / n, sy / n, `+${points}`, 22 + Math.min(chain, 5) * 3, '#ffd98a');
    if (chain >= 2) this.floatText(WIDTH / 2, BOARD_Y + 60, `Zincir ×${chain}`, 30 + chain * 2, '#f0c8ff');
  }

  private floatText(x: number, y: number, s: string, size: number, color: string) {
    const t = this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'italic' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6, true, true)
      .setDepth(50);
    this.tweens.add({ targets: t, y: y - 40, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Sine.out', onComplete: () => t.destroy() });
  }

  private onGameOver() {
    sfx.gameOver();
    this.cameras.main.shake(400, 0.006);
    const g = this.core;
    const record = g.score > this.best;
    if (record) {
      this.best = g.score;
      saveBest(g.score);
    }
    this.time.delayedCall(600, () => {
      this.canRestart = true;
      this.showOverlay(
        'Dolap taştı',
        `${record ? 'Yeni rekor!\n' : ''}Puan: ${g.score}\nSeviye ${g.level} · ${g.gemsCleared} taş · en uzun zincir ×${g.bestChain}\n\nYeniden başlamak için Enter’a bas ya da dokun`,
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
    const key = gemTextureKey(gem);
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
      const key = gemTextureKey(gem);
      if (img.texture.key !== key) img.setTexture(key).setDisplaySize(50, 50);
    });

    this.texts.score.setText(String(g.score));
    this.texts.best.setText(String(Math.max(this.best, g.score)));
    this.texts.level.setText(String(g.level));
    this.texts.gems.setText(`${g.gemsCleared} · ×${g.bestChain}`);
  }
}
