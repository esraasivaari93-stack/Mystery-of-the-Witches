import { Board } from './Board';
import {
  CONFIG,
  TOTAL_ROWS,
  collapseDurationMs,
  fallSpeedForLevel,
  gemTypesForLevel,
} from './config';
import { Rng } from './Rng';
import { CellPos, ClearedGem, Gem, GameEvent, NORMAL_GEMS, Phase } from './types';

export type Triple = [Gem, Gem, Gem];

export interface ActivePiece {
  /** Üstten alta üç taş. */
  gems: Triple;
  col: number;
  /** Üstteki taşın satırı. */
  row: number;
  /** Bir alt satıra doğru akıcı ilerleme, [0, 1). Görüntü için. */
  progress: number;
}

export interface GameOptions {
  seed?: number;
  startLevel?: number;
}

/**
 * Oyunun saf mantığı. Görüntüden bağımsızdır: `update(dt)` ile ilerler,
 * olayları `drainEvents()` ile bildirir.
 */
export class Game {
  readonly board = new Board(CONFIG.cols, TOTAL_ROWS);
  private readonly rng: Rng;

  phase: Phase = 'falling';
  piece: ActivePiece | null = null;
  next: Triple;

  score = 0;
  level: number;
  gemsCleared = 0;
  chain = 0;
  bestChain = 0;
  piecesPlaced = 0;

  private softDrop = false;
  private landed = false;
  private lockTimer = 0;
  private lockResets = 0;
  private phaseTimer = 0;
  private piecesGenerated = 0;
  private nextEyeAt: number;
  private events: GameEvent[] = [];

  constructor(opts: GameOptions = {}) {
    this.rng = new Rng(opts.seed);
    this.level = opts.startLevel ?? 1;
    this.nextEyeAt = this.rng.int(CONFIG.witchEyeMin, CONFIG.witchEyeMax);
    this.next = this.generate();
    this.spawn();
  }

  // ---------------------------------------------------------------- girdi

  move(dir: -1 | 1): boolean {
    const p = this.piece;
    if (!p || this.phase !== 'falling') return false;
    const col = p.col + dir;
    if (!this.fits(col, p.row)) return false;
    // Parça iki satır arasındayken alttaki satır da boş olmalı.
    if (p.progress > 0 && !this.board.isFree(p.row + 3, col)) return false;
    p.col = col;
    this.events.push({ type: 'move', dir });
    this.onAdjusted();
    return true;
  }

  rotate(): void {
    const p = this.piece;
    if (!p || this.phase !== 'falling') return;
    const [a, b, c] = p.gems;
    p.gems = [c, a, b];
    this.events.push({ type: 'rotate' });
    this.onAdjusted();
  }

  setSoftDrop(on: boolean): void {
    this.softDrop = on;
  }

  hardDrop(): void {
    const p = this.piece;
    if (!p || this.phase !== 'falling') return;
    while (this.fits(p.col, p.row + 1)) {
      p.row++;
      this.score += 2;
    }
    p.progress = 0;
    this.lock();
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  get fallSpeed(): number {
    return fallSpeedForLevel(this.level);
  }

  // ---------------------------------------------------------------- döngü

  update(dtMs: number): void {
    switch (this.phase) {
      case 'falling':
        this.updateFalling(dtMs);
        break;
      case 'clearing':
        this.phaseTimer -= dtMs;
        if (this.phaseTimer <= 0) this.collapse();
        break;
      case 'collapsing':
        this.phaseTimer -= dtMs;
        if (this.phaseTimer <= 0) this.resolveMatches();
        break;
      case 'gameOver':
        break;
    }
  }

  private updateFalling(dtMs: number): void {
    const p = this.piece;
    if (!p) return;

    if (this.fits(p.col, p.row + 1)) {
      this.landed = false;
      const speed = this.softDrop ? Math.max(CONFIG.softDropSpeed, this.fallSpeed) : this.fallSpeed;
      p.progress += (speed * dtMs) / 1000;
      while (p.progress >= 1) {
        if (!this.fits(p.col, p.row + 1)) break;
        p.row++;
        p.progress -= 1;
        this.lockResets = 0;
        if (this.softDrop) this.score += 1;
      }
    }

    if (!this.fits(p.col, p.row + 1)) {
      p.progress = 0;
      if (!this.landed) {
        this.landed = true;
        this.lockTimer = 0;
        this.events.push({ type: 'land' });
      }
      this.lockTimer += dtMs;
      // Yumuşak düşüşte beklemeden kilitlen.
      if (this.lockTimer >= CONFIG.lockDelayMs || (this.softDrop && this.lockTimer > 60)) this.lock();
    }
  }

  // ---------------------------------------------------------------- iç mantık

  private fits(col: number, row: number): boolean {
    for (let i = 0; i < 3; i++) if (!this.board.isFree(row + i, col)) return false;
    return true;
  }

  /** Yerdeyken yapılan hareket kilit süresini sınırlı sayıda uzatır. */
  private onAdjusted(): void {
    if (this.landed && this.lockResets < CONFIG.maxLockResets) {
      this.lockTimer = 0;
      this.lockResets++;
    }
  }

  private generate(): Triple {
    this.piecesGenerated++;
    if (this.piecesGenerated >= this.nextEyeAt) {
      this.nextEyeAt += this.rng.int(CONFIG.witchEyeMin, CONFIG.witchEyeMax);
      return [Gem.WitchEye, Gem.WitchEye, Gem.WitchEye];
    }
    const kinds = gemTypesForLevel(this.level);
    const pick = () => NORMAL_GEMS[this.rng.int(0, kinds - 1)];
    return [pick(), pick(), pick()];
  }

  private spawn(): void {
    const gems = this.next;
    this.next = this.generate();
    if (!this.fits(CONFIG.spawnCol, 0)) {
      this.gameOver();
      return;
    }
    this.piece = { gems, col: CONFIG.spawnCol, row: 0, progress: 0 };
    this.landed = false;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.phase = 'falling';
    this.events.push({ type: 'spawn' });
  }

  private lock(): void {
    const p = this.piece;
    if (!p) return;
    const placed: ClearedGem[] = p.gems.map((gem, i) => ({ r: p.row + i, c: p.col, gem }));
    for (const g of placed) this.board.set(g.r, g.c, g.gem);
    this.piece = null;
    this.piecesPlaced++;
    this.events.push({ type: 'lock', cells: placed });

    if (p.gems[0] === Gem.WitchEye) {
      this.triggerWitchEye(p.col, p.row);
    } else {
      this.chain = 0;
      this.resolveMatches();
    }
  }

  /** Cadı Gözü: altındaki taşın türündeki tüm taşları siler. */
  private triggerWitchEye(col: number, row: number): void {
    const target = this.board.get(row + 3, col);
    const cells: CellPos[] = [0, 1, 2].map((i) => ({ r: row + i, c: col }));
    if (target !== null && target !== Gem.WitchEye) cells.push(...this.board.positionsOf(target));
    const removed = this.board.remove(cells);
    const normal = removed.filter((g) => g.gem !== Gem.WitchEye).length;
    const points = normal * 10 * this.level;
    this.chain = 0;
    this.applyClear(removed, points, normal, true);
  }

  private resolveMatches(): void {
    const m = this.board.findMatches();
    if (m.cells.length === 0) {
      this.finishTurn();
      return;
    }
    this.chain++;
    this.bestChain = Math.max(this.bestChain, this.chain);
    const removed = this.board.remove(m.cells);
    const lineBonus = m.longestLine >= 5 ? 2 : m.longestLine === 4 ? 1.5 : 1;
    const points = Math.round(removed.length * 10 * lineBonus * this.chain * this.level);
    this.applyClear(removed, points, removed.length, false);
  }

  private applyClear(removed: ClearedGem[], points: number, counted: number, witchEye: boolean): void {
    this.score += points;
    this.gemsCleared += counted;
    this.events.push({ type: 'clear', gems: removed, chain: Math.max(this.chain, 1), points, witchEye });
    this.phase = 'clearing';
    this.phaseTimer = CONFIG.clearMs;
  }

  private collapse(): void {
    const moves = this.board.applyGravity();
    if (moves.length === 0) {
      this.resolveMatches();
      return;
    }
    const longest = Math.max(...moves.map((m) => m.toR - m.fromR));
    const durationMs = collapseDurationMs(longest) + CONFIG.collapseSettleMs;
    this.events.push({ type: 'collapse', moves, durationMs });
    this.phase = 'collapsing';
    this.phaseTimer = durationMs;
  }

  private finishTurn(): void {
    this.chain = 0;
    const newLevel = Math.max(this.level, 1 + Math.floor(this.gemsCleared / CONFIG.gemsPerLevel));
    if (newLevel > this.level) {
      this.level = newLevel;
      this.events.push({ type: 'levelUp', level: newLevel });
    }
    if (this.board.overflowed(CONFIG.hiddenRows)) {
      this.gameOver();
      return;
    }
    this.spawn();
  }

  private gameOver(): void {
    this.phase = 'gameOver';
    this.piece = null;
    this.events.push({ type: 'gameOver' });
  }

  // ---------------------------------------------------------------- test yardımcıları

  /** Sadece geliştirme için: seviyeyi bir artırır. */
  debugLevelUp(): void {
    this.level++;
    this.events.push({ type: 'levelUp', level: this.level });
  }

  /** Test menüsü için: seviyeyi doğrudan ayarlar (olay üretmez; sahne geçişi ayrıca yapılır). */
  debugSetLevel(level: number): void {
    this.level = Math.max(1, level);
  }

  /** Sadece testler için: aktif parçayı değiştirir. */
  debugSetPiece(gems: Triple, col: number, row = 0): void {
    this.piece = { gems, col, row, progress: 0 };
    this.phase = 'falling';
    this.landed = false;
  }
}
