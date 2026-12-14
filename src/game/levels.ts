import { getSculptureHeight, createYarnStrands, type DependencyStyle, type YarnStrandDefinition } from './strandData'
import type { CustomKnitGeometry, KnitPattern, YarnLayerData } from './yarnLayers'
import { GAME_CONFIG } from './config'
import {
  YARN_OBJECTS,
  describeObjectPieces,
  type HtmlShape,
  type HtmlTier,
  type YarnObjectDef,
} from './yarnObjects'

export type TrayId = 'warm' | 'rose' | 'blue' | 'green'
export type LevelBand = 'Basics' | 'Layered' | 'Colourful' | 'Special yarn' | 'Multi-objective' | 'Expert'
export type LevelDifficulty = 'Easy' | 'Normal' | 'Hard' | 'Expert'
export type LevelDefinition = {
  id: number
  title: string
  band: LevelBand
  difficulty: LevelDifficulty
  layers: YarnLayerData[]
  sculptureHeight: number
  dependencyStyle: DependencyStyle
  targetCounts: Record<string, number>
  temporarySlotCapacity: number
  initialExtraBoxColors: string[]
  trayConfig: { activeTrayCount: number; slotCapacity: number; colorToTray: Record<string, TrayId> }
  completionRules: {
    targetCount: number
    requireAllObjectives: boolean
    threeStarMistakes: number
    twoStarMistakes: number
    moveLimit: number
    failureMistakes: number
  }
  reward: { coins: number }
}

const trayIds: TrayId[] = ['warm', 'rose', 'blue', 'green']

function mapHtmlShape(rawShape: HtmlShape, sx: number, sy: number, sz: number): {
  shape: CustomKnitGeometry['shape']
  dims: [number, number, number]
  pattern: KnitPattern
} {
  if (rawShape === 'S') return { shape: 'ellipsoid', dims: [2 * sx, 2 * sy, 2 * sz], pattern: 'stockinette' }
  if (rawShape === 'D') return { shape: 'dome', dims: [2 * sx, 2 * sy, 2 * sz], pattern: 'stockinette' }
  if (rawShape === 'B') return { shape: 'box', dims: [2 * sx, 2 * sy, 2 * sz], pattern: 'stockinette' }
  if (rawShape === 'C') return { shape: 'cylinder', dims: [2 * sx, 2 * sy, 2 * sz], pattern: 'rib' }
  if (rawShape === 'K') return { shape: 'cone', dims: [2 * sx, 2 * sy, 2 * sz], pattern: 'stockinette' }
  return { shape: 'torus', dims: [2.56 * sx, 2.56 * sy, 0.56 * sz], pattern: 'cable' }
}

function rotatedExtents(hx: number, hy: number, hz: number, rx: number, rz: number): [number, number, number] {
  const cx = Math.cos(rx), sx = Math.sin(rx)
  const cz = Math.cos(rz), sz = Math.sin(rz)
  const ex = Math.abs(cz) * hx + Math.abs(sz * cx) * hy + Math.abs(sz * sx) * hz
  const ey = Math.abs(sz) * hx + Math.abs(cz * cx) * hy + Math.abs(cz * sx) * hz
  const ez = Math.abs(sx) * hy + Math.abs(cx) * hz
  return [ex, ey, ez]
}

function buildObjectLayers(levelId: number, def: YarnObjectDef): YarnLayerData[] {
  const pieces = describeObjectPieces(def)
  const mapped = pieces.map(piece => {
    const { shape, dims, pattern } = mapHtmlShape(piece.rawShape, piece.scale[0], piece.scale[1], piece.scale[2])
    return { piece, shape, dims, pattern }
  })

  // Compute global AABB for consistent camera sizing in strand metadata & focusY
  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  for (const item of mapped) {
    const [ex, ey, ez] = rotatedExtents(
      item.dims[0] * 0.5,
      item.dims[1] * 0.5,
      item.dims[2] * 0.5,
      item.piece.rot[0],
      item.piece.rot[2],
    )
    minX = Math.min(minX, item.piece.pos[0] - ex)
    maxX = Math.max(maxX, item.piece.pos[0] + ex)
    minY = Math.min(minY, item.piece.pos[1] - ey)
    maxY = Math.max(maxY, item.piece.pos[1] + ey)
    minZ = Math.min(minZ, item.piece.pos[2] - ez)
    maxZ = Math.max(maxZ, item.piece.pos[2] + ez)
  }

  const maxSpan = Math.max(0.2, maxX - minX, maxY - minY, maxZ - minZ)
  const normScale = 2.18 / maxSpan
  const cx = (minX + maxX) * 0.5
  const cy = (minY + maxY) * 0.5
  const cz = (minZ + maxZ) * 0.5

  // Link outer meshes (layer 0) -> inner meshes (layer 1) via underlayLayerId
  const innerByOuter = new Map<number, number>()
  for (const piece of pieces) {
    if (piece.outerMeshIndex !== undefined) innerByOuter.set(piece.outerMeshIndex, piece.meshIndex)
  }

  // Order inner pieces BEFORE outer pieces so createYarnStrands' reversed order +
  // topo sort places outer halves before inner halves cleanly.
  const ordered = [
    ...mapped.filter(item => item.piece.layer === 1),
    ...mapped.filter(item => item.piece.layer === 0),
  ]

  return ordered.map((item, idx) => {
    const { piece, shape, dims, pattern } = item
    const innerIndex = piece.layer === 0 ? innerByOuter.get(piece.meshIndex) : undefined
    return {
      id: `l${levelId}-m${piece.meshIndex}`,
      color: piece.colorHex,
      geometry: {
        kind: 'custom',
        shape,
        width: dims[0] * normScale,
        height: dims[1] * normScale,
        depth: dims[2] * normScale,
        rows: piece.total,
        stitches: piece.total === 2 ? 12 : 8,
        tubeRadius: 0.014,
        position: [
          (piece.pos[0] - cx) * normScale,
          (piece.pos[1] - cy) * normScale,
          (piece.pos[2] - cz) * normScale,
        ],
        rotation: piece.rot[0] === 0 && piece.rot[2] === 0 ? undefined : piece.rot,
        knitPattern: pattern,
      },
      connections: { below: null, above: null },
      underlayLayerId: innerIndex !== undefined ? `l${levelId}-m${innerIndex}` : undefined,
      nestedDepth: piece.layer,
      order: idx,
      interactionState: 'idle',
    } satisfies YarnLayerData
  })
}

function bandFor(id: number, tier: HtmlTier): LevelBand {
  if (tier === 'Easy') return id <= 8 ? 'Basics' : 'Layered'
  if (tier === 'Medium') return id <= 26 ? 'Colourful' : 'Multi-objective'
  return id <= 42 ? 'Special yarn' : 'Expert'
}

function difficultyFor(id: number, tier: HtmlTier): LevelDifficulty {
  if (tier === 'Easy') return 'Easy'
  if (tier === 'Medium') return 'Normal'
  return id <= 42 ? 'Hard' : 'Expert'
}

function buildLevel(id: number): LevelDefinition {
  const def = YARN_OBJECTS[id - 1]
  const layers = buildObjectLayers(id, def)
  const dependencyStyle: DependencyStyle =
    def.tier === 'Easy'
      ? (id <= 8 ? 'chain' : 'woven')
      : def.tier === 'Medium'
        ? (id % 2 === 0 ? 'woven' : 'gated')
        : (id % 2 === 0 ? 'gated' : 'braided')

  const yarnStrands = createYarnStrands(layers, dependencyStyle, { layerAware: true, parallelCourses: true })
  const targetCounts = yarnStrands.reduce<Record<string, number>>((counts, strand) => {
    counts[strand.color] = (counts[strand.color] ?? 0) + 1
    return counts
  }, {})

  const colors = Object.keys(targetCounts)
  const activeTrayCount = Math.min(4, Math.max(2, colors.length))
  const slotCapacity = 3
  const active = trayIds.slice(0, activeTrayCount)
  const colorToTray = Object.fromEntries(
    colors.map((color, index) => [color, active[index % active.length]]),
  ) as Record<string, TrayId>

  return {
    id,
    title: def.name,
    band: bandFor(id, def.tier),
    difficulty: difficultyFor(id, def.tier),
    layers,
    sculptureHeight: getSculptureHeight(layers),
    dependencyStyle,
    targetCounts,
    temporarySlotCapacity: GAME_CONFIG.baseTemporarySlots,
    initialExtraBoxColors: [],
    trayConfig: { activeTrayCount, slotCapacity, colorToTray },
    completionRules: {
      targetCount: yarnStrands.length,
      requireAllObjectives: true,
      threeStarMistakes: 0,
      twoStarMistakes: Math.max(2, Math.ceil(yarnStrands.length * 0.12)),
      moveLimit: Math.ceil(yarnStrands.length * 1.35),
      failureMistakes: Math.max(5, Math.ceil(yarnStrands.length * 0.5)),
    },
    reward: { coins: 100 + id * 15 },
  }
}

export const levels: LevelDefinition[] = YARN_OBJECTS.map((_, index) => buildLevel(index + 1))

export const getLevelDefinition = (id: number) => levels.find(level => level.id === id) ?? levels[0]

export type LevelValidation = { valid: boolean; errors: string[] }

export function validateLevel(level: LevelDefinition): LevelValidation {
  const errors: string[] = []
  const strands = createYarnStrands(level.layers, level.dependencyStyle, { layerAware: true })
  const ids = new Set(strands.map(strand => strand.id))
  const colorTotals = strands.reduce<Record<string, number>>((totals, strand) => {
    totals[strand.color] = (totals[strand.color] ?? 0) + 1
    return totals
  }, {})

  if (!level.layers.length) errors.push('Level has no yarn layers.')
  if (strands.length !== level.completionRules.targetCount) errors.push('Target count does not match generated strands.')
  if (new Set(level.layers.map(layer => layer.id)).size !== level.layers.length) errors.push('Layer IDs must be unique.')

  for (const strand of strands) {
    if (!strand.curve.length || !strand.startPosition || !strand.endPosition) errors.push(`${strand.id} has incomplete geometry.`)
    if (!level.trayConfig.colorToTray[strand.color]) errors.push(`${strand.id} has no collection tray.`)
    if (!level.trayConfig.colorToTray[strand.color] || !trayIds.slice(0, level.trayConfig.activeTrayCount).includes(level.trayConfig.colorToTray[strand.color])) {
      errors.push(`${strand.id} routes to a locked tray.`)
    }
    if (strand.connectionIds.some(id => !ids.has(id) || id === strand.id)) errors.push(`${strand.id} has an invalid dependency.`)
    if (strand.connectionIds.some(id => (strands.find(other => other.id === id)?.order ?? Infinity) >= strand.order)) {
      errors.push(`${strand.id} dependency graph contains a cycle or forward edge.`)
    }
  }

  const dependencyRemaining = new Set(strands.map(strand => strand.id))
  const solved = new Set<string>()
  const solutionOrder: YarnStrandDefinition[] = []
  while (dependencyRemaining.size) {
    const ready = strands.filter(strand => dependencyRemaining.has(strand.id) && strand.connectionIds.every(id => solved.has(id)))
    if (!ready.length) {
      errors.push('Dependency graph has no complete solution.')
      break
    }
    ready.forEach(strand => {
      solved.add(strand.id)
      dependencyRemaining.delete(strand.id)
      solutionOrder.push(strand)
    })
  }

  if (JSON.stringify(Object.entries(colorTotals).sort()) !== JSON.stringify(Object.entries(level.targetCounts).sort())) {
    errors.push('Color objectives do not match the generated strands.')
  }
  for (const [color, count] of Object.entries(level.targetCounts)) {
    if (count < 1 || !level.trayConfig.colorToTray[color]) errors.push(`Invalid objective for ${color}.`)
  }
  if (level.trayConfig.slotCapacity < 1 || level.trayConfig.slotCapacity > 3) errors.push('Tray capacity must be one to three slots.')
  if (level.temporarySlotCapacity < 3 || level.temporarySlotCapacity > 8) errors.push('Temporary slot capacity must be between three and eight.')

  const capacities = Object.fromEntries(
    trayIds.map((id, index) => [id, { locked: index >= level.trayConfig.activeTrayCount, slots: 0 }]),
  ) as Record<TrayId, { locked: boolean; slots: number }>

  for (const strand of solutionOrder) {
    const trayId = level.trayConfig.colorToTray[strand.color]
    const tray = trayId && capacities[trayId]
    if (!tray) {
      errors.push(`${strand.id} cannot route to a tray.`)
      continue
    }
    if (tray.locked) {
      errors.push(`${strand.id} routes to a locked tray.`)
      continue
    }
    if (tray.slots >= level.trayConfig.slotCapacity) {
      tray.slots = 0
      const next = trayIds.find(id => capacities[id].locked)
      if (next) capacities[next].locked = false
    }
    tray.slots++
  }

  return { valid: errors.length === 0, errors: [...new Set(errors)] }
}

export function validateAllLevels() {
  const errors: string[] = []
  if (levels.length !== YARN_OBJECTS.length) {
    errors.push(`Expected ${YARN_OBJECTS.length} levels, found ${levels.length}.`)
  }
  const signatures = new Set<string>()
  for (const level of levels) {
    const validation = validateLevel(level)
    errors.push(...validation.errors.map(error => `Level ${level.id}: ${error}`))
    const signature = JSON.stringify(level.layers.map(layer => [layer.color, layer.geometry, layer.special]))
    if (signatures.has(signature)) errors.push(`Level ${level.id} duplicates another arrangement.`)
    signatures.add(signature)
  }
  return { valid: errors.length === 0, errors }
}
