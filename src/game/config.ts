/**
 * Central gameplay economy / capacity configuration.
 * Keep every tunable value here so pricing is never duplicated in components.
 */
export const GAME_CONFIG = {
  /** Temporary waiting slots every level starts with. */
  baseTemporarySlots: 3,
  /** Hard cap for temporary waiting slots (base + purchased). */
  maxTemporarySlots: 4,
  /** Number of spool positions inside one collection box. */
  collectionBoxCapacity: 3,
  /** Number of yarn strands that can accumulate into one temporary slot. */
  temporaryStrandCapacity: 3,
  /** How many collection boxes are visible at once. */
  activeCollectionBoxLimit: 4,
  /** Price of each additional temporary slot, indexed by purchase count. */
  additionalSlotPrices: [100, 150, 200] as const,
  /** One-time achievement bonus for earning three stars on a level. */
  threeStarAchievementReward: 50,
  /** Safe starting and maximum camera zoom for keeping the sculpture interactive. */
  defaultCameraZoom: 45,
  maxCameraZoom: 100,
  /** Starting coin balance for a brand-new player. */
  startingCoins: 1250,
} as const

export function getAdditionalSlotPrice(purchaseCount: number) {
  const prices = GAME_CONFIG.additionalSlotPrices
  return prices[Math.min(Math.max(0, purchaseCount), prices.length - 1)]
}

/** Signature wool colours used across the knitted sculptures. */
export const WOOL_COLORS = {
  pink: '#ef7899',
  rose: '#f27a99',
  blue: '#53c1d1',
  green: '#72bd6b',
  mint: '#79c995',
  orange: '#ed913f',
  yellow: '#f0c64f',
  cream: '#f4dfb7',
  white: '#f7f4ea',
  purple: '#9b88d7',
  red: '#e75d67',
  berry: '#d82f3b',
  brown: '#a9744f',
  cocoa: '#70452d',
  navy: '#2f3d5a',
  terracotta: '#b5794a',
} as const
