/** Taş türleri. 0..5 normal mineraller, WITCH_EYE özel parça. */
export enum Gem {
  Amethyst = 0,
  Ruby = 1,
  Emerald = 2,
  Moonstone = 3,
  Amber = 4,
  Obsidian = 5,
  WitchEye = 6,
}

export const NORMAL_GEMS: readonly Gem[] = [
  Gem.Amethyst,
  Gem.Ruby,
  Gem.Emerald,
  Gem.Moonstone,
  Gem.Amber,
  Gem.Obsidian,
];

/** Izgarada boş hücre `null`. */
export type Cell = Gem | null;

export interface CellPos {
  r: number;
  c: number;
}

export interface ClearedGem extends CellPos {
  gem: Gem;
}

export interface FallMove {
  c: number;
  fromR: number;
  toR: number;
  gem: Gem;
}

/** Çekirdeğin görüntü katmanına bildirdiği olaylar. */
export type GameEvent =
  | { type: 'spawn' }
  | { type: 'move'; dir: -1 | 1 }
  | { type: 'rotate' }
  | { type: 'land' }
  | { type: 'lock'; cells: ClearedGem[] }
  | { type: 'clear'; gems: ClearedGem[]; chain: number; points: number; witchEye: boolean }
  | { type: 'collapse'; moves: FallMove[]; durationMs: number }
  | { type: 'levelUp'; level: number }
  | { type: 'gameOver' };

export type Phase = 'falling' | 'clearing' | 'collapsing' | 'gameOver';
