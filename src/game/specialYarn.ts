export type SpecialYarnType = 'golden' | 'rainbow' | 'frozen' | 'mystery' | 'elastic' | 'locked' | 'sticky'

export type SpecialYarnEffect = {
  /** Bonus coins awarded when collected */
  coinBonus: number
  /** Whether the strand counts as any color when sorting */
  wildColor: boolean
  /** Whether the strand is immovable until unlocked by a tool */
  requiresTool: 'hammer' | 'scissors' | 'brush' | null
  /** Whether pulling this strand also pulls the next one */
  pullsNext: boolean
  /** Whether this strand re-blocks a previously unblocked strand */
  reBlocks: boolean
  /** Whether the identity (color) is hidden until collected */
  hiddenColor: boolean
  /** Whether this strand sticks to the temporary slot and needs an extra sort action */
  sticky: boolean
}

export const SPECIAL_YARN_EFFECTS: Record<SpecialYarnType, SpecialYarnEffect> = {
  golden:  { coinBonus: 50,  wildColor: false, requiresTool: null,       pullsNext: false, reBlocks: false, hiddenColor: false, sticky: false },
  rainbow: { coinBonus: 20,  wildColor: true,  requiresTool: null,       pullsNext: false, reBlocks: false, hiddenColor: false, sticky: false },
  frozen:  { coinBonus: 0,   wildColor: false, requiresTool: 'hammer',   pullsNext: false, reBlocks: false, hiddenColor: false, sticky: false },
  mystery: { coinBonus: 30,  wildColor: false, requiresTool: null,       pullsNext: false, reBlocks: false, hiddenColor: true,  sticky: false },
  elastic: { coinBonus: 0,   wildColor: false, requiresTool: null,       pullsNext: true,  reBlocks: false, hiddenColor: false, sticky: false },
  locked:  { coinBonus: 0,   wildColor: false, requiresTool: 'scissors', pullsNext: false, reBlocks: false, hiddenColor: false, sticky: false },
  sticky:  { coinBonus: 0,   wildColor: false, requiresTool: null,       pullsNext: false, reBlocks: true,  hiddenColor: false, sticky: true  },
}

export function getSpecialEffect(type: SpecialYarnType | undefined): SpecialYarnEffect | null {
  return type ? SPECIAL_YARN_EFFECTS[type] : null
}
