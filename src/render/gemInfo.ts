import { Gem } from '../core/types';

export interface GemInfo {
  /** Doku anahtarı ve görsel dosya adı için. */
  id: string;
  name: string;
  base: string;
  light: string;
  dark: string;
  /** Parçacık rengi (0xRRGGBB). */
  particle: number;
}

export const GEM_INFO: Record<Gem, GemInfo> = {
  [Gem.Amethyst]: { id: 'amethyst', name: 'Ametist', base: '#7b3fb0', light: '#d2adff', dark: '#250b3d', particle: 0xb07ae8 },
  [Gem.Ruby]: { id: 'ruby', name: 'Lal', base: '#b0122a', light: '#ff7a88', dark: '#33030c', particle: 0xe0384f },
  [Gem.Emerald]: { id: 'emerald', name: 'Zümrüt', base: '#138a52', light: '#8af0bb', dark: '#022a17', particle: 0x3fd08a },
  [Gem.Moonstone]: { id: 'moonstone', name: 'Ay Taşı', base: '#c9d1e0', light: '#ffffff', dark: '#5f6884', particle: 0xdde6ff },
  [Gem.Amber]: { id: 'amber', name: 'Kehribar', base: '#d98a1c', light: '#ffd98a', dark: '#5c2b03', particle: 0xf2a93b },
  [Gem.Obsidian]: { id: 'obsidian', name: 'Obsidyen', base: '#1d1c26', light: '#9a9ab4', dark: '#000000', particle: 0x6d6d88 },
  [Gem.WitchEye]: { id: 'witch_eye', name: 'Cadı Gözü', base: '#cfe8e0', light: '#ffffff', dark: '#3b4a58', particle: 0xb8ffe0 },
};

export const gemTextureKey = (gem: Gem) => `gem_${GEM_INFO[gem].id}`;
