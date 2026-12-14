import * as THREE from 'three'
import { getSculptureFloor } from './strandData'
import { getCustomKnitNormal, getCustomKnitPoint, getKnitRadius, type KnitPattern, type YarnLayerData } from './yarnLayers'

export type CourseKnitGeometry = {
  geometry: THREE.BufferGeometry
  stitchCount: number
  stitchIndexRanges: Array<{ start: number; count: number }>
  stitchCenters: THREE.Vector3[]
  stitchNormals: THREE.Vector3[]
}

const RADIAL_SIDES = 9
const TMP_P = new THREE.Vector3()
const TMP_U = new THREE.Vector3()
const TMP_V = new THREE.Vector3()

type SurfaceFrame = {
  point: THREE.Vector3
  tangentU: THREE.Vector3
  tangentV: THREE.Vector3
  normal: THREE.Vector3
  spanU: number
  spanV: number
}

function defaultPatternForLayer(layer: YarnLayerData): KnitPattern {
  if (layer.geometry.kind !== 'custom') return 'stockinette'
  if (layer.geometry.knitPattern) return layer.geometry.knitPattern
  if (layer.geometry.shape === 'waffle-cone') return 'basketweave'
  if (layer.geometry.shape === 'pot') return 'rib'
  if (layer.geometry.shape === 'garland' || layer.geometry.shape === 'ruffle') return 'cable'
  return 'stockinette'
}

function sampleRawLayerPoint(layer: YarnLayerData, layerY: number, u: number, v: number, inset = 0) {
  const g = layer.geometry
  if (g.kind === 'custom') {
    const wraps = g.shape !== 'panel' && g.shape !== 'wedge'
    const cu = wraps ? ((u % 1) + 1) % 1 : Math.max(0, Math.min(1, u))
    const cv = Math.max(0.01, Math.min(0.99, v))
    const pt = getCustomKnitPoint(g, cu, cv)
    const n = getCustomKnitNormal(g, cu, cv)
    return {
      point: new THREE.Vector3(pt.x - n.x * inset, pt.y - n.y * inset, pt.z - n.z * inset),
      normal: new THREE.Vector3(n.x, n.y, n.z),
    }
  }
  if (g.kind === 'knit') {
    const cu = ((u % 1) + 1) % 1
    const cv = Math.max(0.01, Math.min(0.99, v))
    const theta = cu * Math.PI * 2
    const localY = cv * g.height
    const radius = Math.max(0.04, getKnitRadius(g, localY, theta) - inset)
    const n = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta))
    return {
      point: new THREE.Vector3(Math.cos(theta) * radius, layerY + localY, Math.sin(theta) * radius),
      normal: n,
    }
  }
  const cu = ((u % 1) + 1) % 1
  const cv = Math.max(0.04, Math.min(0.96, v))
  const lat = (cv - 0.5) * Math.PI
  const lon = cu * Math.PI * 2
  const r = Math.max(0.04, g.radius - inset)
  const n = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon))
  return {
    point: n.clone().multiplyScalar(r).add(new THREE.Vector3(0, layerY + g.radius, 0)),
    normal: n,
  }
}

function sampleSurfaceFrame(layer: YarnLayerData, layerY: number, u: number, v: number, du: number, dv: number, inset = 0): SurfaceFrame {
  const c = sampleRawLayerPoint(layer, layerY, u, v, inset)
  const uNext = sampleRawLayerPoint(layer, layerY, u + du * 0.5, v, inset)
  const uPrev = sampleRawLayerPoint(layer, layerY, u - du * 0.5, v, inset)
  const vNext = sampleRawLayerPoint(layer, layerY, u, Math.min(0.99, v + dv * 0.5), inset)
  const vPrev = sampleRawLayerPoint(layer, layerY, u, Math.max(0.01, v - dv * 0.5), inset)

  TMP_U.copy(uNext.point).sub(uPrev.point)
  const spanU = Math.max(0.012, TMP_U.length())
  if (TMP_U.lengthSq() < 1e-8) TMP_U.set(1, 0, 0)
  TMP_U.normalize()

  TMP_V.copy(vNext.point).sub(vPrev.point)
  const spanV = Math.max(0.014, TMP_V.length())
  if (TMP_V.lengthSq() < 1e-8) TMP_V.set(0, 1, 0)
  // Orthonormalize tangentV against normal & tangentU so loop legs don't shear cleanly.
  TMP_V.addScaledVector(c.normal, -TMP_V.dot(c.normal))
  if (TMP_V.lengthSq() < 1e-8) TMP_V.crossVectors(c.normal, TMP_U)
  TMP_V.normalize()

  const tangentU = TMP_U.clone()
  const tangentV = TMP_V.clone()
  return {
    point: c.point,
    tangentU,
    tangentV,
    normal: c.normal,
    spanU,
    spanV,
  }
}

type BatchBuffers = {
  positions: number[]
  normals: number[]
  uvs: number[]
  colors: number[]
  indices: number[]
}

function appendLegSpline(
  buf: BatchBuffers,
  spinePoints: THREE.Vector3[],
  outNormals: THREE.Vector3[],
  radii: number[],
  aoWeights: number[],
  baseHueTint: [number, number, number],
  uTileOffset: number,
) {
  const ringCount = spinePoints.length
  const baseVert = buf.positions.length / 3
  let arcLen = 0
  const prevNormal = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const binormal = new THREE.Vector3()
  const surfNorm = new THREE.Vector3()

  for (let i = 0; i < ringCount; i++) {
    const center = spinePoints[i]
    if (i > 0) arcLen += center.distanceTo(spinePoints[i - 1])
    const prev = spinePoints[Math.max(0, i - 1)]
    const next = spinePoints[Math.min(ringCount - 1, i + 1)]
    tangent.copy(next).sub(prev)
    if (tangent.lengthSq() < 1e-9) tangent.set(0, -1, 0)
    tangent.normalize()

    const hint = outNormals[i]
    prevNormal.copy(hint).addScaledVector(tangent, -hint.dot(tangent))
    if (prevNormal.lengthSq() < 1e-8) {
      prevNormal.set(0, 0, 1).addScaledVector(tangent, -tangent.z)
      if (prevNormal.lengthSq() < 1e-8) prevNormal.set(1, 0, 0)
    }
    prevNormal.normalize()
    binormal.crossVectors(tangent, prevNormal).normalize()

    const r = radii[i]
    const ao = aoWeights[i]
    const uCoord = uTileOffset + arcLen * 24

    for (let j = 0; j < RADIAL_SIDES; j++) {
      const angle = (j / RADIAL_SIDES) * Math.PI * 2
      const cosA = Math.cos(angle)
      const sinA = Math.sin(angle)
      surfNorm.copy(prevNormal).multiplyScalar(cosA).addScaledVector(binormal, sinA).normalize()
      // Deep 3-ply twisted rope cross-section + slub variation so wool lines read clearly
      const plyWave = Math.cos(angle * 3 + arcLen * 68)
      const fiberRipple = Math.sin(angle * 5 - arcLen * 95)
      const puff = 1 + 0.14 * plyWave + 0.04 * fiberRipple
      const rr = r * puff
      buf.positions.push(center.x + surfNorm.x * rr, center.y + surfNorm.y * rr, center.z + surfNorm.z * rr)
      buf.normals.push(surfNorm.x, surfNorm.y, surfNorm.z)
      buf.uvs.push(uCoord, j / RADIAL_SIDES)

      // Outer face + ply crowns brighten while ply valleys & V-clefts darken like spun wool fiber
      const facing = Math.max(0, cosA * 0.5 + 0.5)
      const plyAO = 0.78 + 0.24 * plyWave
      const shade = ao * plyAO * (0.78 + 0.28 * facing)
      buf.colors.push(
        Math.min(1.14, baseHueTint[0] * shade),
        Math.min(1.14, baseHueTint[1] * shade),
        Math.min(1.14, baseHueTint[2] * shade),
      )
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    const r0 = baseVert + i * RADIAL_SIDES
    const r1 = baseVert + (i + 1) * RADIAL_SIDES
    for (let j = 0; j < RADIAL_SIDES; j++) {
      const jNext = (j + 1) % RADIAL_SIDES
      const a = r0 + j
      const b = r0 + jNext
      const c = r1 + j
      const d = r1 + jNext
      buf.indices.push(a, b, c, b, d, c)
    }
  }
  const endBase = baseVert + (ringCount - 1) * RADIAL_SIDES
  for (let j = 1; j < RADIAL_SIDES - 1; j++) {
    buf.indices.push(baseVert, baseVert + j + 1, baseVert + j)
    buf.indices.push(endBase, endBase + j, endBase + j + 1)
  }
}

type LocalPathSpec = {
  nodes: Array<[number, number, number, number, number]> // [du, dv, dn, radiusScale, ao]
}

const V_LEFT_LEG: LocalPathSpec = {
  nodes: [
    [-0.36, 0.56, -0.18, 0.72, 0.50],
    [-0.30, 0.36, 0.56, 0.96, 0.86],
    [-0.25, 0.12, 0.94, 1.08, 1.05],
    [-0.17, -0.18, 0.78, 1.02, 0.98],
    [-0.10, -0.42, 0.30, 0.88, 0.72],
    [-0.04, -0.58, -0.20, 0.68, 0.48],
  ],
}

const V_RIGHT_LEG: LocalPathSpec = {
  nodes: [
    [0.36, 0.56, -0.18, 0.72, 0.50],
    [0.30, 0.36, 0.56, 0.96, 0.86],
    [0.25, 0.12, 0.94, 1.08, 1.05],
    [0.17, -0.18, 0.78, 1.02, 0.98],
    [0.10, -0.42, 0.30, 0.88, 0.72],
    [0.04, -0.58, -0.20, 0.68, 0.48],
  ],
}

const PURL_ARC: LocalPathSpec = {
  nodes: [
    [-0.50, -0.06, -0.14, 0.76, 0.50],
    [-0.30, 0.14, 0.52, 1.04, 0.92],
    [0.00, 0.22, 0.74, 1.12, 1.02],
    [0.30, 0.14, 0.52, 1.04, 0.92],
    [0.50, -0.06, -0.14, 0.76, 0.50],
  ],
}

const WAFFLE_A: LocalPathSpec = {
  nodes: [
    [-0.50, -0.48, -0.10, 0.82, 0.56],
    [-0.25, -0.22, 0.88, 1.05, 1.02],
    [0.00, 0.00, 0.98, 1.08, 1.06],
    [0.25, 0.22, 0.88, 1.05, 1.02],
    [0.50, 0.48, -0.10, 0.82, 0.56],
  ],
}

const WAFFLE_B: LocalPathSpec = {
  nodes: [
    [-0.50, 0.48, -0.10, 0.82, 0.56],
    [-0.25, 0.22, 0.62, 0.96, 0.88],
    [0.00, 0.00, 0.52, 0.92, 0.82],
    [0.25, -0.22, 0.62, 0.96, 0.88],
    [0.50, -0.48, -0.10, 0.82, 0.56],
  ],
}

function appendStitchCell(
  buf: BatchBuffers,
  layer: YarnLayerData,
  layerY: number,
  u: number,
  v: number,
  du: number,
  dv: number,
  row: number,
  col: number,
  pattern: KnitPattern,
  inset: number,
) {
  const frame = sampleSurfaceFrame(layer, layerY, u, v, du, dv, inset)
  // Effective physical stitch cell dimensions
  const w = frame.spanU
  const h = frame.spanV
  const baseRadius = layer.geometry.kind === 'custom' || layer.geometry.kind === 'knit'
    ? Math.max(0.012, Math.min(w * 0.34, Math.max(layer.geometry.tubeRadius * 1.6, Math.min(w, h) * 0.28)))
    : Math.max(0.012, Math.min(w, h) * 0.28)
  const archDepth = baseRadius * 1.15

  // Deterministic handmade irregularity & soft wool heathering per stitch
  const seed = Math.sin(row * 19.37 + col * 31.73) * 43758.5453
  const rand = seed - Math.floor(seed)
  const rand2 = Math.sin(row * 7.13 - col * 11.91)
  const wScale = w * (0.98 + (rand - 0.5) * 0.06)
  const hScale = h * (1.02 + rand2 * 0.05)
  const tilt = rand2 * 0.04
  const tint: [number, number, number] = [
    0.97 + rand * 0.07,
    0.96 + (1 - rand) * 0.06,
    0.95 + rand * 0.06,
  ]

  const emitSpec = (spec: LocalPathSpec, depthMult = 1, rMult = 1, seedBias = 0) => {
    const pts: THREE.Vector3[] = []
    const norms: THREE.Vector3[] = []
    const rads: number[] = []
    const aos: number[] = []
    for (let i = 0; i < spec.nodes.length; i++) {
      const [ldu, ldv, ldn, lrs, lao] = spec.nodes[i]
      const cu = ldu + tilt * ldv
      const worldPt = frame.point.clone()
        .addScaledVector(frame.tangentU, cu * wScale)
        .addScaledVector(frame.tangentV, ldv * hScale)
        .addScaledVector(frame.normal, ldn * archDepth * depthMult)
      pts.push(worldPt)
      norms.push(frame.normal.clone())
      rads.push(baseRadius * lrs * rMult)
      aos.push(lao)
    }
    appendLegSpline(buf, pts, norms, rads, aos, tint, (col * 0.37 + row * 0.23 + seedBias))
  }

  if (pattern === 'basketweave') {
    emitSpec(WAFFLE_A, 1.05, 0.96, 0.1)
    emitSpec(WAFFLE_B, 0.98, 0.92, 0.6)
    return frame
  }

  if (pattern === 'rib') {
    if (col % 2 === 0) {
      emitSpec(V_LEFT_LEG, 1.22, 1.14, 0)
      emitSpec(V_RIGHT_LEG, 1.22, 1.14, 0.5)
    } else {
      emitSpec(V_LEFT_LEG, 0.66, 1.04, 0.15)
      emitSpec(V_RIGHT_LEG, 0.66, 1.04, 0.65)
      emitSpec(PURL_ARC, 0.72, 0.96, 0.25)
    }
    return frame
  }

  if (pattern === 'seed') {
    emitSpec(V_LEFT_LEG, 0.88, 1.04, 0)
    emitSpec(V_RIGHT_LEG, 0.88, 1.04, 0.5)
    if ((row + col) % 2 === 0) {
      emitSpec(PURL_ARC, 1.18, 1.14, 0.15)
    }
    return frame
  }

  if (pattern === 'boucle') {
    // Plush rounded amigurumi crochet puff + cross X-legs
    emitSpec(V_LEFT_LEG, 1.05, 1.08, 0)
    emitSpec(V_RIGHT_LEG, 1.05, 1.08, 0.5)
    emitSpec(PURL_ARC, 0.84, 0.88, 0.3)
    return frame
  }

  if (pattern === 'cable') {
    // Chunky diagonally braided cable arches
    const dir = (row + Math.floor(col / 2)) % 2 === 0 ? 1 : -1
    const c1: LocalPathSpec = {
      nodes: [
        [-0.42 * dir, 0.54, -0.10, 0.82, 0.54],
        [-0.18 * dir, 0.20, 0.95, 1.12, 1.04],
        [0.18 * dir, -0.20, 0.95, 1.12, 1.04],
        [0.42 * dir, -0.54, -0.10, 0.82, 0.54],
      ],
    }
    emitSpec(c1, 1.08, 1.08, 0.2)
    emitSpec(V_LEFT_LEG, 0.72, 0.82, 0.7)
    return frame
  }

  // Stockinette: crisp chunky V-stitch
  emitSpec(V_LEFT_LEG, 1.0, 1.02, 0)
  emitSpec(V_RIGHT_LEG, 1.0, 1.02, 0.5)
  return frame
}

function estimateRowStitchCount(layer: YarnLayerData, _layerY: number, v: number, baseStitches: number) {
  if (layer.geometry.kind === 'custom') {
    const g = layer.geometry
    const wraps = g.shape !== 'panel' && g.shape !== 'wedge'
    if (!wraps) return Math.max(4, Math.round(baseStitches * 0.72))
    const samples = 12
    let perimeter = 0
    let prev = getCustomKnitPoint(g, 0, v)
    for (let i = 1; i <= samples; i++) {
      const pt = getCustomKnitPoint(g, i / samples, v)
      perimeter += Math.hypot(pt.x - prev.x, pt.y - prev.y, pt.z - prev.z)
      prev = pt
    }
    const rowHeight = Math.max(0.04, g.height / Math.max(1, g.rows))
    const targetPitch = Math.max(0.048, Math.min(0.092, rowHeight * 0.78))
    return Math.max(6, Math.min(36, Math.round(perimeter / targetPitch)))
  }
  const kg = layer.geometry
  if (kg.kind !== 'knit') return Math.max(8, Math.round(baseStitches * 0.7))
  const r = getKnitRadius(kg, v * kg.height, 0)
  const perimeter = Math.PI * 2 * r
  const targetPitch = Math.max(0.048, Math.min(0.09, (kg.height / kg.rows) * 0.78))
  return Math.max(8, Math.min(34, Math.round(perimeter / targetPitch)))
}

export function buildCourseKnitGeometry(layer: YarnLayerData, layerY: number, row: number): CourseKnitGeometry {
  const g = layer.geometry
  const totalRows = g.kind === 'ball' ? Math.max(4, g.strands) : Math.max(1, g.rows)
  const baseStitches = g.kind === 'ball' ? 18 : Math.max(6, g.stitches)
  const pattern = defaultPatternForLayer(layer)
  const v = (row + 0.5) / totalRows
  const dv = 1 / totalRows
  const cols = estimateRowStitchCount(layer, layerY, v, baseStitches)
  const du = 1 / cols
  const stagger = (pattern === 'stockinette' || pattern === 'seed') ? ((row % 2) * 0.5) / cols : 0

  const buf: BatchBuffers = { positions: [], normals: [], uvs: [], colors: [], indices: [] }
  const stitchIndexRanges: Array<{ start: number; count: number }> = []
  const stitchCenters: THREE.Vector3[] = []
  const stitchNormals: THREE.Vector3[] = []

  const wraps = g.kind !== 'custom' || (g.shape !== 'panel' && g.shape !== 'wedge')
  for (let col = 0; col < cols; col++) {
    const startIdx = buf.indices.length
    const u = (col + 0.5) / cols + (wraps ? stagger : 0)
    const frame = appendStitchCell(buf, layer, layerY, u, v, du, dv, row, col, pattern, 0)
    const count = buf.indices.length - startIdx
    stitchIndexRanges.push({ start: startIdx, count })
    // Local coordinates relative to layer group origin
    stitchCenters.push(frame.point.clone())
    stitchNormals.push(frame.normal.clone())
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3))
  geometry.setIndex(buf.indices)
  geometry.computeBoundingSphere()

  return {
    geometry,
    stitchCount: cols,
    stitchIndexRanges,
    stitchCenters,
    stitchNormals,
  }
}

/**
 * Full 3D pre-existing knitted inner layer core geometry with genuine V-loop stitches.
 * Guarantees the inner layer exposed on Hold-to-Reveal & extraction matches outer knit quality.
 */
export function buildCoreKnitGeometry(layer: YarnLayerData, layerY: number, inset: number): THREE.BufferGeometry {
  const g = layer.geometry
  const totalRows = g.kind === 'ball' ? 6 : Math.max(2, g.rows)
  const baseStitches = g.kind === 'ball' ? 18 : Math.max(6, g.stitches)
  const pattern: KnitPattern = g.kind === 'custom' && g.profile === 'radial-disc' ? 'seed' : 'stockinette'
  const buf: BatchBuffers = { positions: [], normals: [], uvs: [], colors: [], indices: [] }
  const dv = 1 / totalRows
  const wraps = g.kind !== 'custom' || (g.shape !== 'panel' && g.shape !== 'wedge')

  for (let row = 0; row < totalRows; row++) {
    const v = (row + 0.5) / totalRows
    const cols = Math.max(6, Math.round(estimateRowStitchCount(layer, layerY, v, baseStitches) * 0.92))
    const du = 1 / cols
    const stagger = wraps ? ((row % 2) * 0.5) / cols : 0
    for (let col = 0; col < cols; col++) {
      const u = (col + 0.5) / cols + stagger
      appendStitchCell(buf, layer, layerY, u, v, du, dv, row, col, pattern, inset)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3))
  geometry.setIndex(buf.indices)
  geometry.computeBoundingSphere()
  return geometry
}

export function updateCourseStitchMask(
  course: CourseKnitGeometry,
  startStitch: number,
  peeledCount: number,
  originalIndices: { current: number[] | null },
) {
  const index = course.geometry.getIndex()
  if (!index) return
  if (peeledCount <= 0) {
    if (originalIndices.current) {
      index.array.set(originalIndices.current)
      index.needsUpdate = true
      originalIndices.current = null
    }
    return
  }
  if (!originalIndices.current) originalIndices.current = Array.from(index.array)
  else index.array.set(originalIndices.current)

  const count = Math.min(course.stitchCount, peeledCount)
  for (let offset = 0; offset < count; offset++) {
    const stitchIdx = ((startStitch + offset) % course.stitchCount + course.stitchCount) % course.stitchCount
    const range = course.stitchIndexRanges[stitchIdx]
    const end = range.start + range.count
    for (let i = range.start; i < end; i += 3) {
      const vertex = originalIndices.current[i]
      index.array[i] = vertex
      index.array[i + 1] = vertex
      index.array[i + 2] = vertex
    }
  }
  index.needsUpdate = true
}

export function getLayerCenterY(layers: YarnLayerData[]) {
  return getSculptureFloor(layers)
}

export function makeInvisiblePlaceholder() {
  return TMP_P
}
