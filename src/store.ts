import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getLevelDefinition, levels } from './game/levels'
import { createYarnStrands, getSculptureHeight, type YarnStrandDefinition } from './game/strandData'
import { getSpecialEffect } from './game/specialYarn'
import type { SpecialYarnType } from './game/specialYarn'
import { GAME_CONFIG, getAdditionalSlotPrice } from './game/config'

export type Screen = 'menu' | 'game' | 'settings' | 'levels' | 'shop' | 'daily'
export type GraphicsQuality = 'high' | 'balanced' | 'low'
export type StrandUnravelState = 'idle' | 'selected' | 'unravelling' | 'collected'
export type StrandCollectionState = 'available' | 'pending' | 'temporary' | 'collected'
export type StrandAccessibilityState = 'accessible' | 'blocked'
export type YarnStrandProgress = { accessibilityState: StrandAccessibilityState; unravelState: StrandUnravelState; collectionState: StrandCollectionState }
export type TemporaryYarnSlot = string[]
export type CollectionBox = { id: string; color: string; target: number; strandIds: string[]; status: 'available' | 'partial' | 'completed'; bonus?: boolean }
export type CollectionTarget = { boxId: string; spoolIndex: number } | null
export type WaitingYarnTransfer = { strandId: string; slotIndex: number; boxId: string; spoolIndex: number; key: number }
type PullDestination = { kind: 'box'; boxId: string } | { kind: 'temporary'; slotIndex: number }
export type DragTarget = { strandId: string; destination: PullDestination; valid: boolean } | null
type ToolAnimation = ToolId | 'magic-box'

export const boosterCosts = { magicBox: 100, newHole: getAdditionalSlotPrice(0), extraBox: 300 } as const
export type ToolId = 'hammer' | 'scissors' | 'broom'
export const toolCosts: Record<ToolId, number> = { hammer: 120, scissors: 150, broom: 150 }
export type ToolInventory = Record<ToolId, number>
function normalizeToolInventory(value: unknown): ToolInventory {
  const saved = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const count = (raw: unknown, fallback: number) => typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : fallback
  return {
    hammer: count(saved.hammer, 1),
    scissors: count(saved.scissors, 1),
    broom: count(saved.broom ?? saved.brush, 2),
  }
}
export type HintState = { strandId: string | null; key: number }
export type UndoSnapshot = { strandStates: Record<string, import('./store').YarnStrandProgress>; availableStrands: string[]; temporarySlots: TemporaryYarnSlot[]; unravelledStrands: string[]; collectedStrands: string[]; remainingObjectives: Record<string, number>; collectionBoxes: Record<string, CollectionBox>; activeBoxIds: string[]; queuedBoxIds: string[]; completedBoxIds: string[]; specialYarnStates: SpecialYarnState; toolInventory: ToolInventory; coins: number; moves: number; mistakes: number }
export type SpecialYarnState = Record<string, SpecialYarnType>
export const BASE_TEMPORARY_SLOTS = GAME_CONFIG.baseTemporarySlots
export const MAX_TEMPORARY_SLOTS = GAME_CONFIG.maxTemporarySlots
export const TEMPORARY_STRAND_CAPACITY = GAME_CONFIG.temporaryStrandCapacity
const ACTIVE_BOX_LIMIT = GAME_CONFIG.activeCollectionBoxLimit
let lastSlotPurchaseAt = 0

// Estimate how deep into the sculpture each colour first appears. Ordering
// collection boxes by this depth keeps the active row relevant to the yarn the
// player can actually reach, preventing deadlocks where every active box only
// matches blocked strands.
function computeColorDepths(strands: YarnStrandDefinition[]) {
  const depth = new Map<string, number>()
  for (const strand of strands) depth.set(strand.id, strand.connectionIds.length === 0 ? 0 : Number.POSITIVE_INFINITY)
  for (let pass = 0; pass <= strands.length; pass++) {
    let changed = false
    for (const strand of strands) {
      if (!strand.connectionIds.length) continue
      let next = 0, ready = true
      for (const dependencyId of strand.connectionIds) {
        const dependencyDepth = depth.get(dependencyId) ?? Number.POSITIVE_INFINITY
        if (!Number.isFinite(dependencyDepth)) { ready = false; break }
        next = Math.max(next, dependencyDepth)
      }
      if (ready && next + 1 < (depth.get(strand.id) ?? Number.POSITIVE_INFINITY)) {
        depth.set(strand.id, next + 1)
        changed = true
      }
    }
    if (!changed) break
  }
  const colorDepth: Record<string, number> = {}
  for (const strand of strands) {
    const value = depth.get(strand.id) ?? Number.POSITIVE_INFINITY
    colorDepth[strand.color] = Math.min(colorDepth[strand.color] ?? Number.POSITIVE_INFINITY, value)
  }
  return colorDepth
}

function createRuntime(levelId: number, bonusSlots = 0, extraBoxColors: string[] = []) {
  const definition = getLevelDefinition(levelId)
  const yarnStrands = createYarnStrands(definition.layers, definition.dependencyStyle, { layerAware: true, parallelCourses: true })
  const strandStates = Object.fromEntries(yarnStrands.map(strand => {
    const accessible = strand.connectionIds.length === 0
    return [strand.id, { accessibilityState: accessible ? 'accessible' : 'blocked', unravelState: 'idle', collectionState: 'available' } satisfies YarnStrandProgress]
  })) as Record<string, YarnStrandProgress>
  const collectionBoxes: Record<string, CollectionBox> = {}
  const boxOrder: string[] = []
  const colorDepth = computeColorDepths(yarnStrands)
  const shuffle = <T,>(items: T[]) => {
    const arr = [...items]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
  const depthBuckets = new Map<number, Array<[string, number]>>()
  for (const entry of Object.entries(definition.targetCounts)) {
    const tier = Math.min(3, Math.floor(colorDepth[entry[0]] ?? 0))
    depthBuckets.set(tier, [...(depthBuckets.get(tier) ?? []), entry])
  }
  const orderedTargets = [...depthBuckets.keys()]
    .sort((a, b) => a - b)
    .flatMap(tier => shuffle(depthBuckets.get(tier) ?? []))
  const boxQueues: string[][] = []
  for (const [color, total] of orderedTargets) {
    let remaining = total, index = 0
    const colorBoxes: string[] = []
    while (remaining > 0) {
      // Consolidate remainder into fewer boxes (keep target 3 where possible so box count stays low).
      const target = Math.min(3, remaining)
      const id = `box-${color.slice(1)}-${index + 1}`
      collectionBoxes[id] = { id, color, target, strandIds: [], status: 'available' }
      colorBoxes.push(id)
      remaining -= target
      index++
    }
    boxQueues.push(colorBoxes)
  }
  // Fill initial active baskets with up to 4 distinct shallowest-depth colors so
  // players always have immediate matching boxes without clogging waiting slots.
  const initialLeads = boxQueues.slice(0, ACTIVE_BOX_LIMIT).map(q => q.shift()).filter((id): id is string => Boolean(id))
  const secondaryLeads = boxQueues.slice(ACTIVE_BOX_LIMIT).map(q => q.shift()).filter((id): id is string => Boolean(id))
  const remainingBoxes = shuffle(boxQueues.flat())
  boxOrder.push(...initialLeads, ...secondaryLeads, ...remainingBoxes)
  ;[...definition.initialExtraBoxColors, ...extraBoxColors].forEach((color, index) => {
    const parentId = boxOrder.find(id => collectionBoxes[id].color === color && collectionBoxes[id].target >= 2)
    if (!parentId) return
    collectionBoxes[parentId] = { ...collectionBoxes[parentId], target: collectionBoxes[parentId].target - 1 }
    const id = `bonus-${color.slice(1)}-${index + 1}`
    collectionBoxes[id] = { id, color, target: 1, strandIds: [], status: 'available', bonus: true }
    boxOrder.push(id)
  })
  return {
    levelDefinition: definition, layers: definition.layers, sculptureHeight: getSculptureHeight(definition.layers), yarnStrands, strandStates,
    availableStrands: yarnStrands.map(strand => strand.id), selectedStrandId: null as string | null,
    pullDestinations: {} as Record<string, PullDestination>,
    unravelledStrands: [] as string[], collectedStrands: [] as string[],
    remainingObjectives: { ...definition.targetCounts }, collectionBoxes,
    activeBoxIds: boxOrder.slice(0, ACTIVE_BOX_LIMIT), queuedBoxIds: boxOrder.slice(ACTIVE_BOX_LIMIT), completedBoxIds: [] as string[],
    temporarySlots: Array.from({ length: Math.min(MAX_TEMPORARY_SLOTS, definition.temporarySlotCapacity + bonusSlots) }, () => [] as string[]) as TemporaryYarnSlot[],
    selectedTemporarySlot: null as number | null, extraBoxColors,
    collectionStatus: 'playing' as 'playing' | 'won' | 'failed', moves: 0, mistakes: 0,
    lastRewardCoins: 0, lastAchievementCoins: 0,
    recoveryOpen: false, recoveryKey: 0, lastCompletedBoxId: null as string | null,
    errorStrandId: null as string | null, errorFeedbackKey: 0, lastCollectedStrandId: null as string | null, collectionFeedbackKey: 0,
    lastSortedColor: null as string | null, boxFeedbackKey: 0,
    lastCollectionTarget: null as CollectionTarget,
    waitingYarnTransfers: [] as WaitingYarnTransfer[], waitingYarnTransferKey: 0,
    previewState: null as { sourceId: string; targetId: string } | null,
    dragTarget: null as DragTarget,
    collectionError: null as string | null, collectionErrorKey: 0,
    undoStack: [] as UndoSnapshot[],
    hintState: { strandId: null, key: 0 } as HintState,
    toolAnimating: null as ToolAnimation | null,
    pendingPowerPull: null as { tool: 'scissors' | 'hammer'; strandId: string; key: number } | null,
    specialYarnStates: {} as SpecialYarnState,
    brushRevealedIds: [] as string[],
  }
}

type Runtime = ReturnType<typeof createRuntime>

function unlockReadyStrands(
  yarnStrands: YarnStrandDefinition[],
  strandStates: Record<string, YarnStrandProgress>,
  unravelledStrands: string[],
  unlockLayerCourses: boolean,
) {
  const completed = new Set(unravelledStrands)
  const readyLayers = new Set<string>()
  if (unlockLayerCourses) {
    for (const strand of yarnStrands)
      if (strand.connectionIds.every(connectionId => completed.has(connectionId))) readyLayers.add(strand.layerId)
  }
  const nextStates = { ...strandStates }
  for (const strand of yarnStrands) {
    const progress = nextStates[strand.id]
    if (progress.accessibilityState === 'blocked'
      && (strand.connectionIds.every(connectionId => completed.has(connectionId))
        || (unlockLayerCourses && readyLayers.has(strand.layerId))))
      nextStates[strand.id] = { ...progress, accessibilityState: 'accessible' }
  }
  return nextStates
}

type PersistentProgress = { coins: number; level: number; unlockedLevels: number[]; completedLevels: number[]; levelStars: Record<number, number>; bonusSlots: number; slotPurchaseCount: number; extraBoxColors: string[]; lastDailyClaim: string | null; toolInventory: ToolInventory; musicEnabled: boolean; soundEnabled: boolean; musicVolume: number; soundVolume: number; particlesEnabled: boolean; graphicsQuality: GraphicsQuality }
type GameStore = Runtime & PersistentProgress & {
  screen: Screen; activeLevel: number
  setScreen: (screen: Screen) => void; setLevel: (level: number) => void; restartLevel: () => void
  continueLevel: () => boolean; setMusicEnabled: (enabled: boolean) => void; setSoundEnabled: (enabled: boolean) => void
  setMusicVolume: (volume: number) => void; setSoundVolume: (volume: number) => void; setParticlesEnabled: (enabled: boolean) => void; setGraphicsQuality: (quality: GraphicsQuality) => void
  selectStrand: (id: string, destination?: PullDestination) => boolean; beginUnravel: (id: string) => void; cancelUnravel: (id: string) => void; rejectStrand: (id: string) => void; clearError: (id: string) => void
  completeUnravel: (id: string) => void; selectTemporarySlot: (index: number) => void; sortToBox: (id: string) => boolean
  extractYarn: (id: string) => boolean; collectYarn: (boxId: string) => boolean; addYarnToWaitingSlot: (id: string) => boolean
  completeCollectionBox: (boxId: string) => void; transferWaitingYarn: () => void; addTemporarySlot: () => boolean
  continueWithAddedSlot: () => boolean
  retryLevel: () => void; checkLevelCompletion: () => void; checkSlotCapacity: () => boolean; closeRecovery: () => void
  pullDestinations: Record<string, PullDestination>
  beginPreview: (sourceId: string, targetId: string) => void; clearPreview: (sourceId: string) => void
  setDragTarget: (target: DragTarget) => void
  getCollectionBoxForStrand: (id: string) => string | null
  useMagicBox: (color?: string, fromRecovery?: boolean) => boolean; buyNewHole: () => boolean; useBroom: () => boolean; buyExtraBox: (color?: string) => boolean; claimDailyReward: () => boolean
  getTemporarySlotIndex: (strandId?: string) => number | null
  useHammer: (strandId: string) => boolean
  useScissors: (strandId: string) => boolean
  triggerScissorsPower: () => boolean
  triggerHammerPower: () => boolean
  clearPendingPowerPull: () => void
  continueWithAd: () => boolean
  rescueWithBox: () => boolean
  buyTool: (tool: ToolId) => boolean
  undo: () => boolean
  hint: () => string | null
}

function getWaitingTransferUpdate(state: Pick<Runtime, 'waitingYarnTransfers' | 'waitingYarnTransferKey'>, transfers: Omit<WaitingYarnTransfer, 'key'>[]) {
  if (!transfers.length) return { waitingYarnTransfers: state.waitingYarnTransfers, waitingYarnTransferKey: state.waitingYarnTransferKey }
  const keyedTransfers = transfers.map((transfer, index) => ({ ...transfer, key: state.waitingYarnTransferKey + index + 1 }))
  return { waitingYarnTransfers: keyedTransfers, waitingYarnTransferKey: state.waitingYarnTransferKey + transfers.length }
}

type BoxState = {
  collectionBoxes: Record<string, CollectionBox>
  activeBoxIds: string[]
  queuedBoxIds: string[]
  completedBoxIds: string[]
}

function reservedBoxCount(pullDestinations: Record<string, PullDestination>, boxId: string) {
  return Object.values(pullDestinations).filter(destination => destination.kind === 'box' && destination.boxId === boxId).length
}

function findActiveBox(
  boxes: Record<string, CollectionBox>,
  activeIds: string[],
  strand: YarnStrandDefinition,
  pullDestinations: Record<string, PullDestination> = {},
) {
  const isWild = getSpecialEffect(strand.specialYarn)?.wildColor
  return activeIds.find(id => {
    const box = boxes[id]
    return box && box.strandIds.length + reservedBoxCount(pullDestinations, id) < box.target && (box.color === strand.color || isWild)
  }) ?? null
}

function reservedTemporaryCount(pullDestinations: Record<string, PullDestination>, slotIndex: number) {
  return Object.values(pullDestinations).filter(destination => destination.kind === 'temporary' && destination.slotIndex === slotIndex).length
}

function isTemporarySlotFull(slot: TemporaryYarnSlot) {
  return slot.length >= TEMPORARY_STRAND_CAPACITY
}

function areTemporarySlotsFull(slots: TemporaryYarnSlot[]) {
  return slots.every(isTemporarySlotFull)
}

function findTemporarySlot(slots: TemporaryYarnSlot[], pullDestinations: Record<string, PullDestination>, preferredIndex: number | null = null) {
  if (preferredIndex !== null && preferredIndex >= 0 && preferredIndex < slots.length
    && slots[preferredIndex].length + reservedTemporaryCount(pullDestinations, preferredIndex) < TEMPORARY_STRAND_CAPACITY) return preferredIndex
  return slots.findIndex((slot, index) => slot.length + reservedTemporaryCount(pullDestinations, index) < TEMPORARY_STRAND_CAPACITY)
}

function getWaitingSlotColors(slots: TemporaryYarnSlot[], strands: YarnStrandDefinition[]) {
  const colors: string[] = []
  for (const slot of slots) {
    for (const id of slot) {
      const color = strands.find(s => s.id === id)?.color
      if (color && !colors.includes(color)) colors.push(color)
    }
  }
  return colors
}

function fillBox(state: BoxState, boxId: string, strandId: string, preferredColors: string[] = []) {
  const box = state.collectionBoxes[boxId]
  const strandIds = [...box.strandIds, strandId]
  const completed = strandIds.length >= box.target
  const collectionBoxes = { ...state.collectionBoxes, [boxId]: { ...box, strandIds, status: completed ? 'completed' as const : 'partial' as const } }
  const activeBoxIds = completed ? state.activeBoxIds.filter(id => id !== boxId) : [...state.activeBoxIds]
  const queuedBoxIds = [...state.queuedBoxIds]
  const completedBoxIds = completed ? [...state.completedBoxIds, boxId] : [...state.completedBoxIds]
  // When a box fills, prefer promoting a queued box matching waiting slot yarn
  // or the just-completed colour so players don't stall on buried boxes.
  if (completed) {
    const waitingMatchIndex = preferredColors.length
      ? queuedBoxIds.findIndex(id => preferredColors.includes(collectionBoxes[id]?.color ?? ''))
      : -1
    const sameColorIndex = waitingMatchIndex >= 0
      ? waitingMatchIndex
      : queuedBoxIds.findIndex(id => collectionBoxes[id]?.color === box.color)
    if (sameColorIndex >= 0) activeBoxIds.push(queuedBoxIds.splice(sameColorIndex, 1)[0])
  }
  while (activeBoxIds.length < ACTIVE_BOX_LIMIT && queuedBoxIds.length) activeBoxIds.push(queuedBoxIds.shift()!)
  return { collectionBoxes, activeBoxIds, queuedBoxIds, completedBoxIds, target: { boxId, spoolIndex: box.strandIds.length }, completed }
}

function transferWaitingYarn(
  slots: TemporaryYarnSlot[],
  strands: YarnStrandDefinition[],
  strandStates: Record<string, YarnStrandProgress>,
  collectedStrands: string[],
  remainingObjectives: Record<string, number>,
  boxState: BoxState,
  pullDestinations: Record<string, PullDestination> = {},
  specialYarnStates: SpecialYarnState = {},
) {
  const temporarySlots = slots.map(slot => [...slot])
  let nextStrandStates = { ...strandStates }
  let nextCollectedStrands = [...collectedStrands]
  let nextObjectives = { ...remainingObjectives }
  let nextSpecialYarnStates = { ...specialYarnStates }
  let nextBoxes = boxState
  let lastTarget: CollectionTarget = null
  let lastStrandId: string | null = null
  const transferPaths: Omit<WaitingYarnTransfer, 'key'>[] = []
  const totalWaiting = temporarySlots.reduce((total, slot) => total + slot.length, 0)
  let moved = true, transfers = 0, bonusCoins = 0
  const newlyStuck = new Set<string>()
  while (moved && transfers < totalWaiting) {
    moved = false
    for (let index = 0; index < temporarySlots.length; index++) {
      for (let position = 0; position < temporarySlots[index].length; position++) {
        const strandId = temporarySlots[index][position]
        const strand = strands.find(item => item.id === strandId)
        const boxId = strand && findActiveBox(nextBoxes.collectionBoxes, nextBoxes.activeBoxIds, strand, pullDestinations)
        if (!strand || !boxId) continue
        const effect = getSpecialEffect(strand.specialYarn)
        if (effect?.sticky && !nextSpecialYarnStates[strandId]) {
          nextSpecialYarnStates[strandId] = 'sticky'
          newlyStuck.add(strandId)
          continue
        }
        if (newlyStuck.has(strandId)) {
          continue
        }
        const result = fillBox(nextBoxes, boxId, strandId, getWaitingSlotColors(temporarySlots, strands))
        nextBoxes = result
        temporarySlots[index] = [...temporarySlots[index].slice(0, position), ...temporarySlots[index].slice(position + 1)]
        nextStrandStates[strandId] = { ...nextStrandStates[strandId], collectionState: 'collected' }
        nextCollectedStrands.push(strandId)
        bonusCoins += effect?.coinBonus ?? 0
        nextObjectives[result.collectionBoxes[boxId].color] = Math.max(0, (nextObjectives[result.collectionBoxes[boxId].color] ?? 0) - 1)
        lastTarget = result.target
        lastStrandId = strandId
        if (result.target) transferPaths.push({ strandId, slotIndex: index, ...result.target })
        transfers++
        moved = true
        break
      }
      if (moved) break
    }
  }
  return { temporarySlots, strandStates: nextStrandStates, collectedStrands: nextCollectedStrands, remainingObjectives: nextObjectives, specialYarnStates: nextSpecialYarnStates, ...nextBoxes, lastTarget, lastStrandId, transferPaths, transfers, bonusCoins }
}

function hasDirectMove(state: Pick<Runtime, 'yarnStrands' | 'strandStates' | 'temporarySlots' | 'collectionBoxes' | 'activeBoxIds' | 'pullDestinations'>) {
  return state.yarnStrands.some(strand => {
    const progress = state.strandStates[strand.id]
    // A strand only represents a valid move if the player can actually pull it
    // right now; blocked strands deeper in the sculpture do not count.
    return progress?.accessibilityState === 'accessible'
      && progress?.collectionState === 'available'
      && (findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, state.pullDestinations) !== null
        || findTemporarySlot(state.temporarySlots, state.pullDestinations) >= 0)
  })
}

function hasTransferableWaiting(state: Pick<Runtime, 'yarnStrands' | 'temporarySlots' | 'collectionBoxes' | 'activeBoxIds' | 'pullDestinations'>) {
  return state.temporarySlots.some(slot => slot.some(strandId => {
    const strand = state.yarnStrands.find(item => item.id === strandId)
    return strand ? findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, state.pullDestinations) !== null : false
  }))
}

function hasValidCollectionMove(state: Pick<Runtime, 'yarnStrands' | 'strandStates' | 'temporarySlots' | 'collectionBoxes' | 'activeBoxIds' | 'pullDestinations'>) {
  return hasDirectMove(state) || hasTransferableWaiting(state)
}

function scheduleElasticPull(get: () => GameStore, collectedIds: string[]) {
  const state = get()
  const triggersPull = collectedIds.some(id => {
    const strand = state.yarnStrands.find(item => item.id === id)
    return getSpecialEffect(strand?.specialYarn)?.pullsNext
  })
  if (!triggersPull) return
  window.setTimeout(() => {
    const current = get()
    const next = current.yarnStrands.find(strand => {
      const progress = current.strandStates[strand.id]
      return progress?.accessibilityState === 'accessible'
        && progress.collectionState === 'available'
        && (findActiveBox(current.collectionBoxes, current.activeBoxIds, strand, current.pullDestinations) !== null
          || findTemporarySlot(current.temporarySlots, current.pullDestinations) >= 0)
    })
    if (next) current.selectStrand(next.id)
  }, 400)
}

function createUndoSnapshot(state: GameStore): UndoSnapshot {
  return {
    strandStates: state.strandStates, availableStrands: state.availableStrands, temporarySlots: state.temporarySlots, unravelledStrands: state.unravelledStrands,
    collectedStrands: state.collectedStrands, remainingObjectives: state.remainingObjectives, collectionBoxes: state.collectionBoxes,
    activeBoxIds: state.activeBoxIds, queuedBoxIds: state.queuedBoxIds, completedBoxIds: state.completedBoxIds,
    specialYarnStates: state.specialYarnStates, toolInventory: state.toolInventory, coins: state.coins, moves: state.moves, mistakes: state.mistakes,
  }
}

function finishLevel(state: GameStore, collectedStrands: string[], remainingObjectives: Record<string, number>) {
  const rules = state.levelDefinition.completionRules
  const objectivesComplete = Object.values(remainingObjectives).every(value => value === 0)
  const allBoxesComplete = Object.values(state.collectionBoxes).every(box => box.status === 'completed')
  const allStrandsCollected = collectedStrands.length >= rules.targetCount
  // A level is only complete once every yarn is in a finished box. This also
  // guarantees no required yarn is left waiting or uncollected.
  const complete = allBoxesComplete && allStrandsCollected
    && (!rules.requireAllObjectives || objectivesComplete)
  if (!complete) return {
    collectionStatus: 'playing' as const, levelStars: state.levelStars, completedLevels: state.completedLevels,
    unlockedLevels: state.unlockedLevels, coins: state.coins,
    lastRewardCoins: state.lastRewardCoins, lastAchievementCoins: state.lastAchievementCoins,
  }
  const stars = state.mistakes <= rules.threeStarMistakes && state.moves <= rules.moveLimit ? 3 : state.mistakes <= rules.twoStarMistakes ? 2 : 1
  const previousStars = state.levelStars[state.level] ?? 0
  const levelStars = { ...state.levelStars, [state.level]: Math.max(previousStars, stars) }
  const completedLevels = state.completedLevels.includes(state.level) ? state.completedLevels : [...state.completedLevels, state.level]
  const nextLevel = state.level < levels.length ? state.level + 1 : null
  const unlockedLevels = nextLevel && !state.unlockedLevels.includes(nextLevel) ? [...state.unlockedLevels, nextLevel] : state.unlockedLevels
  const firstClear = !state.completedLevels.includes(state.level)
  const levelReward = firstClear ? state.levelDefinition.reward.coins : 0
  const achievementReward = stars === 3 && previousStars < 3 ? GAME_CONFIG.threeStarAchievementReward : 0
  return {
    collectionStatus: 'won' as const, levelStars, completedLevels, unlockedLevels,
    coins: state.coins + levelReward + achievementReward,
    lastRewardCoins: levelReward, lastAchievementCoins: achievementReward,
  }
}

export const useGameStore = create<GameStore>()(persist((set, get) => ({
 ...createRuntime(1), screen: 'menu', coins: GAME_CONFIG.startingCoins, level: 1, activeLevel: 1, unlockedLevels: [1], completedLevels: [], levelStars: {}, bonusSlots: 0, slotPurchaseCount: 0, lastDailyClaim: null, toolInventory: { hammer: 1, scissors: 1, broom: 2 } as ToolInventory, musicEnabled: true, soundEnabled: true, musicVolume: 0.55, soundVolume: 0.8, particlesEnabled: true, graphicsQuality: 'high',
  setScreen: screen => set({ screen }),
  setLevel: level => {
    const state = get()
    if (!state.unlockedLevels.includes(level) || level < 1 || level > levels.length) return
    set({ ...createRuntime(level, state.bonusSlots, state.extraBoxColors), level, activeLevel: level, screen: 'game', bonusSlots: state.bonusSlots, slotPurchaseCount: state.slotPurchaseCount, extraBoxColors: state.extraBoxColors })
  },
  continueLevel: () => {
    const state = get(), nextLevel = state.level + 1
    if (nextLevel > levels.length) { set({ screen: 'levels' }); return false }
    if (!state.unlockedLevels.includes(nextLevel)) return false
    get().setLevel(nextLevel)
    return true
  },
  setMusicEnabled: enabled => set({ musicEnabled: enabled }),
  setSoundEnabled: enabled => set({ soundEnabled: enabled }),
  setMusicVolume: volume => set({ musicVolume: Math.max(0, Math.min(1, volume)) }),
  setSoundVolume: volume => set({ soundVolume: Math.max(0, Math.min(1, volume)) }),
  setParticlesEnabled: enabled => set({ particlesEnabled: enabled }),
  setGraphicsQuality: quality => set({ graphicsQuality: quality }),
  restartLevel: () => {
    const state = get()
    set({ ...createRuntime(state.level, state.bonusSlots, state.extraBoxColors), level: state.level, activeLevel: state.level, screen: 'game', coins: state.coins, unlockedLevels: state.unlockedLevels, completedLevels: state.completedLevels, levelStars: state.levelStars, bonusSlots: state.bonusSlots, slotPurchaseCount: state.slotPurchaseCount, extraBoxColors: state.extraBoxColors })
  },
  retryLevel: () => {
    const state = get()
    set({ ...createRuntime(state.level, state.bonusSlots, state.extraBoxColors), level: state.level, activeLevel: state.level, screen: 'game', coins: state.coins, unlockedLevels: state.unlockedLevels, completedLevels: state.completedLevels, levelStars: state.levelStars, bonusSlots: state.bonusSlots, slotPurchaseCount: state.slotPurchaseCount, extraBoxColors: state.extraBoxColors, recoveryOpen: false, recoveryKey: state.recoveryKey + 1, collectionStatus: 'playing', collectionError: null })
  },
  beginPreview: (sourceId, targetId) => set(state => state.collectionStatus !== 'playing' || state.recoveryOpen
    || state.strandStates[sourceId]?.collectionState === 'collected'
    ? state
    : { previewState: { sourceId, targetId } }),
  clearPreview: sourceId => set(state => state.previewState?.sourceId === sourceId ? { previewState: null } : state),
  setDragTarget: target => set(state => {
    const prev = state.dragTarget
    if (prev === target) return state
    if (prev && target && prev.strandId === target.strandId && prev.valid === target.valid
      && prev.destination.kind === target.destination.kind
      && ((prev.destination.kind === 'box' && target.destination.kind === 'box' && prev.destination.boxId === target.destination.boxId)
        || (prev.destination.kind === 'temporary' && target.destination.kind === 'temporary' && prev.destination.slotIndex === target.destination.slotIndex))) {
      return state
    }
    return { dragTarget: target }
  }),
  getCollectionBoxForStrand: id => {
    const state = get()
    const strand = state.yarnStrands.find(item => item.id === id)
    const destination = state.pullDestinations[id]
    if (destination) return destination.kind === 'box' ? destination.boxId : null
    return strand ? findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, state.pullDestinations) : null
  },
  selectStrand: (id, requestedDestination) => {
    const state = get(), progress = state.strandStates[id]
    if (!progress || state.collectionStatus !== 'playing' || state.recoveryOpen
      || progress.collectionState !== 'available' || progress.accessibilityState !== 'accessible') return false
    const strand = state.yarnStrands.find(item => item.id === id)
    if (!strand) return false
    let boxId = findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, state.pullDestinations)
    let slotIndex = boxId ? -1 : findTemporarySlot(state.temporarySlots, state.pullDestinations, state.selectedTemporarySlot)
    if (requestedDestination?.kind === 'box') {
      const requestedBox = state.collectionBoxes[requestedDestination.boxId]
      const isWild = getSpecialEffect(strand.specialYarn)?.wildColor
      const valid = requestedBox && state.activeBoxIds.includes(requestedBox.id)
        && requestedBox.strandIds.length + reservedBoxCount(state.pullDestinations, requestedBox.id) < requestedBox.target
        && (requestedBox.color === strand.color || isWild)
      if (!valid) {
        set(current => ({ collectionError: 'Drop this yarn into its matching basket.', collectionErrorKey: current.collectionErrorKey + 1 }))
        return false
      }
      boxId = requestedBox.id
      slotIndex = -1
    } else if (requestedDestination?.kind === 'temporary') {
      const capacity = (state.temporarySlots[requestedDestination.slotIndex]?.length ?? TEMPORARY_STRAND_CAPACITY)
        + reservedTemporaryCount(state.pullDestinations, requestedDestination.slotIndex)
      if (!Number.isInteger(requestedDestination.slotIndex)
        || requestedDestination.slotIndex < 0
        || requestedDestination.slotIndex >= state.temporarySlots.length
        || capacity >= TEMPORARY_STRAND_CAPACITY) {
        set(current => ({ collectionError: 'That temporary slot is full or unavailable.', collectionErrorKey: current.collectionErrorKey + 1 }))
        return false
      }
      boxId = null
      slotIndex = requestedDestination.slotIndex
    }
    if (!boxId && slotIndex < 0) {
      const hasPending = Object.keys(state.pullDestinations).length > 0
      if (hasPending) {
        set(current => ({ collectionError: 'Wait for the active thread pulls to finish.',
          collectionErrorKey: current.collectionErrorKey + 1 }))
        return false
      }
      set(current => ({ recoveryOpen: true, recoveryKey: current.recoveryKey + 1, collectionError: null, selectedStrandId: null }))
      return false
    }
    const snapshot = createUndoSnapshot(state)
    const destination: PullDestination = requestedDestination
      ?? (boxId ? { kind: 'box', boxId } : { kind: 'temporary', slotIndex })
    const hasPendingPulls = Object.keys(state.pullDestinations).length > 0
    set(current => ({ selectedStrandId: id, pullDestinations: { ...current.pullDestinations, [id]: destination }, moves: current.moves + 1, errorStrandId: null, collectionError: null,
      previewState: null, strandStates: { ...current.strandStates, [id]: { ...progress, unravelState: 'selected', collectionState: 'pending' } },
      undoStack: hasPendingPulls ? current.undoStack : [...current.undoStack.slice(-9), snapshot] }))
    return true
  },
  beginUnravel: id => set(state => state.strandStates[id]?.unravelState !== 'selected' ? state : {
    strandStates: { ...state.strandStates, [id]: { ...state.strandStates[id], unravelState: 'unravelling' } },
  }),
  cancelUnravel: id => set(state => {
    const progress = state.strandStates[id]
    if (!progress || (progress.unravelState !== 'selected' && progress.unravelState !== 'unravelling')) return state
    const pullDestinations = { ...state.pullDestinations }
    delete pullDestinations[id]
    return {
      pullDestinations,
      previewState: null,
      selectedStrandId: null,
      strandStates: {
        ...state.strandStates,
        [id]: { ...progress, unravelState: 'idle', collectionState: 'available' },
      },
    }
  }),
  rejectStrand: id => set(state => {
    const progress = state.strandStates[id]
    if (!progress || progress.accessibilityState !== 'blocked' || progress.collectionState !== 'available') return state
    const strand = state.yarnStrands.find(item => item.id === id)
    const tool = strand?.specialYarn === 'frozen' ? 'Hammer' : strand?.specialYarn === 'locked' ? 'Scissors' : null
    const nextMistakes = state.mistakes + 1
    return {
      mistakes: nextMistakes,
      errorStrandId: id,
      errorFeedbackKey: state.errorFeedbackKey + 1,
      collectionError: tool ? `This yarn needs ${tool} or outer wraps cleared first.` : 'Wrapped beneath outer yarn! Clear covering strands first.',
      collectionErrorKey: state.collectionErrorKey + 1,
      collectionStatus: nextMistakes >= state.levelDefinition.completionRules.failureMistakes ? 'failed' : state.collectionStatus,
    }
  }),
  clearError: id => set(state => state.errorStrandId === id ? { errorStrandId: null } : state),
  completeUnravel: id => {
    let elasticPullIds: string[] = []
    set(state => {
    if (state.collectionStatus !== 'playing' || state.strandStates[id]?.unravelState !== 'unravelling' || state.unravelledStrands.includes(id)) return state
    const strand = state.yarnStrands.find(item => item.id === id)
    if (!strand) return state
    const pullDestinations = { ...state.pullDestinations }
    const destination = pullDestinations[id]
    delete pullDestinations[id]
    const reservedBoxId = destination?.kind === 'box' ? destination.boxId : null
    const reservedBox = reservedBoxId ? state.collectionBoxes[reservedBoxId] : null
    const reservedStillValid = reservedBoxId && reservedBox && state.activeBoxIds.includes(reservedBoxId)
      && reservedBox.strandIds.length < reservedBox.target
    const reservedSlot = destination?.kind === 'temporary' ? destination.slotIndex : -1
    const boxId = reservedStillValid
      ? reservedBoxId
      : reservedSlot >= 0 ? null : findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, pullDestinations)
    const slotIndex = !boxId && reservedSlot >= 0
      && state.temporarySlots[reservedSlot].length + reservedTemporaryCount(pullDestinations, reservedSlot) < TEMPORARY_STRAND_CAPACITY
      ? reservedSlot
      : !boxId ? findTemporarySlot(state.temporarySlots, pullDestinations, state.selectedTemporarySlot) : -1
    if (!boxId && slotIndex < 0) {
      const hasPending = Object.keys(pullDestinations).length > 0
      return {
        selectedStrandId: Object.keys(pullDestinations)[0] ?? null, pullDestinations,
        recoveryOpen: state.recoveryOpen || !hasPending,
        recoveryKey: !hasPending && !state.recoveryOpen ? state.recoveryKey + 1 : state.recoveryKey,
        collectionError: hasPending ? 'No waiting slots remain and no active box can accept this yarn.' : null,
        collectionErrorKey: state.collectionErrorKey + (hasPending ? 1 : 0),
        strandStates: { ...state.strandStates, [id]: { ...state.strandStates[id], unravelState: 'idle', collectionState: 'available' } },
      }
    }
    let strandStates = { ...state.strandStates, [id]: { ...state.strandStates[id], unravelState: 'collected' as const, collectionState: boxId ? 'collected' as const : 'temporary' as const } }
    const unravelledStrands = [...state.unravelledStrands, id]
    strandStates = unlockReadyStrands(state.yarnStrands, strandStates, unravelledStrands, state.level === 1)
    let collectionBoxes = state.collectionBoxes, activeBoxIds = state.activeBoxIds
    let queuedBoxIds = state.queuedBoxIds, completedBoxIds = state.completedBoxIds
    let collectedStrands = state.collectedStrands, remainingObjectives = state.remainingObjectives
    let temporarySlots = [...state.temporarySlots]
    let target: CollectionTarget = null, lastSortedColor: string | null = null
    if (boxId) {
      const result = fillBox(
        { collectionBoxes, activeBoxIds, queuedBoxIds, completedBoxIds },
        boxId,
        id,
        getWaitingSlotColors(temporarySlots, state.yarnStrands),
      )
      collectionBoxes = result.collectionBoxes; activeBoxIds = result.activeBoxIds
      queuedBoxIds = result.queuedBoxIds; completedBoxIds = result.completedBoxIds
      target = result.target
      collectedStrands = [...collectedStrands, id]
      remainingObjectives = { ...remainingObjectives, [result.collectionBoxes[boxId].color]: Math.max(0, (remainingObjectives[result.collectionBoxes[boxId].color] ?? 0) - 1) }
      lastSortedColor = result.collectionBoxes[boxId].color
    } else {
      temporarySlots[slotIndex] = [...temporarySlots[slotIndex], id]
    }
    const transfers = transferWaitingYarn(temporarySlots, state.yarnStrands, strandStates, collectedStrands, remainingObjectives,
      { collectionBoxes, activeBoxIds, queuedBoxIds, completedBoxIds }, pullDestinations, state.specialYarnStates)
    const waitingTransferUpdate = getWaitingTransferUpdate(state, transfers.transferPaths)
    strandStates = transfers.strandStates
    const finalCollectedStrands = transfers.collectedStrands
    const finalObjectives = transfers.remainingObjectives
    const finalBoxes = { collectionBoxes: transfers.collectionBoxes, activeBoxIds: transfers.activeBoxIds, queuedBoxIds: transfers.queuedBoxIds, completedBoxIds: transfers.completedBoxIds }
    elasticPullIds = [...(boxId ? [id] : []), ...transfers.transferPaths.map(transfer => transfer.strandId)]
    target = transfers.lastTarget ?? target
    lastSortedColor = transfers.lastTarget
      ? transfers.collectionBoxes[transfers.lastTarget.boxId]?.color ?? lastSortedColor
      : lastSortedColor
    const coinBonus = (boxId ? getSpecialEffect(strand.specialYarn)?.coinBonus ?? 0 : 0) + transfers.bonusCoins
    const completed = finishLevel({ ...state, ...finalBoxes, coins: state.coins + coinBonus }, finalCollectedStrands, finalObjectives)
    const stuck = completed.collectionStatus === 'playing' && !boxId && !transfers.transfers
      && !Object.keys(pullDestinations).length && areTemporarySlotsFull(transfers.temporarySlots)
      && !hasValidCollectionMove({
        yarnStrands: state.yarnStrands, strandStates, temporarySlots: transfers.temporarySlots,
        collectionBoxes: finalBoxes.collectionBoxes, activeBoxIds: finalBoxes.activeBoxIds, pullDestinations,
      })
    return {
      ...completed, ...(stuck ? { recoveryOpen: true, recoveryKey: state.recoveryKey + 1, collectionError: null } : {}),
      ...finalBoxes, strandStates, specialYarnStates: transfers.specialYarnStates,
      availableStrands: state.availableStrands.filter(strandId => strandId !== id),
      selectedStrandId: Object.keys(pullDestinations)[0] ?? null, pullDestinations, previewState: null, unravelledStrands, temporarySlots: transfers.temporarySlots,
      selectedTemporarySlot: boxId ? null : slotIndex, collectedStrands: finalCollectedStrands, remainingObjectives: finalObjectives,
      lastCollectedStrandId: transfers.lastStrandId ?? id, lastCollectionTarget: target, lastSortedColor,
      ...waitingTransferUpdate,
      collectionFeedbackKey: state.collectionFeedbackKey + 1, boxFeedbackKey: state.boxFeedbackKey + (boxId || transfers.transfers ? 1 : 0),
      collectionError: null, errorStrandId: null,
    }
    })
    scheduleElasticPull(get, elasticPullIds)
  },
  selectTemporarySlot: index => set(state => {
    if (index < 0 || index >= state.temporarySlots.length) return state
    if (!state.temporarySlots[index]?.length) return {
      selectedTemporarySlot: null,
      collectionError: 'That waiting slot is empty. Select a slot containing yarn.',
      collectionErrorKey: state.collectionErrorKey + 1,
    }
    return { selectedTemporarySlot: index, collectionError: null }
  }),
  sortToBox: boxId => {
    const state = get(), slotIndex = state.selectedTemporarySlot
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (Object.keys(state.pullDestinations).length) {
      set(current => ({ collectionError: 'Wait for the active thread pulls to finish before sorting waiting yarn.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return false
    }
    const box = state.collectionBoxes[boxId]
    if (!box || !state.activeBoxIds.includes(boxId) || slotIndex === null || !state.temporarySlots[slotIndex]?.length) {
      set(current => ({ collectionError: 'Choose a yarn in the temporary slots first.', collectionErrorKey: current.collectionErrorKey + 1 })); return false
    }
    const slotStrands = state.temporarySlots[slotIndex]
      .map(item => state.yarnStrands.find(strand => strand.id === item))
      .filter((strand): strand is YarnStrandDefinition => Boolean(strand))
    const strand = slotStrands.find(item => {
      const effect = getSpecialEffect(item.specialYarn)
      return item.color === box.color || Boolean(effect?.wildColor)
    }) ?? slotStrands[0]
    if (!strand) {
      set(current => ({ collectionError: 'Choose a yarn in the temporary slots first.', collectionErrorKey: current.collectionErrorKey + 1 })); return false
    }
    const effect = getSpecialEffect(strand.specialYarn)
    const isWild = effect?.wildColor
    if (strand.color !== box.color && !isWild) {
      set(current => ({ mistakes: current.mistakes + 1, collectionError: 'That yarn belongs in a different colour box.', collectionErrorKey: current.collectionErrorKey + 1,
        collectionStatus: current.mistakes + 1 >= current.levelDefinition.completionRules.failureMistakes ? 'failed' : current.collectionStatus })); return false
    }
    // Sticky yarn: first sort just unsticks it (removes sticky flag), second sort collects
    if (effect?.sticky && !state.specialYarnStates[strand.id]) {
      set(s => ({ specialYarnStates: { ...s.specialYarnStates, [strand.id]: 'sticky' }, collectionError: 'Sticky yarn! Sort it again to collect.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    if (box.strandIds.length >= box.target) return false
    const snapshot = createUndoSnapshot(state)
    const temporarySlots = state.temporarySlots.map(slot => [...slot])
    temporarySlots[slotIndex] = temporarySlots[slotIndex].filter(id => id !== strand.id)
    const filled = fillBox(state, boxId, strand.id, getWaitingSlotColors(temporarySlots, state.yarnStrands))
    const remainingObjectives = { ...state.remainingObjectives, [box.color]: Math.max(0, (state.remainingObjectives[box.color] ?? 0) - 1) }
    const collectedStrands = [...state.collectedStrands, strand.id]
    const strandStates = { ...state.strandStates, [strand.id]: { ...state.strandStates[strand.id], collectionState: 'collected' as const } }
    if (box.strandIds.length + reservedBoxCount(state.pullDestinations, boxId) >= box.target) {
      set(current => ({ collectionError: 'That box has a yarn pull reserved for its remaining space.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return false
    }
    const transfers = transferWaitingYarn(temporarySlots, state.yarnStrands, strandStates, collectedStrands, remainingObjectives, filled, state.pullDestinations, state.specialYarnStates)
    const waitingTransferUpdate = getWaitingTransferUpdate(state, transfers.transferPaths)
    const finalBoxes = { collectionBoxes: transfers.collectionBoxes, activeBoxIds: transfers.activeBoxIds, queuedBoxIds: transfers.queuedBoxIds, completedBoxIds: transfers.completedBoxIds }
    const finalCollectedStrands = transfers.collectedStrands
    const finalObjectives = transfers.remainingObjectives
    const completed = finishLevel({ ...state, ...finalBoxes }, finalCollectedStrands, finalObjectives)
    // Filling a box (or triggering an automatic waiting-yarn transfer) is a
    // success state — it must never open the slot-full recovery modal.
    const stuck = completed.collectionStatus === 'playing' && !filled.completed && !transfers.transfers
      && !Object.keys(state.pullDestinations).length && areTemporarySlotsFull(transfers.temporarySlots)
      && !hasValidCollectionMove({
        yarnStrands: state.yarnStrands, strandStates: transfers.strandStates, temporarySlots: transfers.temporarySlots,
        collectionBoxes: finalBoxes.collectionBoxes, activeBoxIds: finalBoxes.activeBoxIds, pullDestinations: state.pullDestinations,
      })
    const coinBonus = (effect?.coinBonus ?? 0) + transfers.bonusCoins
    set({ ...completed, ...(stuck ? { recoveryOpen: true, recoveryKey: state.recoveryKey + 1, collectionError: null } : {}),
      ...finalBoxes, temporarySlots: transfers.temporarySlots, selectedTemporarySlot: transfers.temporarySlots[slotIndex]?.length ? slotIndex : null, collectionBoxes: transfers.collectionBoxes,
      remainingObjectives: finalObjectives, collectedStrands: finalCollectedStrands, strandStates: transfers.strandStates,
      specialYarnStates: transfers.specialYarnStates,
      lastSortedColor: box.color, lastCollectedStrandId: transfers.lastStrandId ?? strand.id,
      lastCollectionTarget: transfers.lastTarget ?? filled.target, collectionFeedbackKey: state.collectionFeedbackKey + 1,
      ...waitingTransferUpdate,
      boxFeedbackKey: state.boxFeedbackKey + 1, collectionError: null, moves: state.moves + 1,
      coins: state.coins + coinBonus, undoStack: [...state.undoStack.slice(-9), snapshot], lastCompletedBoxId: filled.completed ? boxId : state.lastCompletedBoxId })
    scheduleElasticPull(get, [strand.id, ...transfers.transferPaths.map(transfer => transfer.strandId)])
    return true
  },
  useMagicBox: (color, fromRecovery = false) => {
    const state = get()
    if ((state.recoveryOpen && !fromRecovery) || state.collectionStatus !== 'playing') return false
    if (Object.keys(state.pullDestinations).length) {
      set(current => ({ collectionError: 'Wait for the active thread pulls to finish before using Magic Box.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return false
    }
    if (state.coins < boosterCosts.magicBox) { set(current => ({ collectionError: 'You need more coins for the Magic Box.', collectionErrorKey: current.collectionErrorKey + 1 })); return false }
    const waitingIds = state.temporarySlots.flat()
    const selectedIds = state.selectedTemporarySlot !== null ? state.temporarySlots[state.selectedTemporarySlot] : []
    const canUseBox = (strand: YarnStrandDefinition) => [...state.activeBoxIds, ...state.queuedBoxIds].some(boxId => {
      const box = state.collectionBoxes[boxId]
      return box && box.strandIds.length < box.target
        && (box.color === strand.color || getSpecialEffect(strand.specialYarn)?.wildColor)
    })
    const chosenId = selectedIds.find(id => {
      const strand = state.yarnStrands.find(item => item.id === id)
      return strand && canUseBox(strand)
    }) ?? waitingIds.find(id => {
      const strand = state.yarnStrands.find(item => item.id === id)
      return strand && canUseBox(strand)
    }) ?? selectedIds[0] ?? waitingIds[0]
    const chosenStrand = chosenId ? state.yarnStrands.find(item => item.id === chosenId) : undefined
    const chosenColor = color ?? (chosenStrand && getSpecialEffect(chosenStrand.specialYarn)?.wildColor
      ? [...state.activeBoxIds, ...state.queuedBoxIds]
        .map(id => state.collectionBoxes[id])
        .find(box => box && box.strandIds.length < box.target)?.color
      : chosenStrand?.color)
    if (!chosenColor) { set(current => ({ collectionError: 'Select a yarn in the temporary slots for the Magic Box.', collectionErrorKey: current.collectionErrorKey + 1 })); return false }
    if (!waitingIds.some(id => {
      const strand = state.yarnStrands.find(item => item.id === id)
      return strand?.color === chosenColor || getSpecialEffect(strand?.specialYarn)?.wildColor
    })) {
      set(current => ({ collectionError: 'There is no waiting yarn of that colour for the Magic Box.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return false
    }
    let activeBoxIds = [...state.activeBoxIds], queuedBoxIds = [...state.queuedBoxIds]
    const activeMatch = activeBoxIds.some(id => state.collectionBoxes[id].color === chosenColor && state.collectionBoxes[id].strandIds.length < state.collectionBoxes[id].target)
    if (!activeMatch) {
      const queuedIndex = queuedBoxIds.findIndex(id => state.collectionBoxes[id].color === chosenColor && state.collectionBoxes[id].strandIds.length < state.collectionBoxes[id].target)
      if (queuedIndex < 0) { set(current => ({ collectionError: 'No unfilled box remains for that colour.', collectionErrorKey: current.collectionErrorKey + 1 })); return false }
      const [promotedId] = queuedBoxIds.splice(queuedIndex, 1)
      if (activeBoxIds.length >= ACTIVE_BOX_LIMIT) {
        const displacedId = activeBoxIds.pop()
        if (displacedId) queuedBoxIds.unshift(displacedId)
      }
      activeBoxIds.push(promotedId)
    }
    const transfers = transferWaitingYarn(state.temporarySlots, state.yarnStrands, state.strandStates, state.collectedStrands, state.remainingObjectives,
      { collectionBoxes: state.collectionBoxes, activeBoxIds, queuedBoxIds, completedBoxIds: state.completedBoxIds }, state.pullDestinations, state.specialYarnStates)
    const waitingTransferUpdate = getWaitingTransferUpdate(state, transfers.transferPaths)
    if (!transfers.transfers) {
      const becameSticky = Object.keys(transfers.specialYarnStates).length > Object.keys(state.specialYarnStates).length
      set(current => ({
        specialYarnStates: transfers.specialYarnStates,
        collectionError: becameSticky
          ? 'Sticky yarn! Sort it again to collect.'
          : 'No waiting yarn can be sorted into a matching box right now.',
        collectionErrorKey: current.collectionErrorKey + 1,
      }))
      return false
    }
    const finalBoxes = { collectionBoxes: transfers.collectionBoxes, activeBoxIds: transfers.activeBoxIds, queuedBoxIds: transfers.queuedBoxIds, completedBoxIds: transfers.completedBoxIds }
    const completed = finishLevel({ ...state, ...finalBoxes }, transfers.collectedStrands, transfers.remainingObjectives)
    const stuck = completed.collectionStatus === 'playing' && !Object.keys(state.pullDestinations).length
      && areTemporarySlotsFull(transfers.temporarySlots) && !hasValidCollectionMove({
        yarnStrands: state.yarnStrands, strandStates: transfers.strandStates, temporarySlots: transfers.temporarySlots,
        collectionBoxes: finalBoxes.collectionBoxes, activeBoxIds: finalBoxes.activeBoxIds, pullDestinations: state.pullDestinations,
      })
    set({ ...completed, ...(stuck ? { recoveryOpen: true, recoveryKey: state.recoveryKey + 1 } : fromRecovery ? { recoveryOpen: false, recoveryKey: state.recoveryKey + 1 } : {}),
      ...finalBoxes, coins: state.coins - boosterCosts.magicBox + transfers.bonusCoins, temporarySlots: transfers.temporarySlots,
      selectedTemporarySlot: state.selectedTemporarySlot !== null && transfers.temporarySlots[state.selectedTemporarySlot]?.length ? state.selectedTemporarySlot : null, strandStates: transfers.strandStates, collectedStrands: transfers.collectedStrands,
      remainingObjectives: transfers.remainingObjectives, specialYarnStates: transfers.specialYarnStates, lastCollectedStrandId: transfers.lastStrandId,
      lastCollectionTarget: transfers.lastTarget, lastSortedColor: chosenColor,
      ...waitingTransferUpdate,
      collectionFeedbackKey: state.collectionFeedbackKey + 1, boxFeedbackKey: state.boxFeedbackKey + 1,
      toolAnimating: 'magic-box', collectionError: null,
      undoStack: [...state.undoStack.slice(-9), createUndoSnapshot(state)] })
    window.setTimeout(() => set(current => current.toolAnimating === 'magic-box' ? { toolAnimating: null } : current), 700)
    scheduleElasticPull(get, transfers.transferPaths.map(transfer => transfer.strandId))
    return true
  },
  addTemporarySlot: () => {
    const state = get()
    if (state.temporarySlots.length >= MAX_TEMPORARY_SLOTS) {
      set(current => ({ collectionError: 'Temporary slots are already at their upgrade limit.', collectionErrorKey: current.collectionErrorKey + 1 })); return false
    }
    const now = Date.now()
    if (now - lastSlotPurchaseAt < 350) return false
    const price = getAdditionalSlotPrice(state.slotPurchaseCount)
    if (state.coins < price) {
      set(current => ({ collectionError: `Not enough coins. An extra slot costs ${price} coins.`, collectionErrorKey: current.collectionErrorKey + 1 })); return false
    }
    lastSlotPurchaseAt = now
    set({
      coins: state.coins - price, bonusSlots: state.bonusSlots + 1, slotPurchaseCount: state.slotPurchaseCount + 1,
      temporarySlots: [...state.temporarySlots, []], recoveryOpen: false, recoveryKey: state.recoveryKey + 1,
      collectionStatus: state.collectionStatus === 'failed' ? 'playing' : state.collectionStatus,
      collectionError: null, selectedStrandId: null,
    })
    return true
  },
  buyNewHole: () => get().addTemporarySlot(),
  continueWithAddedSlot: () => {
    const state = get()
    if (!state.recoveryOpen || state.collectionStatus === 'won') return false
    return get().addTemporarySlot()
  },
  closeRecovery: () => set({ recoveryOpen: false }),
  checkSlotCapacity: () => {
    const state = get()
    return areTemporarySlotsFull(state.temporarySlots) && !hasValidCollectionMove(state)
  },
  extractYarn: id => get().selectStrand(id),
  collectYarn: boxId => get().sortToBox(boxId),
  addYarnToWaitingSlot: id => get().selectStrand(id),
  completeCollectionBox: boxId => set(state => {
    const box = state.collectionBoxes[boxId]
    if (!box || box.status === 'completed' || box.strandIds.length < box.target) return state
    const collectionBoxes = { ...state.collectionBoxes, [boxId]: { ...box, status: 'completed' as const } }
    const activeBoxIds = state.activeBoxIds.filter(id => id !== boxId)
    const queuedBoxIds = [...state.queuedBoxIds]
    const sameColorIndex = queuedBoxIds.findIndex(id => collectionBoxes[id]?.color === box.color)
    if (sameColorIndex >= 0) activeBoxIds.push(queuedBoxIds.splice(sameColorIndex, 1)[0])
    while (activeBoxIds.length < ACTIVE_BOX_LIMIT && queuedBoxIds.length) activeBoxIds.push(queuedBoxIds.shift()!)
    return {
      collectionBoxes, activeBoxIds, queuedBoxIds,
      completedBoxIds: [...state.completedBoxIds, boxId], lastCompletedBoxId: boxId,
      boxFeedbackKey: state.boxFeedbackKey + 1,
    }
  }),
  transferWaitingYarn: () => {
    let elasticPullIds: string[] = []
    set(state => {
    if (Object.keys(state.pullDestinations).length) return state
    const transfers = transferWaitingYarn(
      state.temporarySlots, state.yarnStrands, state.strandStates, state.collectedStrands, state.remainingObjectives,
      { collectionBoxes: state.collectionBoxes, activeBoxIds: state.activeBoxIds, queuedBoxIds: state.queuedBoxIds, completedBoxIds: state.completedBoxIds },
      state.pullDestinations, state.specialYarnStates,
    )
    if (!transfers.transfers) {
      const becameSticky = Object.keys(transfers.specialYarnStates).length > Object.keys(state.specialYarnStates).length
      return !becameSticky
        ? state
        : {
          ...state,
          specialYarnStates: transfers.specialYarnStates,
          collectionError: 'Sticky yarn! Sort it again to collect.',
          collectionErrorKey: state.collectionErrorKey + 1,
        }
    }
    elasticPullIds = transfers.transferPaths.map(transfer => transfer.strandId)
    const waitingTransferUpdate = getWaitingTransferUpdate(state, transfers.transferPaths)
    const finalBoxes = { collectionBoxes: transfers.collectionBoxes, activeBoxIds: transfers.activeBoxIds, queuedBoxIds: transfers.queuedBoxIds, completedBoxIds: transfers.completedBoxIds }
    const completed = finishLevel({ ...state, ...finalBoxes }, transfers.collectedStrands, transfers.remainingObjectives)
    return {
      ...completed, ...finalBoxes, temporarySlots: transfers.temporarySlots, strandStates: transfers.strandStates,
      specialYarnStates: transfers.specialYarnStates,
      collectedStrands: transfers.collectedStrands, remainingObjectives: transfers.remainingObjectives,
      lastCollectedStrandId: transfers.lastStrandId, lastCollectionTarget: transfers.lastTarget,
      ...waitingTransferUpdate,
      collectionFeedbackKey: state.collectionFeedbackKey + 1, boxFeedbackKey: state.boxFeedbackKey + 1,
      coins: state.coins + transfers.bonusCoins,
      collectionError: null,
    }
    })
    scheduleElasticPull(get, elasticPullIds)
  },
  checkLevelCompletion: () => {
    const state = get()
    const completed = finishLevel(state, state.collectedStrands, state.remainingObjectives)
    if (completed.collectionStatus === 'won') set(completed)
  },
  useBroom: () => {
    const state = get()
    if (state.collectionStatus !== 'playing') return false
    if (state.toolInventory.broom < 1) { set(current => ({ collectionError: 'No Sweep Broom left. Buy more in the shop.', collectionErrorKey: current.collectionErrorKey + 1 })); return false }
    if (Object.keys(state.pullDestinations).length) { set(current => ({ collectionError: 'Finish the active thread pulls before using the Broom.', collectionErrorKey: current.collectionErrorKey + 1 })); return false }
    const selectedIndex = state.selectedTemporarySlot !== null && state.temporarySlots[state.selectedTemporarySlot]?.length
      ? state.selectedTemporarySlot : state.temporarySlots.findIndex(slot => slot.length > 0)
    const selectedSlot = selectedIndex < 0 ? [] : state.temporarySlots[selectedIndex]
    if (!selectedSlot.length) {
      set(current => ({ collectionError: 'Put yarn in waiting holes first to sweep them back.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return false
    }
    const snapshot = createUndoSnapshot(state)
    const returnedIds = [...selectedSlot]
    const returnedSet = new Set(returnedIds)
    const temporarySlots = state.temporarySlots.map((slot, idx) => idx === selectedIndex ? [] : [...slot])
    const unravelledStrands = state.unravelledStrands.filter(id => !returnedSet.has(id))
    const strandStates = { ...state.strandStates }
    for (const id of returnedIds) {
      strandStates[id] = { ...strandStates[id], unravelState: 'idle', collectionState: 'available' }
    }
    for (const candidate of state.yarnStrands) {
      const progress = strandStates[candidate.id]
      if (progress.collectionState === 'available') {
        const accessible = candidate.connectionIds.every(id => unravelledStrands.includes(id))
        strandStates[candidate.id] = { ...progress, accessibilityState: accessible ? 'accessible' : 'blocked' }
      }
    }
    const specialYarnStates = { ...state.specialYarnStates }
    for (const id of returnedIds) delete specialYarnStates[id]
    set({
      toolInventory: { ...state.toolInventory, broom: state.toolInventory.broom - 1 },
      temporarySlots, selectedTemporarySlot: null, strandStates, unravelledStrands,
      specialYarnStates, availableStrands: [...new Set([...state.availableStrands, ...returnedIds])],
      selectedStrandId: null, previewState: null, recoveryOpen: false,
      collectionStatus: 'playing', collectionError: null, toolAnimating: 'broom',
      undoStack: [...state.undoStack.slice(-9), snapshot],
    })
    window.setTimeout(() => set(current => current.toolAnimating === 'broom' ? { toolAnimating: null } : current), 700)
    return true
  },
  claimDailyReward: () => {
    const state = get(), now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
    if (state.lastDailyClaim === today) return false
    set({ coins: Math.max(0, state.coins) + 100, lastDailyClaim: today })
    return true
  },
  buyExtraBox: requestedColor => {
    const state = get()
    const selectedStrandId = state.selectedTemporarySlot === null ? null : state.temporarySlots[state.selectedTemporarySlot]?.[0] ?? null
    const color = requestedColor ?? (selectedStrandId ? state.yarnStrands.find(strand => strand.id === selectedStrandId)?.color : undefined)
    const parentBox = color && Object.values(state.collectionBoxes).find(box => box.color === color && box.target >= 2
      && box.strandIds.length + reservedBoxCount(state.pullDestinations, box.id) < box.target - 1)
    if (state.coins < boosterCosts.extraBox || !color || !parentBox) {
      set(current => ({ collectionError: `Select a yarn colour with at least two remaining for an extra box (${boosterCosts.extraBox} coins).`, collectionErrorKey: current.collectionErrorKey + 1 })); return false
    }
    const extraBoxColors = [...state.extraBoxColors, color]
    const collectionBoxes = { ...state.collectionBoxes, [parentBox.id]: { ...parentBox, target: parentBox.target - 1 } }
    let bonusIndex = Object.values(collectionBoxes).filter(box => box.color === color && box.bonus).length + 1
    let bonusBoxId = `bonus-${color.slice(1)}-${bonusIndex}`
    while (collectionBoxes[bonusBoxId]) {
      bonusIndex++
      bonusBoxId = `bonus-${color.slice(1)}-${bonusIndex}`
    }
    collectionBoxes[bonusBoxId] = { id: bonusBoxId, color, target: 1, strandIds: [], status: 'available', bonus: true }
    set({ coins: state.coins - boosterCosts.extraBox, extraBoxColors, collectionBoxes, queuedBoxIds: [...state.queuedBoxIds, bonusBoxId] })
    return true
  },
  getTemporarySlotIndex: strandId => {
    const state = get(), slots = state.temporarySlots
    if (!strandId) { const empty = findTemporarySlot(slots, state.pullDestinations); return empty < 0 ? null : empty }
    const destination = state.pullDestinations[strandId]
    if (destination?.kind === 'temporary') return destination.slotIndex
    const found = slots.findIndex(slot => slot.includes(strandId))
    return found < 0 ? null : found
  },
  buyTool: tool => {
    const state = get()
    const cost = toolCosts[tool]
    if (state.coins < cost) { set(s => ({ collectionError: `Need ${cost} coins to buy ${tool}.`, collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    set(s => ({ coins: s.coins - cost, toolInventory: { ...s.toolInventory, [tool]: s.toolInventory[tool] + 1 } }))
    return true
  },
  useHammer: strandId => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (Object.keys(state.pullDestinations).length) { set(s => ({ collectionError: 'Finish the active thread pulls before using tools.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    if (state.toolInventory.hammer < 1) { set(s => ({ collectionError: 'No Yarn Hammer left. Buy more in the shop.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const strand = state.yarnStrands.find(s => s.id === strandId)
    const progress = state.strandStates[strandId]
    if (!strand || !progress || progress.collectionState !== 'available' || progress.accessibilityState !== 'blocked') { set(s => ({ collectionError: 'The Hammer needs a blocked strand to break free.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const effect = getSpecialEffect(strand.specialYarn)
    if (effect?.requiresTool && effect.requiresTool !== 'hammer') { set(s => ({ collectionError: 'This yarn needs a different tool.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const snapshot = createUndoSnapshot(state)
    const strandStates = { ...state.strandStates, [strandId]: { ...progress, accessibilityState: 'accessible' as const } }
    set(s => ({ toolInventory: { ...s.toolInventory, hammer: s.toolInventory.hammer - 1 }, strandStates, toolAnimating: 'hammer', undoStack: [...s.undoStack.slice(-9), snapshot] }))
    window.setTimeout(() => set(current => current.toolAnimating === 'hammer' ? { toolAnimating: null } : current), 700)
    return true
  },
  useScissors: strandId => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (Object.keys(state.pullDestinations).length) { set(s => ({ collectionError: 'Finish the active thread pulls before using tools.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    if (state.toolInventory.scissors < 1) { set(s => ({ collectionError: 'No Magic Scissors left. Buy more in the shop.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const strand = state.yarnStrands.find(s => s.id === strandId)
    const progress = state.strandStates[strandId]
    if (!strand || !progress || progress.collectionState !== 'available' || progress.accessibilityState !== 'blocked') { set(s => ({ collectionError: 'The Scissors need a blocked strand to cut free.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const effect = getSpecialEffect(strand.specialYarn)
    if (effect?.requiresTool && effect.requiresTool !== 'scissors') { set(s => ({ collectionError: 'This yarn needs a different tool.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const snapshot = createUndoSnapshot(state)
    const strandStates = { ...state.strandStates, [strandId]: { ...progress, accessibilityState: 'accessible' as const } }
    const nextStrandStates = unlockReadyStrands(state.yarnStrands, strandStates, state.unravelledStrands, state.level === 1)
    set(s => ({ toolInventory: { ...s.toolInventory, scissors: s.toolInventory.scissors - 1 }, strandStates: nextStrandStates, toolAnimating: 'scissors', undoStack: [...s.undoStack.slice(-9), snapshot] }))
    window.setTimeout(() => set(current => current.toolAnimating === 'scissors' ? { toolAnimating: null } : current), 700)
    return true
  },
  clearPendingPowerPull: () => set({ pendingPowerPull: null }),
  triggerScissorsPower: () => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (state.pendingPowerPull || Object.keys(state.pullDestinations).length) {
      set(s => ({ collectionError: 'Wait for the current snip to finish.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    if (state.toolInventory.scissors < 1) {
      set(s => ({ collectionError: 'No Magic Scissors left. Buy more in the shop.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    const target = state.yarnStrands.find(x => {
      const p = state.strandStates[x.id]
      return p?.collectionState === 'available'
        && p.accessibilityState === 'accessible'
        && findActiveBox(state.collectionBoxes, state.activeBoxIds, x, state.pullDestinations) !== null
    }) ?? state.yarnStrands.find(x => {
      const p = state.strandStates[x.id]
      return p?.collectionState === 'available' && p.accessibilityState === 'accessible'
    }) ?? state.yarnStrands.find(x => {
      const p = state.strandStates[x.id]
      return p?.collectionState === 'available'
    })
    if (!target) return false
    const snapshot = createUndoSnapshot(state)
    const strandStates = {
      ...state.strandStates,
      [target.id]: { ...state.strandStates[target.id], accessibilityState: 'accessible' as const },
    }
    set(s => ({
      toolInventory: { ...s.toolInventory, scissors: s.toolInventory.scissors - 1 },
      strandStates,
      toolAnimating: 'scissors',
      pendingPowerPull: { tool: 'scissors', strandId: target.id, key: Date.now() },
      undoStack: [...s.undoStack.slice(-9), snapshot],
      collectionError: null,
    }))
    window.setTimeout(() => set(current => current.toolAnimating === 'scissors' ? { toolAnimating: null } : current), 700)
    return true
  },
  triggerHammerPower: () => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (state.pendingPowerPull || Object.keys(state.pullDestinations).length) {
      set(s => ({ collectionError: 'Wait for the current pull to finish.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    if (state.toolInventory.hammer < 1) {
      set(s => ({ collectionError: 'No Yarn Hammer left. Buy more in the shop.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    // Prefer freeing a blocked strand AND breaking loose an accessible outer blocker immediately.
    const blocked = state.yarnStrands.find(x => {
      const p = state.strandStates[x.id]
      return p?.collectionState === 'available' && p.accessibilityState === 'blocked'
    })
    const accessiblePull = blocked
      ? state.yarnStrands.find(x => blocked.connectionIds.includes(x.id) && state.strandStates[x.id]?.collectionState === 'available')
        ?? state.yarnStrands.find(x => state.strandStates[x.id]?.collectionState === 'available' && state.strandStates[x.id]?.accessibilityState === 'accessible')
      : state.yarnStrands.find(x => state.strandStates[x.id]?.collectionState === 'available' && state.strandStates[x.id]?.accessibilityState === 'accessible')
    const pullTarget = accessiblePull ?? blocked
    if (!pullTarget) return false
    const snapshot = createUndoSnapshot(state)
    const strandStates = { ...state.strandStates }
    if (blocked) strandStates[blocked.id] = { ...strandStates[blocked.id], accessibilityState: 'accessible' as const }
    strandStates[pullTarget.id] = { ...strandStates[pullTarget.id], accessibilityState: 'accessible' as const }
    set(s => ({
      toolInventory: { ...s.toolInventory, hammer: s.toolInventory.hammer - 1 },
      strandStates,
      toolAnimating: 'hammer',
      pendingPowerPull: { tool: 'hammer', strandId: pullTarget.id, key: Date.now() + 1 },
      undoStack: [...s.undoStack.slice(-9), snapshot],
      collectionError: null,
    }))
    window.setTimeout(() => set(current => current.toolAnimating === 'hammer' ? { toolAnimating: null } : current), 700)
    return true
  },
  continueWithAd: () => {
    const state = get()
    if (state.collectionStatus === 'won') return false
    const shouldClearFullSlots = areTemporarySlotsFull(state.temporarySlots)
    const safeMistakes = Math.max(0, state.levelDefinition.completionRules.failureMistakes - 3)
    const nextMistakes = Math.min(state.mistakes, safeMistakes)
    if (state.recoveryOpen || (state.collectionStatus === 'failed' && shouldClearFullSlots)) {
      const temporarySlots = state.temporarySlots.map(slot => [...slot])
      let bonusSlots = state.bonusSlots
      if (temporarySlots.length < MAX_TEMPORARY_SLOTS) {
        temporarySlots.push([])
        bonusSlots += 1
        set({
          bonusSlots,
          temporarySlots,
          mistakes: nextMistakes,
          recoveryOpen: false,
          collectionStatus: 'playing',
          collectionError: state.collectionStatus === 'failed'
            ? 'Ad reward: +3 tries & +1 waiting hole unlocked!'
            : 'Ad reward: +1 waiting hole unlocked!',
          collectionErrorKey: state.collectionErrorKey + 1,
        })
        return true
      }
      // At 4 slots max: clear the fullest waiting hole back onto the sculpture safely
      let fullestIdx = 0
      temporarySlots.forEach((slot, idx) => {
        if (slot.length > temporarySlots[fullestIdx].length) fullestIdx = idx
      })
      const returned = temporarySlots[fullestIdx] ?? []
      temporarySlots[fullestIdx] = []
      const returnedSet = new Set(returned)
      const unravelledStrands = state.unravelledStrands.filter(id => !returnedSet.has(id))
      const strandStates = { ...state.strandStates }
      for (const id of returned) {
        strandStates[id] = { ...strandStates[id], unravelState: 'idle', collectionState: 'available' }
      }
      for (const candidate of state.yarnStrands) {
        const progress = strandStates[candidate.id]
        if (progress.collectionState === 'available') {
          const accessible = candidate.connectionIds.every(id => unravelledStrands.includes(id))
          strandStates[candidate.id] = { ...progress, accessibilityState: accessible ? 'accessible' : 'blocked' }
        }
      }
      set({
        temporarySlots,
        strandStates,
        unravelledStrands,
        availableStrands: [...new Set([...state.availableStrands, ...returned])],
        selectedTemporarySlot: null,
        mistakes: nextMistakes,
        recoveryOpen: false,
        collectionStatus: 'playing',
        collectionError: 'Ad reward: Continued with waiting space cleared!',
        collectionErrorKey: state.collectionErrorKey + 1,
      })
      return true
    }
    if (state.collectionStatus === 'failed') {
      set({
        collectionStatus: 'playing',
        recoveryOpen: false,
        mistakes: nextMistakes,
        collectionError: 'Continued with +3 extra tries!',
        collectionErrorKey: state.collectionErrorKey + 1,
      })
      return true
    }
    return false
  },
  rescueWithBox: () => {
    const state = get()
    const cost = boosterCosts.magicBox
    if (state.collectionStatus === 'won') return false
    if (state.coins < cost) {
      set(s => ({ collectionError: `Need ${cost} coins to add a Magic Box.`, collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    if (Object.keys(state.pullDestinations).length) {
      set(s => ({ collectionError: 'Wait for the active thread pulls to finish.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    const safeMistakes = Math.min(state.mistakes, Math.max(0, state.levelDefinition.completionRules.failureMistakes - 3))
    let boxState: BoxState = {
      collectionBoxes: { ...state.collectionBoxes },
      activeBoxIds: [...state.activeBoxIds],
      queuedBoxIds: [...state.queuedBoxIds],
      completedBoxIds: [...state.completedBoxIds],
    }
    const waitingStrands = state.temporarySlots.flat()
      .map(id => state.yarnStrands.find(item => item.id === id))
      .filter((s): s is YarnStrandDefinition => Boolean(s))
    // Match any waiting strand color in queued boxes first, else promote the next queued box cleanly
    let promoted = false
    for (const waiting of waitingStrands) {
      const queuedIdx = boxState.queuedBoxIds.findIndex(id => {
        const b = boxState.collectionBoxes[id]
        return b && b.color === waiting.color && b.strandIds.length < b.target
      })
      if (queuedIdx >= 0) {
        const promotedId = boxState.queuedBoxIds.splice(queuedIdx, 1)[0]
        boxState.activeBoxIds = [...boxState.activeBoxIds, promotedId]
        promoted = true
        break
      }
    }
    if (!promoted && boxState.queuedBoxIds.length) {
      const promotedId = boxState.queuedBoxIds.shift()!
      boxState.activeBoxIds = [...boxState.activeBoxIds, promotedId]
    }
    const transfers = transferWaitingYarn(
      state.temporarySlots, state.yarnStrands, state.strandStates, state.collectedStrands, state.remainingObjectives,
      boxState, state.pullDestinations, state.specialYarnStates,
    )
    let nextTemporarySlots = transfers.temporarySlots
    let nextStrandStates = transfers.strandStates
    let nextUnravelled = state.unravelledStrands
    let nextAvailable = state.availableStrands
    let nextBonusSlots = state.bonusSlots
    // Guarantee playable room if slots are still full (e.g. queue empty or waiting strands differ from queued box)
    if (areTemporarySlotsFull(nextTemporarySlots)) {
      if (nextTemporarySlots.length < MAX_TEMPORARY_SLOTS) {
        nextTemporarySlots = [...nextTemporarySlots, []]
        nextBonusSlots += 1
      } else {
        const returned = nextTemporarySlots[0] ?? []
        nextTemporarySlots = [[], ...nextTemporarySlots.slice(1)]
        const returnedSet = new Set(returned)
        nextUnravelled = state.unravelledStrands.filter(id => !returnedSet.has(id))
        nextStrandStates = { ...nextStrandStates }
        for (const id of returned) {
          nextStrandStates[id] = { ...nextStrandStates[id], unravelState: 'idle', collectionState: 'available' }
        }
        for (const candidate of state.yarnStrands) {
          const progress = nextStrandStates[candidate.id]
          if (progress.collectionState === 'available') {
            const accessible = candidate.connectionIds.every(id => nextUnravelled.includes(id))
            nextStrandStates[candidate.id] = { ...progress, accessibilityState: accessible ? 'accessible' : 'blocked' }
          }
        }
        nextAvailable = [...new Set([...state.availableStrands, ...returned])]
      }
    }
    const waitingTransferUpdate = transfers.transfers
      ? getWaitingTransferUpdate(state, transfers.transferPaths)
      : { waitingYarnTransfers: state.waitingYarnTransfers, waitingYarnTransferKey: state.waitingYarnTransferKey }
    const nextBoxes = {
      collectionBoxes: transfers.collectionBoxes,
      activeBoxIds: transfers.activeBoxIds,
      queuedBoxIds: transfers.queuedBoxIds,
      completedBoxIds: transfers.completedBoxIds,
    }
    const completed = finishLevel({ ...state, ...nextBoxes }, transfers.collectedStrands, transfers.remainingObjectives)
    set({
      ...completed,
      ...nextBoxes,
      coins: state.coins - cost + (transfers.transfers ? transfers.bonusCoins : 0),
      bonusSlots: nextBonusSlots,
      temporarySlots: nextTemporarySlots,
      strandStates: nextStrandStates,
      unravelledStrands: nextUnravelled,
      availableStrands: nextAvailable,
      specialYarnStates: transfers.specialYarnStates,
      collectedStrands: transfers.collectedStrands,
      remainingObjectives: transfers.remainingObjectives,
      selectedTemporarySlot: null,
      recoveryOpen: false,
      mistakes: safeMistakes,
      collectionStatus: completed.collectionStatus === 'won' ? 'won' : 'playing',
      ...waitingTransferUpdate,
      toolAnimating: 'magic-box',
      collectionError: 'Added Rescue Box! Keep unravelling!',
      collectionErrorKey: state.collectionErrorKey + 1,
    })
    window.setTimeout(() => set(current => current.toolAnimating === 'magic-box' ? { toolAnimating: null } : current), 700)
    return true
  },
  undo: () => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return false
    if (Object.keys(state.pullDestinations).length) {
      set(s => ({ collectionError: 'Wait for the active yarn pulls to finish before undoing.', collectionErrorKey: s.collectionErrorKey + 1 }))
      return false
    }
    if (!state.undoStack.length) { set(s => ({ collectionError: 'Nothing to undo.', collectionErrorKey: s.collectionErrorKey + 1 })); return false }
    const stack = [...state.undoStack]
    const snapshot = stack.pop()!
    set({ ...snapshot, pullDestinations: {}, undoStack: stack, selectedStrandId: null, selectedTemporarySlot: null, collectionError: null, collectionStatus: 'playing' })
    return true
  },
  hint: () => {
    const state = get()
    if (state.recoveryOpen || state.collectionStatus !== 'playing') return null
    const next = state.yarnStrands.find(strand => {
      const progress = state.strandStates[strand.id]
      if (progress?.accessibilityState !== 'accessible' || progress.collectionState !== 'available') return false
      return findActiveBox(state.collectionBoxes, state.activeBoxIds, strand, state.pullDestinations) !== null
        || findTemporarySlot(state.temporarySlots, state.pullDestinations) >= 0
    })
    if (!next) {
      set(current => ({ collectionError: 'No valid accessible yarn to hint right now.', collectionErrorKey: current.collectionErrorKey + 1 }))
      return null
    }
    set(s => ({ hintState: { strandId: next.id, key: s.hintState.key + 1 } }))
    window.setTimeout(() => set(s => s.hintState.strandId === next.id ? { hintState: { strandId: null, key: s.hintState.key } } : s), 2500)
    return next.id
  },
}), {
  name: 'yarnloopia-progress-v2', version: 2,
  partialize: state => ({ coins: state.coins, level: state.level, unlockedLevels: state.unlockedLevels, completedLevels: state.completedLevels, levelStars: state.levelStars, bonusSlots: state.bonusSlots, slotPurchaseCount: state.slotPurchaseCount, extraBoxColors: state.extraBoxColors, lastDailyClaim: state.lastDailyClaim, toolInventory: state.toolInventory, musicEnabled: state.musicEnabled, soundEnabled: state.soundEnabled, musicVolume: state.musicVolume, soundVolume: state.soundVolume, particlesEnabled: state.particlesEnabled, graphicsQuality: state.graphicsQuality }),
  merge: (persisted, current) => {
    const saved = persisted as Partial<PersistentProgress>
    const level = Math.min(levels.length, Math.max(1, saved.level ?? current.level))
    const bonusSlots = Math.min(GAME_CONFIG.maxTemporarySlots - GAME_CONFIG.baseTemporarySlots, Math.max(0, saved.bonusSlots ?? current.bonusSlots))
    const extraBoxColors = saved.extraBoxColors ?? current.extraBoxColors
    const unlockedLevels = [...new Set([1, ...(saved.unlockedLevels ?? current.unlockedLevels)])].filter(id => id >= 1 && id <= levels.length)
    return { ...current, ...createRuntime(level, bonusSlots, extraBoxColors), screen: 'menu', level, activeLevel: level,
      coins: Math.max(0, saved.coins ?? current.coins), unlockedLevels,
      completedLevels: saved.completedLevels ?? current.completedLevels, levelStars: saved.levelStars ?? current.levelStars, bonusSlots, slotPurchaseCount: saved.slotPurchaseCount ?? 0, extraBoxColors, lastDailyClaim: saved.lastDailyClaim ?? null,
      toolInventory: normalizeToolInventory(saved.toolInventory),
      musicEnabled: saved.musicEnabled ?? true, soundEnabled: saved.soundEnabled ?? true,
      musicVolume: Math.max(0, Math.min(1, saved.musicVolume ?? 0.55)),
      soundVolume: Math.max(0, Math.min(1, saved.soundVolume ?? 0.8)),
      particlesEnabled: saved.particlesEnabled ?? true,
      graphicsQuality: ['high', 'balanced', 'low'].includes(saved.graphicsQuality ?? '') ? saved.graphicsQuality! : 'high' }
  },
}))

if ((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV) (window as Window & { __yarnTest?: typeof useGameStore }).__yarnTest = useGameStore
