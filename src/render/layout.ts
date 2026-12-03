import { CONFIG } from '../core/config';

/** Sanal çözünürlük; ekrana orantılı ölçeklenir. */
export const WIDTH = 1280;
export const HEIGHT = 720;

export const CELL = 46;
export const BOARD_W = CONFIG.cols * CELL;
export const BOARD_H = CONFIG.visibleRows * CELL;
export const BOARD_X = 444;
export const BOARD_Y = Math.round((HEIGHT - BOARD_H) / 2);
export const FRAME_PAD = 26;

/** Sol taraftaki cadı portresi (görsel oranı ~1:2). */
export const PORTRAIT_H = 636;
export const PORTRAIT_W = Math.round(PORTRAIT_H * 0.4955);
export const PORTRAIT_X = 210; // merkez
export const PORTRAIT_Y = HEIGHT / 2;
export const PORTRAIT_PAD = 14;

/** Sağdaki bilgi sütununun merkezi. */
export const HUD_X = 1000;

/** Izgara satırının (gizli satırlar dahil) ekrandaki merkez y'si. */
export const rowY = (r: number) => BOARD_Y + (r - CONFIG.hiddenRows) * CELL + CELL / 2;
export const colX = (c: number) => BOARD_X + c * CELL + CELL / 2;

export const FONT = 'Georgia, "Times New Roman", serif';
export const INK = '#2b1a0c';

/** Menüdeki profil kartları. */
export const CARD_H = 356;
export const CARD_W = Math.round(CARD_H * 0.4955);
export const CARD_PAD = 10;
