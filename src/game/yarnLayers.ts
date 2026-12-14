export type YarnLayerState = 'idle' | 'hovered' | 'selected' | 'blocked'
export type KnitProfile = 'straight' | 'bulb' | 'taper' | 'pinch' | 'cabbage'
export type KnitPattern = 'stockinette' | 'rib' | 'seed' | 'basketweave' | 'cable' | 'boucle'
export type CustomKnitProfile = 'berry' | 'petal' | 'leaf' | 'cactus-arm' | 'radial-disc' | 'acorn-cap'

export type KnitGeometry = {
  kind: 'knit'
  height: number
  bottomRadius: number
  topRadius: number
  rows: number
  stitches: number
  tubeRadius: number
  profile?: KnitProfile
  lobes?: number
  /** Distance this surface sits behind its parent surface, along the outward normal. */
  inset?: number
}

export function getKnitRadius(geometry: KnitGeometry, y: number, theta = 0) {
  const t = Math.max(0, Math.min(1, y / geometry.height))
  const base = geometry.bottomRadius + (geometry.topRadius - geometry.bottomRadius) * t
  const fullness = Math.sin(Math.PI * t)
  const scale = Math.min(geometry.bottomRadius, geometry.topRadius)
  const profileOffset = geometry.profile === 'bulb' ? scale * 0.34 * fullness
    : geometry.profile === 'pinch' ? -scale * 0.18 * fullness
      : geometry.profile === 'cabbage' ? scale * 0.16 * fullness : 0
  const lobe = geometry.profile === 'cabbage' ? 1 + Math.cos(theta * (geometry.lobes ?? 7) + t * 0.8) * 0.045 : 1
  return Math.max(0.06, (base + profileOffset) * lobe)
}

export type YarnBallGeometry = {
  kind: 'ball'
  radius: number
  strands: number
}

export type CustomKnitGeometry = {
  kind: 'custom'
  shape: 'panel' | 'box' | 'cylinder' | 'pot' | 'ellipsoid' | 'scoop' | 'cone' | 'inverted-cone' | 'waffle-cone' | 'ring' | 'torus' | 'dome' | 'ruffle' | 'garland' | 'wedge' | 'canopy'
  width: number
  height: number
  depth: number
  rows: number
  stitches: number
  tubeRadius: number
  position: [number, number, number]
  rotation?: [number, number, number]
  knitPattern?: KnitPattern
  profile?: CustomKnitProfile
  /** Distance this surface sits behind its parent surface, along the outward normal. */
  inset?: number
}

function sampleCustom(geometry: CustomKnitGeometry, u: number, v: number) {
  return getCustomKnitPointRaw(geometry, Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)))
}

function getCustomKnitPointRaw(geometry: CustomKnitGeometry, u: number, v: number) {
  const y = (v - 0.5) * geometry.height
  if (geometry.shape === 'panel')
    return { x: (u - 0.5) * geometry.width, y, z: geometry.depth / 2 }
  if (geometry.shape === 'box' || geometry.shape === 'canopy') {
    const isCanopy = geometry.shape === 'canopy'
    const archScaleX = isCanopy ? Math.max(0.015, 1 - Math.pow(v, 1.25) * 0.985) : (1 + Math.sin(v * Math.PI) * 0.04)
    const archScaleZ = isCanopy ? Math.max(0.12, 1 - Math.pow(v, 1.5) * 0.85) : (1 + Math.sin(v * Math.PI) * 0.04)
    const boxY = isCanopy ? (Math.sin(v * Math.PI * 0.5) - 0.36) * geometry.height : y
    const w = geometry.width * archScaleX
    const d = geometry.depth * archScaleZ
    const perimeter = 2 * (w + d)
    const distance = u * perimeter
    let px = 0, pz = 0
    if (distance < w) {
      px = -w / 2 + distance; pz = d / 2
    } else if (distance < w + d) {
      px = w / 2; pz = d / 2 - (distance - w)
    } else if (distance < w * 2 + d) {
      px = w / 2 - (distance - w - d); pz = -d / 2
    } else {
      px = -w / 2; pz = -d / 2 + (distance - w * 2 - d)
    }
    // Soften sharp box corners slightly so wool walls look stuffed and hand-knitted
    const rx = px / (w / 2 || 1)
    const rz = pz / (d / 2 || 1)
    const cornerBlend = 1 - 0.085 * Math.pow(Math.abs(rx * rz), 2)
    return { x: px * cornerBlend, y: boxY, z: pz * cornerBlend }
  }
  if (geometry.shape === 'wedge') {
    const radius = v * geometry.width * 0.5
    const angle = (u - 0.5) * Math.PI / 3
    return {
      x: Math.sin(angle) * radius,
      y: geometry.height * 0.5 + Math.sin(u * Math.PI * 18) * 0.004,
      z: Math.cos(angle) * radius,
    }
  }
  if (geometry.shape === 'cone' || geometry.shape === 'inverted-cone' || geometry.shape === 'waffle-cone') {
    const taper = Math.pow(geometry.shape === 'cone' ? 1 - v : v, geometry.shape === 'waffle-cone' ? 0.84 : 1)
    const angle = u * Math.PI * 2
    const diagonalA = Math.max(0, Math.cos(Math.PI * (u * geometry.stitches - v * geometry.rows)))
    const diagonalB = Math.max(0, Math.cos(Math.PI * (u * geometry.stitches + v * geometry.rows)))
    const waffle = geometry.shape === 'waffle-cone'
      ? geometry.tubeRadius * 0.72 * Math.sin(Math.PI * v) ** 2 * (diagonalA ** 7 + diagonalB ** 7)
      : 0
    const radiusScale = taper + waffle / Math.max(geometry.width, geometry.depth) * 2
    return {
      x: Math.cos(angle) * geometry.width * 0.5 * radiusScale,
      y,
      z: Math.sin(angle) * geometry.depth * 0.5 * radiusScale,
    }
  }
  if (geometry.shape === 'ring') {
    const angle = u * Math.PI * 2
    const crossSection = (v - 0.5) * Math.PI * 2
    const majorX = geometry.width * 0.31, minorX = geometry.width * 0.19
    const majorZ = geometry.depth * 0.31, minorZ = geometry.depth * 0.19
    return {
      x: (majorX + Math.cos(crossSection) * minorX) * Math.cos(angle),
      y: Math.sin(crossSection) * geometry.height * 0.5,
      z: (majorZ + Math.cos(crossSection) * minorZ) * Math.sin(angle),
    }
  }
  if (geometry.shape === 'torus') {
    // Matches Three.js TorusGeometry(1, 0.28) in XY plane scaled by (sx, sy, sz).
    const angle = u * Math.PI * 2
    const tube = (v - 0.5) * Math.PI * 2
    const r = 1 + 0.28 * Math.cos(tube)
    return {
      x: (geometry.width / 2.56) * r * Math.cos(angle),
      y: (geometry.height / 2.56) * r * Math.sin(angle),
      z: geometry.depth * 0.5 * Math.sin(tube),
    }
  }
  if (geometry.shape === 'dome') {
    // Matches SphereGeometry upper hemisphere (theta: 0..2PI, phi: 0..PI/1.9).
    const angle = u * Math.PI * 2
    const phi = (1 - v) * (Math.PI / 1.9)
    const ring = Math.sin(phi)
    return {
      x: ring * Math.cos(angle) * geometry.width * 0.5,
      y: Math.cos(phi) * geometry.height * 0.5,
      z: ring * Math.sin(angle) * geometry.depth * 0.5,
    }
  }
  if (geometry.shape === 'garland') {
    const angle = u * Math.PI * 2
    const crossSection = (v - 0.5) * Math.PI * 2
    const braid = 1 + Math.cos(angle * geometry.stitches * 0.5 + crossSection * 2) * 0.1
    const centerY = Math.cos(angle * 5) * geometry.height * 0.14
    const majorX = geometry.width * 0.38, minorX = geometry.width * 0.11
    const majorZ = geometry.depth * 0.38, minorZ = geometry.depth * 0.11
    return {
      x: (majorX + Math.cos(crossSection) * minorX * braid) * Math.cos(angle),
      y: centerY + Math.sin(crossSection) * geometry.height * 0.2 * braid,
      z: (majorZ + Math.cos(crossSection) * minorZ * braid) * Math.sin(angle),
    }
  }
  if (geometry.shape === 'ruffle') {
    const angle = u * Math.PI * 2
    const scallop = 1 + Math.cos(angle * 12) * 0.075
    return {
      x: Math.cos(angle) * geometry.width * 0.5 * scallop,
      y,
      z: Math.sin(angle) * geometry.depth * 0.5 * scallop,
    }
  }
  if (geometry.profile === 'radial-disc') {
    // Domed concentric disc: v=0..1 maps from center out to rim (theta = u*2*PI).
    // If height < depth we orient in XZ (like soil), else XY facing +Z (like sunflower head).
    const rFrac = Math.max(0.06, v)
    const angle = u * Math.PI * 2
    const dome = Math.cos(v * Math.PI * 0.5)
    if (geometry.height <= geometry.depth) {
      return {
        x: Math.cos(angle) * geometry.width * 0.5 * rFrac,
        y: geometry.height * 0.5 * (dome * 0.9 - 0.15),
        z: Math.sin(angle) * geometry.depth * 0.5 * rFrac,
      }
    }
    return {
      x: Math.cos(angle) * geometry.width * 0.5 * rFrac,
      y: Math.sin(angle) * geometry.height * 0.5 * rFrac,
      z: geometry.depth * 0.5 * (dome * 0.95 - 0.12),
    }
  }
  if (geometry.profile === 'berry') {
    // Plump heart-strawberry profile: wide rounded upper shoulder (v~0.72) tapering to a soft rounded tip at v=0.
    const latitude = (v - 0.5) * Math.PI
    const longitude = u * Math.PI * 2
    const berryTaper = 0.42 + 0.68 * Math.pow(Math.sin(v * Math.PI * 0.84), 0.72)
    const dome = Math.sin(Math.max(0.02, Math.min(0.98, v)) * Math.PI)
    const fullness = Math.pow(dome, 0.45) * berryTaper
    return {
      x: Math.cos(longitude) * geometry.width * 0.5 * fullness,
      y: Math.sin(latitude) * geometry.height * 0.5,
      z: Math.sin(longitude) * geometry.depth * 0.5 * fullness,
    }
  }
  if (geometry.profile === 'petal') {
    // Crocheted teardrop flower petal oriented along local +X with pointed rounded tip & subtle cup curve.
    const crossSection = u * Math.PI * 2
    const along = v // 0 = base near center, 1 = rounded tip
    const envelope = Math.sin(Math.pow(along, 0.72) * Math.PI)
    const cupCurve = Math.sin(along * Math.PI) * geometry.depth * 0.24
    return {
      x: (along - 0.5) * geometry.width,
      y: Math.cos(crossSection) * geometry.height * 0.5 * envelope,
      z: Math.sin(crossSection) * geometry.depth * 0.5 * envelope + cupCurve,
    }
  }
  if (geometry.profile === 'leaf') {
    // Sculpted knitted leaf with central vein crease and arched natural droop.
    const crossSection = u * Math.PI * 2
    const along = v
    const envelope = Math.sin(Math.pow(along, 0.68) * Math.PI)
    const droop = -Math.pow(along, 1.8) * geometry.height * 0.65
    return {
      x: (along - 0.5) * geometry.width,
      y: Math.cos(crossSection) * geometry.height * 0.5 * envelope + droop,
      z: Math.sin(crossSection) * geometry.depth * 0.5 * envelope,
    }
  }
  if (geometry.profile === 'cactus-arm') {
    // Saguaro cactus arm: smooth upright rounded U-elbow profile bulging cleanly at tip.
    const latitude = (v - 0.5) * Math.PI
    const longitude = u * Math.PI * 2
    const elbowBend = Math.pow(1 - v, 2) * geometry.width * 0.35
    return {
      x: Math.cos(latitude) * Math.cos(longitude) * geometry.width * 0.5 - elbowBend,
      y: Math.sin(latitude) * geometry.height * 0.5,
      z: Math.cos(latitude) * Math.sin(longitude) * geometry.depth * 0.5,
    }
  }
  if (geometry.profile === 'acorn-cap') {
    // Cozy dome acorn cap that hugs the upper half of the acorn cleanly without hollow bowls.
    const polar = v * Math.PI * 0.56 // 0 at bottom rim, PI*0.56 near top crown
    const longitude = u * Math.PI * 2
    const flare = v < 0.16 ? 1 + (0.16 - v) * 0.28 : 1
    return {
      x: Math.cos(polar) * Math.cos(longitude) * geometry.width * 0.5 * flare,
      y: (Math.sin(polar) - 0.35) * geometry.height,
      z: Math.cos(polar) * Math.sin(longitude) * geometry.depth * 0.5 * flare,
    }
  }
  if (geometry.shape === 'ellipsoid' || geometry.shape === 'scoop') {
    const latitude = (v - 0.5) * Math.PI
    const longitude = u * Math.PI * 2
    const edge = Math.pow(Math.max(0, Math.cos(latitude)), 3)
    const lobe = geometry.shape === 'scoop'
      ? 1 + edge * (0.05 * Math.cos(longitude * 6 + latitude * 2) + 0.018 * Math.sin(longitude * 9 - latitude * 4))
      : 1
    return {
      x: Math.cos(latitude) * Math.cos(longitude) * geometry.width / 2 * lobe,
      y: Math.sin(latitude) * geometry.height / 2 + (geometry.shape === 'scoop' ? edge * Math.sin(longitude * 5) * 0.018 : 0),
      z: Math.cos(latitude) * Math.sin(longitude) * geometry.depth / 2 * lobe,
    }
  }
  const taper = geometry.shape === 'pot' ? 0.72 + v * 0.28 : 1
  const angle = u * Math.PI * 2
  return {
    x: Math.cos(angle) * geometry.width * 0.5 * taper,
    y,
    z: Math.sin(angle) * geometry.depth * 0.5 * taper,
  }
}

export function getCustomKnitPoint(geometry: CustomKnitGeometry, u: number, v: number) {
  return getCustomKnitPointRaw(geometry, Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)))
}

type Vec3 = { x: number; y: number; z: number }
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / length, y: v.y / length, z: v.z / length }
}

/** Outward normal of a custom knitted surface at (u, v). */
export function getCustomKnitNormal(geometry: CustomKnitGeometry, u: number, v: number): Vec3 {
  const epsilon = 0.004
  const cu = geometry.shape === 'panel' ? Math.max(0, Math.min(1, u)) : (u + 1) % 1
  const cv = Math.max(0, Math.min(1, v))
  const center = sampleCustom(geometry, cu, cv)
  const tangentU = sub(sampleCustom(geometry, geometry.shape === 'panel' || geometry.shape === 'wedge' ? cu + epsilon : (cu + epsilon) % 1, cv), center)
  const tangentV = sub(sampleCustom(geometry, cu, Math.min(1, cv + epsilon)), center)
  let normal = normalize(cross(tangentV, tangentU))
  if (geometry.profile === 'radial-disc') {
    const out = geometry.height <= geometry.depth ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }
    if (dot(normal, out) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.profile === 'petal' || geometry.profile === 'leaf') {
    const radial = { x: 0, y: center.y, z: center.z }
    if (dot(normal, radial) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.profile === 'acorn-cap') {
    const radial = { x: center.x, y: center.y + geometry.height * 0.35, z: center.z }
    if (dot(normal, radial) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.shape === 'panel') {
    if (normal.z < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.shape === 'wedge') {
    if (normal.y < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.shape === 'box' || geometry.shape === 'canopy' || geometry.shape === 'ellipsoid' || geometry.shape === 'scoop' || geometry.shape === 'dome' || geometry.profile) {
    if (dot(normal, center) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.shape === 'torus') {
    const angle = Math.atan2(center.y / (geometry.height || 1), center.x / (geometry.width || 1))
    const major = { x: Math.cos(angle) * (geometry.width / 2.56), y: Math.sin(angle) * (geometry.height / 2.56), z: 0 }
    if (dot(normal, sub(center, major)) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else if (geometry.shape === 'ring' || geometry.shape === 'garland') {
    const angle = Math.atan2(center.z, center.x)
    const major = geometry.shape === 'garland'
      ? { x: Math.cos(angle) * geometry.width * 0.38, y: Math.cos(angle * 5) * geometry.height * 0.14, z: Math.sin(angle) * geometry.depth * 0.38 }
      : { x: Math.cos(angle) * geometry.width * 0.31, y: 0, z: Math.sin(angle) * geometry.depth * 0.31 }
    if (dot(normal, sub(center, major)) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  } else {
    const radial = { x: center.x, y: 0, z: center.z }
    if (dot(normal, radial) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
    if (Math.hypot(radial.x, radial.z) < 1e-4 && dot(normal, center) < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z }
  }
  return normal
}

export type YarnLayerData = {
  id: string
  color: string
  geometry: KnitGeometry | YarnBallGeometry | CustomKnitGeometry
  connections: { below: string | null; above: string | null }
  underlayLayerId?: string
  nestedDepth?: number
  order: number
  interactionState: YarnLayerState
  special?: 'sparkle' | 'plush' | 'rainbow' | 'golden' | 'frozen' | 'mystery' | 'elastic' | 'locked' | 'sticky'
  underlayColor?: string
}

export const yarnLayerData: YarnLayerData[] = [
  // The level-one reference object is defined in levels.ts.
  { id: 'cone-base',    color: '#ed913f', geometry: { kind: 'knit', height: 0.82, bottomRadius: 0.22, topRadius: 0.72, rows: 9,  stitches: 36, tubeRadius: 0.012, profile: 'taper'    }, connections: { below: null,         above: 'scoop-pink'   }, order: 0, interactionState: 'idle' },
  { id: 'scoop-pink',  color: '#ef7899', geometry: { kind: 'knit', height: 0.58, bottomRadius: 0.68, topRadius: 0.62, rows: 7,  stitches: 36, tubeRadius: 0.012, profile: 'bulb'     }, connections: { below: 'cone-base',   above: 'cream-band'   }, order: 1, interactionState: 'idle' },
  { id: 'cream-band',  color: '#f4dfb7', geometry: { kind: 'knit', height: 0.13, bottomRadius: 0.64, topRadius: 0.64, rows: 2,  stitches: 36, tubeRadius: 0.0095, profile: 'straight'  }, connections: { below: 'scoop-pink', above: 'scoop-cyan'   }, order: 2, interactionState: 'idle' },
  { id: 'scoop-cyan',  color: '#53c1d1', geometry: { kind: 'knit', height: 0.56, bottomRadius: 0.60, topRadius: 0.55, rows: 7,  stitches: 36, tubeRadius: 0.0115, profile: 'bulb'     }, connections: { below: 'cream-band', above: 'cream-band2'  }, order: 3, interactionState: 'idle' },
  { id: 'cream-band2', color: '#f4dfb7', geometry: { kind: 'knit', height: 0.13, bottomRadius: 0.57, topRadius: 0.57, rows: 2,  stitches: 36, tubeRadius: 0.0095, profile: 'straight'  }, connections: { below: 'scoop-cyan', above: 'scoop-green'  }, order: 4, interactionState: 'idle' },
  { id: 'scoop-green', color: '#72bd6b', geometry: { kind: 'knit', height: 0.48, bottomRadius: 0.52, topRadius: 0.44, rows: 6,  stitches: 32, tubeRadius: 0.011, profile: 'bulb'     }, connections: { below: 'cream-band2', above: 'cherry-top'  }, order: 5, interactionState: 'idle' },
  { id: 'cherry-top',  color: '#e75d67', geometry: { kind: 'ball', radius: 0.22, strands: 8 },                                                                                           connections: { below: 'scoop-green', above: null           }, order: 6, interactionState: 'idle' },
]

export const sculptureHeight = yarnLayerData.reduce((height, layer) => height + (layer.geometry.kind === 'ball' ? layer.geometry.radius * 2 : layer.geometry.height), 0)
