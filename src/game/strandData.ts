import {
  getCustomKnitNormal,
  getCustomKnitPoint,
  getKnitRadius,
  yarnLayerData as defaultLayers,
  type CustomKnitGeometry,
  type KnitGeometry,
  type YarnLayerData,
} from './yarnLayers'
import type { SpecialYarnType } from './specialYarn'

export type Vector3Tuple = [number, number, number]
export type YarnStrandDefinition = {
  id: string
  layerId: string
  color: string
  underlayStrandId?: string
  nestedDepth: number
  startPosition: Vector3Tuple
  endPosition: Vector3Tuple
  curve: Vector3Tuple[]
  /** Outward surface normal for every curve point, used to keep the plies on the knit. */
  normals?: Vector3Tuple[]
  connectionIds: string[]
  blocksIds: string[]
  order: number
  special?: YarnLayerData['special']
  specialYarn?: SpecialYarnType
}

type Vec = { x: number; y: number; z: number }
type KnitPath = { curve: Vector3Tuple[]; normals: Vector3Tuple[] }

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: Vec, b: Vec): Vec => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const normalize = (v: Vec): Vec => {
  const length = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / length, y: v.y / length, z: v.z / length }
}

const stitchProfile: Array<[number, number]> = [
  [-0.50, 0.35], [-0.44, 0.25], [-0.38, 0.12], [-0.31, -0.05],
  [-0.23, -0.20], [-0.15, -0.30], [-0.08, -0.35], [0.00, -0.37],
  [0.08, -0.35], [0.15, -0.30], [0.23, -0.20], [0.31, -0.05],
  [0.38, 0.12], [0.44, 0.25], [0.50, 0.35],
]

export function getKnitCourseOffsetV(across: number) {
  const offsetU = clamp01(across) - 0.5
  for (let index = 1; index < stitchProfile.length; index++) {
    const [rightU, rightV] = stitchProfile[index]
    if (offsetU > rightU) continue
    const [leftU, leftV] = stitchProfile[index - 1]
    const progress = (offsetU - leftU) / (rightU - leftU)
    return leftV + (rightV - leftV) * progress
  }
  return stitchProfile[stitchProfile.length - 1][1]
}

export type DependencyStyle = 'chain' | 'woven' | 'gated' | 'braided'

export function getSculptureHeight(layers: YarnLayerData[]) {
  const customs = layers.filter((layer): layer is YarnLayerData & { geometry: CustomKnitGeometry } => layer.geometry.kind === 'custom')
  if (layers.length > 0 && customs.length === layers.length) {
    const bounds = customs.map(layer => {
      const geometry = layer.geometry
      return { min: geometry.position[1] - geometry.height / 2, max: geometry.position[1] + geometry.height / 2 }
    })
    return Math.max(...bounds.map(bound => bound.max)) - Math.min(...bounds.map(bound => bound.min))
  }
  return layers.reduce((height, layer) => height + (layer.geometry.kind === 'knit' || layer.geometry.kind === 'custom' ? layer.geometry.height : layer.geometry.radius * 2), 0)
}

export function getSculptureFloor(layers: YarnLayerData[]) {
  const customs = layers.filter((layer): layer is YarnLayerData & { geometry: CustomKnitGeometry } => layer.geometry.kind === 'custom')
  if (layers.length > 0 && customs.length === layers.length)
    return Math.min(...customs.map(layer => layer.geometry.position[1] - layer.geometry.height / 2))
  return -getSculptureHeight(layers) / 2
}

function customSurface(geometry: CustomKnitGeometry, u: number, v: number, stitch: number, row: number, pointIndex: number) {
  const wraps = geometry.shape !== 'panel' && geometry.shape !== 'wedge'
  const cu = wraps ? ((u % 1) + 1) % 1 : clamp01(u)
  const cv = clamp01(v)
  const point = getCustomKnitPoint(geometry, cu, cv)
  const normal = getCustomKnitNormal(geometry, cu, cv)
  const pattern = geometry.knitPattern ?? (geometry.shape === 'waffle-cone' ? 'basketweave' : geometry.shape === 'pot' ? 'rib' : geometry.shape === 'garland' ? 'cable' : 'stockinette')
  const irregularity = 0.78 + 0.22 * Math.sin(stitch * 2.17 + row * 1.31 + pointIndex * 0.61)
  const patternBoost = pattern === 'rib'
    ? 0.16 * Math.cos(u * geometry.stitches * Math.PI * 2)
    : pattern === 'seed'
      ? ((stitch + row) % 2 === 0 ? 0.18 : -0.06)
      : pattern === 'cable'
        ? 0.14 * Math.sin((u * geometry.stitches * 0.5 + row * 0.5) * Math.PI * 2)
        : pattern === 'boucle'
          ? 0.16 * Math.sin(stitch * 3.7 + row * 2.3)
          : 0
  const relief = geometry.tubeRadius * (0.4 + 0.3 * irregularity + patternBoost)
  return {
    point: {
      x: point.x + normal.x * relief,
      y: point.y + normal.y * relief,
      z: point.z + normal.z * relief,
    },
    normal,
  }
}

function customKnitCourse(geometry: CustomKnitGeometry, row: number): KnitPath {
  const curve: Vector3Tuple[] = []
  const normals: Vector3Tuple[] = []
  const pattern = geometry.knitPattern ?? (geometry.shape === 'waffle-cone' ? 'basketweave' : geometry.shape === 'pot' ? 'rib' : geometry.shape === 'garland' ? 'cable' : 'stockinette')
  const rowStagger = pattern === 'stockinette' || pattern === 'seed' ? (row % 2) * 0.25 : 0
  for (let stitch = 0; stitch < geometry.stitches; stitch++) {
    for (let pointIndex = 0; pointIndex < stitchProfile.length; pointIndex++) {
      const [offsetU, offsetV] = stitchProfile[pointIndex]
      const u = (stitch + 0.5 + rowStagger + offsetU) / geometry.stitches
      const vShift = pattern === 'cable'
        ? Math.sin((stitch / Math.max(1, geometry.stitches)) * Math.PI * 6 + row) * 0.12
        : 0
      const v = (row + 0.5 + offsetV + vShift) / geometry.rows
      const sample = customSurface(geometry, u, v, stitch, row, pointIndex)
      curve.push([sample.point.x, sample.point.y, sample.point.z])
      normals.push([sample.normal.x, sample.normal.y, sample.normal.z])
    }
  }
  if (geometry.shape !== 'panel' && geometry.shape !== 'wedge' && curve.length) {
    curve.push([...curve[0]] as Vector3Tuple)
    normals.push([...normals[0]] as Vector3Tuple)
  }
  return { curve, normals }
}

function knitSurface(geometry: KnitGeometry, layerY: number, localY: number, theta: number) {
  const radius = getKnitRadius(geometry, localY, theta)
  return { x: Math.cos(theta) * radius, y: layerY + localY, z: Math.sin(theta) * radius }
}

function knitSurfaceNormal(geometry: KnitGeometry, layerY: number, localY: number, theta: number): Vec {
  const epsilon = 0.007
  const center = knitSurface(geometry, layerY, localY, theta)
  const around = knitSurface(geometry, layerY, localY, theta + epsilon)
  const upward = knitSurface(geometry, layerY, Math.min(geometry.height, localY + 0.005), theta)
  const tangentU = { x: around.x - center.x, y: around.y - center.y, z: around.z - center.z }
  const tangentV = { x: upward.x - center.x, y: upward.y - center.y, z: upward.z - center.z }
  let normal = normalize(cross(tangentV, tangentU))
  const radial = { x: center.x, y: 0, z: center.z }
  if (dot(normal, radial) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  return normal
}

function knitCourse(layer: YarnLayerData, layerY: number, row: number): KnitPath {
  const geometry = layer.geometry
  if (geometry.kind !== 'knit') return { curve: [], normals: [] }
  const step = Math.PI * 2 / geometry.stitches
  const course = geometry.height / geometry.rows
  const curve: Vector3Tuple[] = []
  const normals: Vector3Tuple[] = []
  for (let stitch = 0; stitch < geometry.stitches; stitch++) {
    const center = stitch * step
    for (let pointIndex = 0; pointIndex < stitchProfile.length; pointIndex++) {
      const [offsetU, offsetV] = stitchProfile[pointIndex]
      const theta = center + offsetU * step
      const localY = Math.max(0, Math.min(geometry.height, (row + 0.5 + offsetV) * course))
      const point = knitSurface(geometry, layerY, localY, theta)
      const normal = knitSurfaceNormal(geometry, layerY, localY, theta)
      const irregularity = 0.78 + 0.22 * Math.sin(stitch * 2.17 + row * 1.31 + pointIndex * 0.61)
      const relief = geometry.tubeRadius * (0.36 + 0.28 * irregularity)
      curve.push([point.x + normal.x * relief, point.y + normal.y * relief, point.z + normal.z * relief])
      normals.push([normal.x, normal.y, normal.z])
    }
  }
  if (curve.length) {
    curve.push([...curve[0]] as Vector3Tuple)
    normals.push([...normals[0]] as Vector3Tuple)
  }
  return { curve, normals }
}

function woundBall(layer: YarnLayerData, layerY: number, strand: number): KnitPath {
  const geometry = layer.geometry
  if (geometry.kind !== 'ball') return { curve: [], normals: [] }
  const curve: Vector3Tuple[] = []
  const normals: Vector3Tuple[] = []
  const samples = 110
  const centerY = layerY + geometry.radius
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const latitude = -Math.PI / 2 + t * Math.PI
    const longitude = strand / geometry.strands * Math.PI * 2 + t * Math.PI * 5
    const wobble = 1 + 0.022 * Math.sin(t * 37 + strand * 5.3)
    const radius = (geometry.radius + 0.01) * wobble
    const x = Math.cos(latitude) * Math.cos(longitude) * radius
    const y = Math.sin(latitude) * radius
    const z = Math.cos(latitude) * Math.sin(longitude) * radius
    const normal = normalize({ x, y, z })
    curve.push([x, centerY + y, z])
    normals.push([normal.x, normal.y, normal.z])
  }
  return { curve, normals }
}

function transformLayerPoint(layer: YarnLayerData, point: Vector3Tuple): Vec {
  if (layer.geometry.kind !== 'custom') return { x: point[0], y: point[1], z: point[2] }
  const [rx, ry, rz] = layer.geometry.rotation ?? [0, 0, 0]
  const x1 = point[0]
  const y1 = point[1] * Math.cos(rx) - point[2] * Math.sin(rx)
  const z1 = point[1] * Math.sin(rx) + point[2] * Math.cos(rx)
  const x2 = x1 * Math.cos(ry) + z1 * Math.sin(ry)
  const y2 = y1
  const z2 = -x1 * Math.sin(ry) + z1 * Math.cos(ry)
  return {
    x: x2 * Math.cos(rz) - y2 * Math.sin(rz) + layer.geometry.position[0],
    y: x2 * Math.sin(rz) + y2 * Math.cos(rz) + layer.geometry.position[1],
    z: z2 + layer.geometry.position[2],
  }
}

function sampleCurve(curve: Vector3Tuple[], layer: YarnLayerData) {
  const stride = Math.max(1, Math.floor(curve.length / 48))
  return curve.filter((_, index) => index % stride === 0)
    .map(point => transformLayerPoint(layer, point))
}

function meanNearestPathDistance(source: Vec[], target: Vec[]) {
  let total = 0
  for (const point of source) {
    let nearest = Number.POSITIVE_INFINITY
    for (const candidate of target)
      nearest = Math.min(nearest, Math.hypot(candidate.x - point.x, candidate.y - point.y, candidate.z - point.z))
    total += nearest
  }
  return total / source.length
}

export function createYarnStrands(
  layers: YarnLayerData[] = defaultLayers,
  dependencyStyle: DependencyStyle = 'chain',
  options?: { layerAware?: boolean; parallelCourses?: boolean },
): YarnStrandDefinition[] {
  const layerAware = options?.layerAware ?? false
  const parallelCourses = options?.parallelCourses ?? false
  const sculptureHeight = getSculptureHeight(layers)
  const yByLayer = new Map<string, number>()
  let cursor = -sculptureHeight / 2
  for (const layer of layers) {
    yByLayer.set(layer.id, layer.geometry.kind === 'custom' ? 0 : cursor)
    if (layer.geometry.kind !== 'custom') cursor += layer.geometry.kind === 'knit' ? layer.geometry.height : layer.geometry.radius * 2
  }

  // When layerAware is enabled, process covering outer layers before the inner
  // underlay layers they conceal so outer-to-inner edges never form forward cycles.
  let orderedLayers = [...layers].reverse()
  if (layerAware) {
    const byId = new Map(layers.map(layer => [layer.id, layer]))
    const coveredCount = new Map<string, number>()
    for (const layer of layers) coveredCount.set(layer.id, 0)
    for (const layer of layers) {
      if (layer.underlayLayerId && byId.has(layer.underlayLayerId) && layer.underlayLayerId !== layer.id) {
        coveredCount.set(layer.underlayLayerId, (coveredCount.get(layer.underlayLayerId) ?? 0) + 1)
      }
    }
    const queue = orderedLayers.filter(layer => (coveredCount.get(layer.id) ?? 0) === 0)
    const topo: YarnLayerData[] = []
    const visited = new Set<string>()
    while (queue.length) {
      const current = queue.shift()!
      if (visited.has(current.id)) continue
      visited.add(current.id)
      topo.push(current)
      const targetId = current.underlayLayerId
      if (targetId && coveredCount.has(targetId)) {
        const nextCount = (coveredCount.get(targetId) ?? 1) - 1
        coveredCount.set(targetId, nextCount)
        if (nextCount <= 0) {
          const targetLayer = byId.get(targetId)
          if (targetLayer) queue.push(targetLayer)
        }
      }
    }
    for (const layer of orderedLayers) {
      if (!visited.has(layer.id)) topo.push(layer)
    }
    orderedLayers = topo
  }

  const raw: Array<Omit<YarnStrandDefinition, 'connectionIds' | 'blocksIds' | 'order' | 'underlayStrandId' | 'nestedDepth'>> = []
  for (const layer of orderedLayers) {
    const y = yByLayer.get(layer.id) ?? 0
    if (layer.geometry.kind === 'custom') {
      for (let row = layer.geometry.rows - 1; row >= 0; row--) {
        const { curve, normals } = customKnitCourse(layer.geometry, row)
        raw.push({ id: `${layer.id}-course-${row}`, layerId: layer.id, color: layer.color, startPosition: curve[0], endPosition: curve[curve.length - 1], curve, normals, special: layer.special })
      }
    } else if (layer.geometry.kind === 'ball') {
      for (let strand = 0; strand < layer.geometry.strands; strand++) {
        const { curve, normals } = woundBall(layer, y, strand)
        raw.push({ id: `${layer.id}-wrap-${strand}`, layerId: layer.id, color: layer.color, startPosition: curve[0], endPosition: curve[curve.length - 1], curve, normals, special: layer.special })
      }
    } else {
      for (let row = layer.geometry.rows - 1; row >= 0; row--) {
        const { curve, normals } = knitCourse(layer, y, row)
        raw.push({ id: `${layer.id}-course-${row}`, layerId: layer.id, color: layer.color, startPosition: curve[0], endPosition: curve[curve.length - 1], curve, normals, special: layer.special })
      }
    }
  }
  const layerById = new Map(layers.map(layer => [layer.id, layer]))
  const sampledCurves = new Map<string, Vec[]>(raw.map(strand => [
    strand.id,
    sampleCurve(strand.curve, layerById.get(strand.layerId)!),
  ] as const))

  const indexById = new Map(raw.map((strand, index) => [strand.id, index]))
  const layerStrandIndices = new Map<string, number[]>()
  raw.forEach((strand, index) => {
    const list = layerStrandIndices.get(strand.layerId) ?? []
    list.push(index)
    layerStrandIndices.set(strand.layerId, list)
  })

  // Map covering outer layers to the inner underlay layers they conceal.
  const coveredByLayers = new Map<string, string[]>()
  if (layerAware) {
    for (const layer of layers) {
      if (layer.underlayLayerId && layerById.has(layer.underlayLayerId) && layer.underlayLayerId !== layer.id) {
        const list = coveredByLayers.get(layer.underlayLayerId) ?? []
        list.push(layer.id)
        coveredByLayers.set(layer.underlayLayerId, list)
      }
    }
  }

  const prerequisitesByIndex = raw.map((strand, index) => {
    const prerequisites = new Set<string>()
    if (!layerAware) {
      if (index > 0 && dependencyStyle === 'chain') prerequisites.add(raw[index - 1].id)
      if (dependencyStyle === 'woven' && index > 0) {
        if (index % 3 === 1) prerequisites.add(raw[index - 1].id)
        else if (index % 3 === 2) prerequisites.add(raw[index - 2].id)
        else { prerequisites.add(raw[index - 1].id); prerequisites.add(raw[index - 2].id) }
      }
      if (dependencyStyle === 'gated' && index > 0) {
        const position = index % 4
        if (position === 1) prerequisites.add(raw[index - 1].id)
        else if (position === 2) prerequisites.add(raw[index - 2].id)
        else if (position === 3) prerequisites.add(raw[index - 3].id)
        else for (let back = 1; back <= 3; back++) prerequisites.add(raw[index - back].id)
      }
      if (dependencyStyle === 'braided' && index > 0) {
        if (index % 2 === 1) prerequisites.add(raw[index - 1].id)
        else prerequisites.add(raw[index - 2].id)
        if (index % 4 === 3) prerequisites.add(raw[index - 2].id)
      }
      return prerequisites
    }

    // Within-layer course progression: unless parallelCourses is enabled for
    // top/bottom two-half pieces, deeper courses unlock sequentially/woven.
    const sameLayer = layerStrandIndices.get(strand.layerId) ?? []
    const localPos = sameLayer.indexOf(index)
    if (localPos > 0 && !parallelCourses) {
      if (dependencyStyle === 'chain') {
        prerequisites.add(raw[sameLayer[localPos - 1]].id)
      } else if (dependencyStyle === 'woven') {
        if (localPos % 3 === 1) prerequisites.add(raw[sameLayer[localPos - 1]].id)
        else if (localPos % 3 === 2) prerequisites.add(raw[sameLayer[localPos - 2]].id)
        else {
          prerequisites.add(raw[sameLayer[localPos - 1]].id)
          prerequisites.add(raw[sameLayer[localPos - 2]].id)
        }
      } else if (dependencyStyle === 'gated') {
        const position = localPos % 4
        if (position === 1) prerequisites.add(raw[sameLayer[localPos - 1]].id)
        else if (position === 2) prerequisites.add(raw[sameLayer[localPos - 2]].id)
        else if (position === 3) prerequisites.add(raw[sameLayer[localPos - 3]].id)
        else for (let back = 1; back <= 3; back++) prerequisites.add(raw[sameLayer[localPos - back]].id)
      } else {
        if (localPos % 2 === 1) prerequisites.add(raw[sameLayer[localPos - 1]].id)
        else prerequisites.add(raw[sameLayer[localPos - 2]].id)
        if (localPos % 4 === 3) prerequisites.add(raw[sameLayer[localPos - 2]].id)
      }
    }

    // Outer-to-inner layer blocking: strands on a covered core remain locked until
    // the covering outer strands (with lower order) are unravelled.
    const coverIds = coveredByLayers.get(strand.layerId) ?? []
    for (const coverLayerId of coverIds) {
      const coverIndices = (layerStrandIndices.get(coverLayerId) ?? []).filter(ci => ci < index)
      if (!coverIndices.length) continue
      const sourcePath = sampledCurves.get(strand.id)!
      const sortedCovers = [...coverIndices].sort((a, b) =>
        meanNearestPathDistance(sourcePath, sampledCurves.get(raw[a].id)!)
        - meanNearestPathDistance(sourcePath, sampledCurves.get(raw[b].id)!),
      )
      const bindCount = Math.min(sortedCovers.length, coverIndices.length >= 3 ? 2 : 1)
      for (let k = 0; k < bindCount; k++) {
        prerequisites.add(raw[sortedCovers[k]].id)
      }
    }

    return prerequisites
  })

  const blocksById = new Map<string, string[]>(raw.map(strand => [strand.id, []]))
  raw.forEach((strand, index) => {
    for (const prereqId of prerequisitesByIndex[index]) {
      blocksById.get(prereqId)?.push(strand.id)
    }
  })

  return raw.map((strand, index) => {
    const layer = layerById.get(strand.layerId)
    const underlayLayer = layer?.underlayLayerId
      ? layerById.get(layer.underlayLayerId)
      : undefined
    let underlayStrand: typeof raw[number] | undefined
    if (underlayLayer) {
      const candidates = raw.filter(item => item.layerId === underlayLayer.id)
      if (candidates.length) {
        const sourcePath = sampledCurves.get(strand.id)!
        underlayStrand = candidates.reduce((closest, candidate) => {
          const targetPath = sampledCurves.get(candidate.id)!
          const closestPath = sampledCurves.get(closest.id)!
          const distance = meanNearestPathDistance(sourcePath, targetPath)
          const closestDistance = meanNearestPathDistance(sourcePath, closestPath)
          return distance < closestDistance ? candidate : closest
        })
      }
    }
    const nestedDepth = underlayLayer
      ? Math.max(1, Math.abs(layers.findIndex(item => item.id === underlayLayer.id) - layers.findIndex(item => item.id === strand.layerId)))
      : 0
    const connectionIds = [...prerequisitesByIndex[index]].filter(id => (indexById.get(id) ?? Infinity) < index)
    const blocksIds = layerAware
      ? (blocksById.get(strand.id) ?? [])
      : (index + 1 < raw.length ? [raw[index + 1].id] : [])
    return {
      ...strand,
      underlayStrandId: underlayStrand?.id,
      nestedDepth,
      order: index,
      connectionIds,
      blocksIds,
      specialYarn: strand.special === 'sparkle' || strand.special === 'plush' ? undefined : strand.special,
    }
  })
}

export const initialYarnStrands = createYarnStrands()
