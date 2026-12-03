import { CONFIG, TOTAL_ROWS } from './config';
import { Cell, CellPos, ClearedGem, FallMove, Gem } from './types';

export interface MatchResult {
  cells: CellPos[];
  /** Bulunan en uzun çizginin uzunluğu (bonus hesabı için). */
  longestLine: number;
  lineCount: number;
}

/** Yatay, dikey ve iki çapraz yön. Her çizgi bir kez sayılsın diye sadece "ileri" yönler. */
const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/**
 * Oyun ızgarası. Satır 0 en üstte; ilk `hiddenRows` satır görünmeyen giriş alanıdır.
 */
export class Board {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Cell[][];

  constructor(cols: number = CONFIG.cols, rows: number = TOTAL_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.cells = Array.from({ length: rows }, () => Array<Cell>(cols).fill(null));
  }

  static fromRows(rows: string[]): Board {
    // Test yardımcısı: '.' boş, '0'..'6' taş türü.
    const b = new Board(rows[0].length, rows.length);
    rows.forEach((line, r) =>
      [...line].forEach((ch, c) => {
        b.cells[r][c] = ch === '.' ? null : (Number(ch) as Gem);
      }),
    );
    return b;
  }

  inBounds(r: number, c: number): boolean {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  get(r: number, c: number): Cell {
    return this.inBounds(r, c) ? this.cells[r][c] : null;
  }

  /** Hücre boş ve sınırlar içinde mi? */
  isFree(r: number, c: number): boolean {
    return this.inBounds(r, c) && this.cells[r][c] === null;
  }

  set(r: number, c: number, gem: Cell): void {
    this.cells[r][c] = gem;
  }

  /** 3+ aynı taştan oluşan tüm çizgileri bulur (Cadı Gözü eşleşmez). */
  findMatches(): MatchResult {
    const marked = new Set<number>();
    let longestLine = 0;
    let lineCount = 0;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const gem = this.cells[r][c];
        if (gem === null || gem === Gem.WitchEye) continue;
        for (const [dr, dc] of DIRECTIONS) {
          // Sadece çizginin başlangıcından say.
          if (this.get(r - dr, c - dc) === gem) continue;
          let len = 1;
          while (this.get(r + dr * len, c + dc * len) === gem) len++;
          if (len >= 3) {
            lineCount++;
            longestLine = Math.max(longestLine, len);
            for (let i = 0; i < len; i++) marked.add((r + dr * i) * this.cols + (c + dc * i));
          }
        }
      }
    }

    const cells = [...marked].map((k) => ({ r: Math.floor(k / this.cols), c: k % this.cols }));
    return { cells, longestLine, lineCount };
  }

  /** Verilen hücreleri boşaltır ve silinen taşları döndürür. */
  remove(cells: CellPos[]): ClearedGem[] {
    const out: ClearedGem[] = [];
    for (const { r, c } of cells) {
      const gem = this.cells[r][c];
      if (gem !== null) {
        out.push({ r, c, gem });
        this.cells[r][c] = null;
      }
    }
    return out;
  }

  /** Belirli türdeki tüm taşların konumları. */
  positionsOf(gem: Gem): CellPos[] {
    const out: CellPos[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) if (this.cells[r][c] === gem) out.push({ r, c });
    return out;
  }

  /** Boşlukların üstündeki taşları aşağı indirir; hareketleri döndürür. */
  applyGravity(): FallMove[] {
    const moves: FallMove[] = [];
    for (let c = 0; c < this.cols; c++) {
      let write = this.rows - 1;
      for (let r = this.rows - 1; r >= 0; r--) {
        const gem = this.cells[r][c];
        if (gem === null) continue;
        if (write !== r) {
          this.cells[write][c] = gem;
          this.cells[r][c] = null;
          moves.push({ c, fromR: r, toR: write, gem });
        }
        write--;
      }
    }
    return moves;
  }

  /** Görünmeyen giriş satırlarında taş var mı? (oyun sonu kontrolü) */
  overflowed(hiddenRows: number): boolean {
    for (let r = 0; r < hiddenRows; r++)
      for (let c = 0; c < this.cols; c++) if (this.cells[r][c] !== null) return true;
    return false;
  }
}
