import { describe, expect, it } from 'vitest';
import { Board } from '../src/core/Board';
import { Game } from '../src/core/Game';
import { CONFIG, TOTAL_ROWS } from '../src/core/config';
import { Gem } from '../src/core/types';

const empty = (rows: number) => Array.from({ length: rows }, () => '......');

/** Oyunu sabit bir adımla belirtilen faz bitene kadar ilerletir. */
function runUntilFalling(game: Game, maxMs = 20000) {
  for (let t = 0; t < maxMs; t += 16) {
    game.update(16);
    if (game.phase === 'falling' || game.phase === 'gameOver') return;
  }
  throw new Error('faz bitmedi');
}

describe('Board.findMatches', () => {
  it('yatay üçlüyü bulur', () => {
    const b = Board.fromRows([...empty(3), '000...']);
    const m = b.findMatches();
    expect(m.cells).toHaveLength(3);
    expect(m.longestLine).toBe(3);
  });

  it('dikey dörtlüyü bulur', () => {
    const b = Board.fromRows(['1.....', '1.....', '1.....', '1.....']);
    expect(b.findMatches().longestLine).toBe(4);
  });

  it('iki çapraz yönü de bulur', () => {
    const down = Board.fromRows(['2.....', '.2....', '..2...']);
    const up = Board.fromRows(['..3...', '.3....', '3.....']);
    expect(down.findMatches().cells).toHaveLength(3);
    expect(up.findMatches().cells).toHaveLength(3);
  });

  it('kesişen çizgilerdeki ortak taşı bir kez sayar', () => {
    const b = Board.fromRows(['.0....', '000...', '.0....']);
    const m = b.findMatches();
    expect(m.cells).toHaveLength(5);
    expect(m.lineCount).toBe(2);
  });

  it('ikili ve Cadı Gözü eşleşme sayılmaz', () => {
    const b = Board.fromRows(['00.666', '......']);
    expect(b.findMatches().cells).toHaveLength(0);
  });
});

describe('Board.applyGravity', () => {
  it('boşlukları kapatır ve hareketleri bildirir', () => {
    const b = Board.fromRows(['1.....', '......', '2.....', '......']);
    const moves = b.applyGravity();
    expect(b.get(3, 0)).toBe(Gem.Emerald);
    expect(b.get(2, 0)).toBe(Gem.Ruby);
    expect(moves).toEqual([
      { c: 0, fromR: 2, toR: 3, gem: Gem.Emerald },
      { c: 0, fromR: 0, toR: 2, gem: Gem.Ruby },
    ]);
  });
});

describe('Game', () => {
  const bottom = TOTAL_ROWS - 1;

  it('sert düşüşte parça tabana oturur', () => {
    const g = new Game({ seed: 1 });
    g.debugSetPiece([Gem.Amethyst, Gem.Ruby, Gem.Emerald], 0);
    g.hardDrop();
    expect(g.board.get(bottom, 0)).toBe(Gem.Emerald);
    expect(g.board.get(bottom - 2, 0)).toBe(Gem.Amethyst);
  });

  it('parçayı döndürmek alttaki taşı en üste taşır', () => {
    const g = new Game({ seed: 1 });
    g.debugSetPiece([Gem.Amethyst, Gem.Ruby, Gem.Emerald], 0);
    g.rotate();
    expect(g.piece!.gems).toEqual([Gem.Emerald, Gem.Amethyst, Gem.Ruby]);
  });

  it('duvardan dışarı çıkamaz', () => {
    const g = new Game({ seed: 1 });
    g.debugSetPiece([Gem.Amethyst, Gem.Ruby, Gem.Emerald], 0);
    expect(g.move(-1)).toBe(false);
    g.debugSetPiece([Gem.Amethyst, Gem.Ruby, Gem.Emerald], CONFIG.cols - 1);
    expect(g.move(1)).toBe(false);
  });

  it('eşleşmeyi siler, puan verir ve zinciri çözer', () => {
    const g = new Game({ seed: 1 });
    // Sütun 0 (alttan): Lal, Lal, Ametist, Lal. Ametistler yatay silinince
    // üstteki Lal düşer ve dikey Lal üçlüsü oluşur (2'li zincir).
    g.board.set(bottom, 0, Gem.Ruby);
    g.board.set(bottom - 1, 0, Gem.Ruby);
    g.board.set(bottom - 2, 0, Gem.Amethyst);
    g.board.set(bottom - 3, 0, Gem.Ruby);
    g.board.set(bottom, 1, Gem.Emerald);
    g.board.set(bottom - 1, 1, Gem.Moonstone);
    g.board.set(bottom - 2, 1, Gem.Amethyst);
    g.debugSetPiece([Gem.Amethyst, Gem.Obsidian, Gem.Emerald], 2);
    const before = g.score;
    g.hardDrop();
    runUntilFalling(g);
    // Sert düşüş: satır başına 2. 1. zincir: 3 × 10 × 1 = 30, 2. zincir: 3 × 10 × 2 = 60
    const dropBonus = 2 * (bottom - 2);
    expect(g.score - before - dropBonus).toBe(90);
    expect(g.bestChain).toBe(2);
    expect(g.board.get(bottom, 2)).toBe(Gem.Emerald);
    expect(g.board.get(bottom, 0)).toBeNull();
  });

  it('Cadı Gözü altındaki türün tamamını siler', () => {
    const g = new Game({ seed: 1 });
    g.board.set(bottom, 0, Gem.Moonstone);
    g.board.set(bottom, 3, Gem.Moonstone);
    g.board.set(bottom, 5, Gem.Ruby);
    g.debugSetPiece([Gem.WitchEye, Gem.WitchEye, Gem.WitchEye], 0);
    g.hardDrop();
    runUntilFalling(g);
    expect(g.board.positionsOf(Gem.Moonstone)).toHaveLength(0);
    expect(g.board.positionsOf(Gem.WitchEye)).toHaveLength(0);
    expect(g.board.get(bottom, 5)).toBe(Gem.Ruby);
  });

  it('tahta taşınca oyun biter', () => {
    const g = new Game({ seed: 3 });
    for (let i = 0; i < 200 && g.phase !== 'gameOver'; i++) {
      g.hardDrop();
      runUntilFalling(g);
    }
    expect(g.phase).toBe('gameOver');
  });

  it('kendiliğinden düşüp kilitlenir', () => {
    const g = new Game({ seed: 1 });
    g.debugSetPiece([Gem.Amethyst, Gem.Ruby, Gem.Emerald], 0);
    for (let t = 0; t < 30000 && g.piecesPlaced === 0; t += 16) g.update(16);
    expect(g.board.get(bottom, 0)).toBe(Gem.Emerald);
  });
});

describe('stageForLevel', () => {
  it('cadı seviye 1, 4, 7 ve 10’da aşama atlar', async () => {
    const { stageForLevel } = await import('../src/core/config');
    expect([1, 3, 4, 6, 7, 9, 10, 25].map(stageForLevel)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});
