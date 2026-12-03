import { CONFIG } from '../core/config';

/** Sanal çözünürlük; ekrana orantılı ölçeklenir. */
export const WIDTH = 1280;
export const HEIGHT = 720;

export const CELL = 46;
export const BOARD_W = CONFIG.cols * CELL;
export const BOARD_H = CONFIG.visibleRows * CELL;
export const BOARD_X = Math.round(WIDTH / 2 - BOARD_W / 2);
export const BOARD_Y = Math.round((HEIGHT - BOARD_H) / 2);
export const FRAME_PAD = 26;

/** Izgara satırının (gizli satırlar dahil) ekrandaki merkez y'si. */
export const rowY = (r: number) => BOARD_Y + (r - CONFIG.hiddenRows) * CELL + CELL / 2;
export const colX = (c: number) => BOARD_X + c * CELL + CELL / 2;

export const FONT = 'Georgia, "Times New Roman", serif';
export const INK = '#2b1a0c';
