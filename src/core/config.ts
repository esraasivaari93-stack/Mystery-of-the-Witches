/** Oyun kuralları ve zamanlamaları. Dengeleme bu dosyadan yapılır. */
export const CONFIG = {
  cols: 6,
  /** Görünen satır sayısı. */
  visibleRows: 13,
  /** Üstte görünmeyen giriş satırları. */
  hiddenRows: 3,
  /** Parçanın doğduğu sütun. */
  spawnCol: 2,

  /** Yere değdikten sonra kilitlenmeden önceki süre (ms). */
  lockDelayMs: 500,
  /** Yerdeyken hareket/döndürme ile kilit süresi en fazla kaç kez sıfırlanır. */
  maxLockResets: 12,

  /** Silinme süresi (ms): asadan büyü çıkar, taşa ulaşır, taş patlar. */
  clearMs: 720,
  /** Yığılmada taşların yerçekimi ivmesi (hücre / s²). */
  collapseGravity: 60,
  /** Yığılma sonrası küçük oturma payı (ms). */
  collapseSettleMs: 90,

  /** Seviye atlamak için silinmesi gereken taş sayısı. */
  gemsPerLevel: 30,
  /** Yumuşak düşüş hızı (hücre / s). */
  softDropSpeed: 20,

  /** Cadı Gözü kaç parçada bir gelir (aralık). */
  witchEyeMin: 35,
  witchEyeMax: 45,
} as const;

export const TOTAL_ROWS = CONFIG.visibleRows + CONFIG.hiddenRows;

/** Seviyeye göre normal düşüş hızı (hücre / s). Yumuşak bir eğri. */
export function fallSpeedForLevel(level: number): number {
  return Math.min(1.1 * Math.pow(1.17, level - 1), 14);
}

/** Seviyeye göre oyundaki taş çeşidi sayısı. */
export function gemTypesForLevel(level: number): number {
  if (level < 3) return 4;
  if (level < 6) return 5;
  return 6;
}

/** Yerçekimiyle d hücre düşmenin süresi (ms). */
export function collapseDurationMs(distance: number): number {
  if (distance <= 0) return 0;
  return Math.sqrt((2 * distance) / CONFIG.collapseGravity) * 1000;
}

/** Cadının dört aşaması: bu seviyelere ulaşınca bir sonraki aşamaya geçer. */
export const STAGE_LEVELS = [1, 4, 7, 10] as const;

/** Seviyeye göre cadının aşaması (0..3). */
export function stageForLevel(level: number): number {
  let s = 0;
  for (let i = 0; i < STAGE_LEVELS.length; i++) if (level >= STAGE_LEVELS[i]) s = i;
  return s;
}
