import { Gem } from '../core/types';

/** Taşın çizim biçimi. Her takımda altı taşın silueti birbirinden farklıdır (renk körlüğü için). */
export type GemShape =
  | 'hex'
  | 'prism'
  | 'teardrop'
  | 'emerald'
  | 'shard'
  | 'leaf'
  | 'round'
  | 'cushion'
  | 'sunburst'
  | 'trillion'
  | 'oval'
  | 'cabochon'
  | 'turquoise'
  | 'starSapphire'
  | 'crescent'
  | 'pearl'
  | 'blob'
  | 'eye';

export interface GemStyle {
  id: string;
  name: string;
  shape: GemShape;
  base: string;
  light: string;
  dark: string;
  /** Kırılma parçacıkları ve toz bulutu rengi. */
  particle: number;
}

export interface WitchStage {
  /** Görselde asanın ucunun konumu (0..1, görsele göre). Büyü buradan çıkar. */
  tip: [number, number];
  /** Aşama görselinin boyutu ve dekupe figürün o görselden kesildiği kutu (x0, y0, x1, y1). */
  src: [number, number];
  crop: [number, number, number, number];
}

export interface Backdrop {
  name: string;
  /** public/assets/profiles/<profil>/ altındaki dosya adı (uzantısız). */
  file: string;
}

export interface Profile {
  id: 'forest' | 'moon' | 'sun';
  name: string;
  epithet: string;
  description: string;
  /** Büyü ışığının rengi. */
  magic: number;
  /** Menü ve vurgu yazı rengi. */
  accent: string;
  gems: [GemStyle, GemStyle, GemStyle, GemStyle, GemStyle, GemStyle];
  witchEye: GemStyle;
  stages: [WitchStage, WitchStage, WitchStage, WitchStage];
  backdrops: [Backdrop, Backdrop, Backdrop];
}

/** Bütün cadılar (ileride satın alınabilir karakterler olarak geri açılabilir). */
export const ALL_PROFILES: Profile[] = [
  {
    id: 'forest',
    name: 'Orman Cadısı',
    epithet: 'Üvez dalının bekçisi',
    description: 'Sonbahar ormanlarında şifalı otlar toplar. Asasındaki yeşil kristal toprağın gücünü taşır.',
    magic: 0x9dff6e,
    accent: '#b6f08a',
    gems: [
      { id: 'emerald_leaf', name: 'Zümrüt Yaprağı', shape: 'leaf', base: '#1f8a4c', light: '#9cf0b8', dark: '#052a14', particle: 0x46d17c },
      { id: 'rowan_garnet', name: 'Üvez Lalı', shape: 'round', base: '#c0242c', light: '#ff8a80', dark: '#3a0508', particle: 0xf04a4a },
      { id: 'amber', name: 'Kehribar', shape: 'blob', base: '#d98a1c', light: '#ffd98a', dark: '#5c2b03', particle: 0xf2a93b },
      { id: 'rock_crystal', name: 'Dağ Kristali', shape: 'prism', base: '#c9d8e2', light: '#ffffff', dark: '#5d6f7c', particle: 0xe8f4ff },
      { id: 'turquoise', name: 'Turkuaz', shape: 'turquoise', base: '#36a3b8', light: '#a8f0f5', dark: '#0d3e48', particle: 0x5fd3e0 },
      { id: 'jet', name: 'Kara Kehribar', shape: 'shard', base: '#24201c', light: '#9c9284', dark: '#000000', particle: 0x7a6e60 },
    ],
    witchEye: { id: 'eye', name: 'Cadı Gözü', shape: 'eye', base: '#d6ecd0', light: '#ffffff', dark: '#3b4a38', particle: 0xc8ffb0 },
    backdrops: [
      { name: 'Eğrelti Serası', file: 'bg1' },
      { name: 'Meşe Kütüphanesi', file: 'bg2' },
      { name: 'Ay Işığında Huş Ormanı', file: 'bg3' },
    ],
    stages: [
      { tip: [0.88, 0.17], src: [440, 887], crop: [0, 53, 440, 885] },
      { tip: [0.84, 0.14], src: [436, 887], crop: [1, 2, 436, 867] },
      { tip: [0.86, 0.14], src: [437, 887], crop: [0, 1, 429, 885] },
      { tip: [0.86, 0.14], src: [440, 887], crop: [4, 0, 439, 867] },
    ],
  },
  {
    id: 'moon',
    name: 'Ay Cadısı',
    epithet: 'Mor salkımların kâhini',
    description: 'Yıkık manastırın gölgesinde yıldızları okur. Hilal asası ametistle parlar.',
    magic: 0xc77dff,
    accent: '#dcb4ff',
    gems: [
      { id: 'amethyst', name: 'Ametist', shape: 'hex', base: '#7b3fb0', light: '#d2adff', dark: '#250b3d', particle: 0xb07ae8 },
      { id: 'moonstone', name: 'Ay Taşı', shape: 'crescent', base: '#c9d1e0', light: '#ffffff', dark: '#5f6884', particle: 0xdde6ff },
      { id: 'ruby', name: 'Lal', shape: 'teardrop', base: '#b0122a', light: '#ff7a88', dark: '#33030c', particle: 0xe0384f },
      { id: 'star_sapphire', name: 'Yıldız Safiri', shape: 'starSapphire', base: '#2948b8', light: '#9fb4ff', dark: '#0a1440', particle: 0x5a7cff },
      { id: 'citrine', name: 'Sitrin', shape: 'cushion', base: '#e0b020', light: '#fff0a0', dark: '#5a3a00', particle: 0xffd24a },
      { id: 'obsidian', name: 'Obsidyen', shape: 'shard', base: '#1d1c26', light: '#9a9ab4', dark: '#000000', particle: 0x6d6d88 },
    ],
    witchEye: { id: 'eye', name: 'Cadı Gözü', shape: 'eye', base: '#e0d4f0', light: '#ffffff', dark: '#3e3458', particle: 0xe0c0ff },
    backdrops: [
      { name: 'Ametist Mağarası', file: 'bg1' },
      { name: 'Hilal Gölü', file: 'bg2' },
      { name: 'Yıldız Gözlemevi', file: 'bg3' },
    ],
    stages: [
      { tip: [0.84, 0.29], src: [436, 887], crop: [9, 63, 433, 885] },
      { tip: [0.17, 0.18], src: [441, 887], crop: [11, 8, 441, 867] },
      { tip: [0.17, 0.15], src: [441, 887], crop: [0, 0, 441, 886] },
      { tip: [0.19, 0.15], src: [435, 887], crop: [0, 2, 427, 886] },
    ],
  },
  {
    id: 'sun',
    name: 'Güneş Cadısı',
    epithet: 'Şafak ışığının taşıyıcısı',
    description: 'Papatya kırlarında güneşin ilk ışığını toplar. Asasındaki küre gün ışığıyla dolar.',
    magic: 0xffd36a,
    accent: '#ffe6a8',
    gems: [
      { id: 'sunstone', name: 'Güneş Taşı', shape: 'sunburst', base: '#e2672a', light: '#ffc27a', dark: '#5a1a05', particle: 0xff8a3d },
      { id: 'golden_topaz', name: 'Altın Topaz', shape: 'emerald', base: '#e8b830', light: '#fff3b0', dark: '#6a4a05', particle: 0xffd84a },
      { id: 'pearl', name: 'İnci', shape: 'pearl', base: '#e9e2d4', light: '#ffffff', dark: '#8a8070', particle: 0xfff6e6 },
      { id: 'peridot', name: 'Peridot', shape: 'oval', base: '#8cc63a', light: '#e2ff9a', dark: '#2a4a08', particle: 0xb4ec5a },
      { id: 'aquamarine', name: 'Akuamarin', shape: 'trillion', base: '#5fb8e0', light: '#d8f6ff', dark: '#14465e', particle: 0x8ad8ff },
      { id: 'tanzanite', name: 'Tanzanit', shape: 'teardrop', base: '#6a4ac8', light: '#c8b4ff', dark: '#1c0e4a', particle: 0x9a7cff },
    ],
    witchEye: { id: 'eye', name: 'Cadı Gözü', shape: 'eye', base: '#f4ead0', light: '#ffffff', dark: '#5a4a28', particle: 0xffe6a0 },
    backdrops: [
      { name: 'Nar Bahçesi', file: 'bg1' },
      { name: 'Bakır Demirhane', file: 'bg2' },
      { name: 'Kızıl Simyahane', file: 'bg3' },
    ],
    stages: [
      { tip: [0.87, 0.13], src: [441, 887], crop: [0, 56, 436, 840] },
      { tip: [0.85, 0.12], src: [436, 887], crop: [0, 28, 436, 859] },
      { tip: [0.85, 0.12], src: [437, 887], crop: [0, 6, 437, 864] },
      { tip: [0.85, 0.12], src: [439, 887], crop: [0, 0, 437, 866] },
    ],
  },
];

/**
 * Oyunda şu an açık olan cadılar. Geliştirme tek cadı (Ay Cadısı, esmer) üzerinden sürüyor;
 * diğerlerinin kodu ve görselleri duruyor, buraya eklenince yeniden görünürler.
 */
export const ACTIVE_PROFILE_IDS = ['moon'];
export const PROFILES: Profile[] = ALL_PROFILES.filter((p) => ACTIVE_PROFILE_IDS.includes(p.id));

export const DEFAULT_PROFILE = PROFILES[0];

/** Tek cadı açıksa cadı seçme ekranı atlanır. */
export const HAS_SELECT = PROFILES.length > 1;

export function getProfile(id: string | undefined): Profile {
  return PROFILES.find((p) => p.id === id) ?? DEFAULT_PROFILE;
}

export function gemStyle(profile: Profile, gem: Gem): GemStyle {
  return gem === Gem.WitchEye ? profile.witchEye : profile.gems[gem];
}

export const gemTextureKey = (profile: Profile, gem: Gem) => `gem_${profile.id}_${gemStyle(profile, gem).id}`;
/** Arka planı ayıklanmış, atölyede ayakta duran cadı ve kedisi. */
export const stageTextureKey = (profile: Profile, stage: number) => `witch_${profile.id}_${stage + 1}`;
export const backgroundKey = (profile: Profile, index: number) => `bg_${profile.id}_${index + 1}`;
export const backgroundThumbKey = (profile: Profile, index: number) => `bgthumb_${profile.id}_${index + 1}`;

// ---------------------------------------------------------------- kalıcı tercihler

const PROFILE_KEY = 'motw_profile';

export function loadProfileId(): string | undefined {
  try {
    return localStorage.getItem(PROFILE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveProfileId(id: string) {
  try {
    localStorage.setItem(PROFILE_KEY, id);
  } catch {
    /* depolama kapalı olabilir */
  }
}

export function loadBest(profile: Profile): number {
  try {
    return Number(localStorage.getItem(`motw_best_${profile.id}`)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(profile: Profile, v: number) {
  try {
    localStorage.setItem(`motw_best_${profile.id}`, String(v));
  } catch {
    /* depolama kapalı olabilir */
  }
}

export function loadBackdrop(profile: Profile): number {
  try {
    const v = Number(localStorage.getItem(`motw_bg_${profile.id}`));
    return v >= 0 && v < profile.backdrops.length ? v : 0;
  } catch {
    return 0;
  }
}

export function saveBackdrop(profile: Profile, index: number) {
  try {
    localStorage.setItem(`motw_bg_${profile.id}`, String(index));
  } catch {
    /* depolama kapalı olabilir */
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem('motw_muted') === '1';
  } catch {
    return false;
  }
}

export function saveMuted(v: boolean) {
  try {
    localStorage.setItem('motw_muted', v ? '1' : '0');
  } catch {
    /* depolama kapalı olabilir */
  }
}
