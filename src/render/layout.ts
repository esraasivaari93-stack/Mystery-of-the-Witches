import { CONFIG } from '../core/config';

/** Menü ekranlarının sanal çözünürlüğü; ekrana orantılı ölçeklenir. */
export const WIDTH = 1280;
export const HEIGHT = 720;

/** Oyun ekranının genişliği ekran oranına göre bu aralıkta değişir (yükseklik hep 720). */
export const GAME_MIN_W = 960;
export const GAME_MAX_W = 1280;

export const CELL = 50;
export const BOARD_W = CONFIG.cols * CELL;
export const BOARD_H = CONFIG.visibleRows * CELL;
export const BOARD_Y = Math.round((HEIGHT - BOARD_H) / 2);
/** Tahtayı saran ince altın çerçevenin kalınlığı. */
export const FRAME_PAD = 12;
/** Çerçeve dokusunda köşe süsleri için dış pay. */
export const FRAME_ORN = 16;

/** Sıradaki taşları taşıyan tılsım. */
export const AMULET_W = 88;
export const AMULET_H = 252;
export const AMULET_GEM = 44;

export const PANEL_W = 236;
export const PANEL_H = 300;

export const FONT = 'Lora, Georgia, "Times New Roman", serif';
export const INK = '#2b1a0c';

/** Menüdeki profil kartları. */
export const CARD_H = 356;
export const CARD_W = Math.round(CARD_H * 0.4955);
export const CARD_PAD = 10;

/**
 * Oyun ekranının yerleşimi. Genişlik daraldıkça önce sol ve sağdaki dekor alanı
 * küçülür; tahta, hücre boyu, tılsım, panel ve düğmeler aynı boyda kalır.
 */
export interface GameLayout {
  W: number;
  boardX: number;
  boardY: number;
  boardR: number;
  /** Cadının ayaklarının bastığı nokta ve ölçeği. */
  witchX: number;
  feetY: number;
  witchScale: number;
  /** Duvarla taş zeminin birleştiği çizgi. */
  floorY: number;
  /** Tılsımın asıldığı dal noktası ve tılsımın üst ucu. */
  amuletX: number;
  hangY: number;
  amuletTop: number;
  panelX: number;
  panelY: number;
  btnX: number;
  btnW: number;
  btnYs: [number, number, number];
  /** Cadının arkasındaki sol duvar alanı (raf için). */
  leftWall: { x0: number; x1: number };
  /** Sağdaki serbest duvar alanı; dar ekranda yoktur. */
  rightWall: { x0: number; x1: number } | null;
  colX(c: number): number;
  rowY(r: number): number;
}

export function computeGameLayout(width: number): GameLayout {
  const W = Math.round(Math.min(GAME_MAX_W, Math.max(GAME_MIN_W, width)));
  const extra = W - GAME_MIN_W;
  const boardX = Math.round(380 + extra * 0.3125);
  const boardY = BOARD_Y;
  const boardR = boardX + BOARD_W;
  const btnW = W >= 1180 ? 172 : 152;
  const panelX = boardR + 28 + PANEL_W / 2;
  const rightStart = panelX + PANEL_W / 2 + 16;
  const leftEnd = boardX - FRAME_PAD - 22;
  return {
    W,
    boardX,
    boardY,
    boardR,
    witchX: Math.round(leftEnd / 2 + 4),
    feetY: 694,
    witchScale: 0.63 + 0.03 * (extra / (GAME_MAX_W - GAME_MIN_W)),
    floorY: 598,
    amuletX: boardR + 64,
    hangY: 30,
    amuletTop: 62,
    panelX,
    panelY: 322 + PANEL_H / 2,
    btnX: W - 16 - btnW / 2,
    btnW,
    btnYs: [42, 96, 150],
    leftWall: { x0: 0, x1: leftEnd },
    rightWall: W - rightStart >= 150 ? { x0: rightStart, x1: W } : null,
    colX: (c: number) => boardX + c * CELL + CELL / 2,
    rowY: (r: number) => boardY + (r - CONFIG.hiddenRows) * CELL + CELL / 2,
  };
}
