import { CONFIG } from '../core/config';

/** Menü ekranlarının sanal çözünürlüğü; ekrana orantılı ölçeklenir. */
export const WIDTH = 1280;
export const HEIGHT = 720;

/** Oyun ekranının genişliği ekran oranına göre bu aralıkta değişir (yükseklik hep 720). */
export const GAME_MIN_W = 960;
export const GAME_MAX_W = 1280;

export const CELL = 52;
export const BOARD_W = CONFIG.cols * CELL;
export const BOARD_H = CONFIG.visibleRows * CELL;
export const BOARD_Y = Math.round((HEIGHT - BOARD_H) / 2);
/** Tahtayı saran ince altın çerçevenin kalınlığı. */
export const FRAME_PAD = 11;
/** Çerçeve dokusunda köşe süsleri için dış pay. */
export const FRAME_ORN = 16;

/** Sıradaki taşları taşıyan tılsım. */
export const AMULET_W = 88;
export const AMULET_H = 252;
export const AMULET_GEM = 44;
/** Tılsım ekranda bu oranda küçültülerek gösterilir. */
export const AMULET_SCALE = 0.72;

/** Sağ kenardaki dar sütun: tılsım, puan levhası, iksir şişesi göstergesi. */
export const SIDE_W = 128;
export const PLAQUE_W = 124;
export const PLAQUE_H = 76;
export const FLASK_W = 92;
export const FLASK_H = 128;
/** Simge düğmelerin çapı. */
export const ICON_D = 42;

export const FONT = 'Lora, Georgia, "Times New Roman", serif';
export const INK = '#2b1a0c';

/** Menüdeki profil kartları. */
export const CARD_H = 356;
export const CARD_W = Math.round(CARD_H * 0.4955);
export const CARD_PAD = 10;

/**
 * Oyun ekranının yerleşimi. Genişlik daraldıkça önce dekor alanı küçülür;
 * tahta, hücre boyu ve sağ sütundaki göstergeler aynı boyda kalır.
 */
export interface GameLayout {
  W: number;
  /** Ayna yerleşim: cadı sağda, tahta ortada, gösterge sütunu solda. */
  mirrored: boolean;
  boardX: number;
  boardY: number;
  boardR: number;
  /** Cadının ayaklarının bastığı nokta ve ölçeği. */
  witchX: number;
  feetY: number;
  witchScale: number;
  /** Duvarla taş zeminin birleştiği çizgi. */
  floorY: number;
  /** Cadının üstündeki simge düğmeler (Duraklat, Yeniden Başla, Ana Menü). */
  iconXs: [number, number, number];
  iconY: number;
  /** Sağ kenardaki sütunun merkezi. */
  sideX: number;
  /** Tılsımın asıldığı dal noktası ve tılsımın üst ucu (ölçeksiz). */
  hangY: number;
  amuletTop: number;
  plaqueY: number;
  flaskY: number;
  /** Sol duvarda fenerli kısa raf. */
  leftWall: { x0: number; x1: number };
  leftShelfEnd: number;
  /** Tahta ile sağ sütun arasındaki serbest duvar (pencere için); dar ekranda yoktur. */
  rightWall: { x0: number; x1: number } | null;
  colX(c: number): number;
  rowY(r: number): number;
}

export function computeGameLayout(width: number): GameLayout {
  const W = Math.round(Math.min(GAME_MAX_W, Math.max(GAME_MIN_W, width)));
  const extra = W - GAME_MIN_W;
  const boardX = Math.round(380 + extra * 0.375);
  const boardY = BOARD_Y;
  const boardR = boardX + BOARD_W;
  const leftEnd = boardX - FRAME_PAD - 22;
  const witchX = Math.round(leftEnd / 2 + 4);
  const sideX = W - 12 - SIDE_W / 2;
  const icon0 = Math.max(witchX - 54, 132);
  const rightStart = boardR + FRAME_PAD + FRAME_ORN + 12;
  const rightEnd = sideX - SIDE_W / 2 - 10;
  return {
    W,
    mirrored: false,
    boardX,
    boardY,
    boardR,
    witchX,
    feetY: 694,
    witchScale: 0.63 + 0.03 * (extra / (GAME_MAX_W - GAME_MIN_W)),
    floorY: 598,
    iconXs: [icon0, icon0 + 54, icon0 + 108],
    iconY: 66,
    sideX,
    hangY: 30,
    amuletTop: 62,
    plaqueY: 296,
    flaskY: 462,
    leftWall: { x0: 0, x1: leftEnd },
    leftShelfEnd: icon0 - 34,
    rightWall: rightEnd - rightStart >= 150 ? { x0: rightStart, x1: rightEnd } : null,
    colX: (c: number) => boardX + c * CELL + CELL / 2,
    rowY: (r: number) => boardY + (r - CONFIG.hiddenRows) * CELL + CELL / 2,
  };
}

/**
 * Yerleşimin yatay aynası. Atölye dokusu aynasız yerleşimle çizilir ve ters
 * çevrilerek gösterilir; tahtanın sütunları yine soldan sağa sayılır.
 */
export function mirrorLayout(L: GameLayout): GameLayout {
  const W = L.W;
  const boardX = W - L.boardR;
  const [a, b, c] = L.iconXs;
  return {
    ...L,
    mirrored: true,
    boardX,
    boardR: boardX + BOARD_W,
    witchX: W - L.witchX,
    iconXs: [W - c, W - b, W - a],
    sideX: W - L.sideX,
    leftWall: { x0: W - L.leftWall.x1, x1: W - L.leftWall.x0 },
    leftShelfEnd: W - L.leftShelfEnd,
    rightWall: L.rightWall ? { x0: W - L.rightWall.x1, x1: W - L.rightWall.x0 } : null,
    colX: (col: number) => boardX + col * CELL + CELL / 2,
  };
}
