import * as THREE from 'three'

/**
 * Shared procedural wool system.
 *
 * Every knitted surface in the game samples the same cached knit relief maps so
 * the homepage hero, strand tubes and object shells read as the same yarn. The
 * maps are generated once at module scope (no downloads, no per-mount work).
 */

export type WoolMaps = {
  normal: THREE.DataTexture
  roughness: THREE.DataTexture
  height: THREE.DataTexture
  tone: THREE.DataTexture
}

const TEXTURE_SIZE = 512
const STITCHES = 11
const ROWS = 15

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Stockinette and object-specific stitch loop relief shared by textures and mesh displacement. */
export function knitRelief(
  u: number,
  v: number,
  stitches = STITCHES,
  rows = ROWS,
  pattern: 'stockinette' | 'rib' | 'seed' | 'basketweave' | 'cable' | 'boucle' = 'stockinette',
) {
  const cellU = u * stitches
  const cellV = v * rows
  const row = Math.floor(cellV)
  const col = Math.floor(cellU)
  const fx = (((cellU + (pattern === 'seed' || pattern === 'stockinette' ? (row % 2) * 0.5 : 0)) % 1) + 1) % 1
  const fy = cellV - row
  const loopRadius = Math.hypot((fx - 0.5) / 0.43, (fy - 0.5) / 0.42)
  const loop = Math.exp(-Math.pow((loopRadius - 0.78) / 0.2, 2))
  const interlock = Math.exp(-Math.pow((fx - 0.5) / 0.19, 2))
    * Math.exp(-Math.pow((fy - 0.08) / 0.13, 2))
  const stockinette = loop * 0.66 + interlock * 0.26

  if (pattern === 'rib') {
    const ribWave = 0.5 + 0.5 * Math.cos(cellU * Math.PI * 2)
    return stockinette * 0.55 + ribWave * 0.42
  }
  if (pattern === 'seed') {
    const check = (row + col) % 2 === 0 ? 1 : 0.45
    const bump = Math.exp(-Math.pow((fx - 0.5) / 0.34, 2) - Math.pow((fy - 0.5) / 0.34, 2))
    return stockinette * 0.42 + bump * 0.56 * check
  }
  if (pattern === 'basketweave') {
    const block = (Math.floor(cellU / 2) + Math.floor(cellV / 2)) % 2 === 0
    const weave = block
      ? 0.5 + 0.5 * Math.sin(cellU * Math.PI * 2)
      : 0.5 + 0.5 * Math.sin(cellV * Math.PI * 2)
    return stockinette * 0.38 + weave * 0.55
  }
  if (pattern === 'cable') {
    const braid = 0.5 + 0.5 * Math.sin((cellU * 1.5 + Math.sin(cellV * Math.PI) * 0.65) * Math.PI * 2)
    return stockinette * 0.45 + braid * 0.52
  }
  if (pattern === 'boucle') {
    const nub = 0.5 + 0.5 * Math.sin(cellU * 7.3 + Math.cos(cellV * 5.1) * 2.4)
    return stockinette * 0.68 + nub * 0.28
  }
  return stockinette
}

function buildMaps(): WoolMaps {
  const size = TEXTURE_SIZE
  const normalData = new Uint8Array(size * size * 4)
  const roughData = new Uint8Array(size * size * 4)
  const heightData = new Uint8Array(size * size * 4)
  const toneData = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  let seed = 0x9e3779b9
  const rng = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 0xffffffff
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const relief = knitRelief(u, v)
      // Three-ply twist, diagonal yarn twist striations, and soft stray fibres.
      const ply = 0.5 + 0.5 * Math.sin((u * 124 + v * 68 + Math.sin(v * 34) * 2.2) * Math.PI)
      const crossPly = 0.5 + 0.5 * Math.sin((u * 96 - v * 142 + Math.cos(u * 28) * 1.6) * Math.PI)
      const fine = 0.5 + 0.5 * Math.sin((u * 418 - v * 232) * Math.PI + Math.sin(v * 71) * 2.8)
      const fuzz = rng()
      heights[y * size + x] = Math.min(1,
        relief * 0.62 + ply * 0.14 + crossPly * 0.06 + fine * 0.06 + fuzz * 0.055)
    }
  }

  const sample = (x: number, y: number) => heights[((y & (size - 1)) * size) + (x & (size - 1))]
  const strength = 4.2

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      const height = heights[y * size + x]
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength
      const length = Math.hypot(dx, dy, 1)
      normalData[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255)
      normalData[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255)
      normalData[index + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255)
      normalData[index + 3] = 255

      const heightValue = Math.round(height * 255)
      heightData[index] = heightValue
      heightData[index + 1] = heightValue
      heightData[index + 2] = heightValue
      heightData[index + 3] = 255

      // Grooves between loops stay matte while crowns catch warm wool sheen.
      const roughValue = Math.round(smoothstep(0, 1, 0.87 + (1 - height) * 0.1 + height * 0.02) * 255)
      roughData[index] = roughValue
      roughData[index + 1] = roughValue
      roughData[index + 2] = roughValue
      roughData[index + 3] = 255

      // Subtle ambient-occlusion darkening inside stitch crevices.
      const toneValue = Math.round(Math.max(0, Math.min(1, 0.84 + height * 0.17)) * 255)
      toneData[index] = toneValue
      toneData[index + 1] = toneValue
      toneData[index + 2] = toneValue
      toneData[index + 3] = 255
    }
  }

  const makeTexture = (data: Uint8Array, colorSpace: THREE.ColorSpace = THREE.NoColorSpace) => {
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 8
    texture.colorSpace = colorSpace
    texture.needsUpdate = true
    return texture
  }

  return {
    normal: makeTexture(normalData),
    roughness: makeTexture(roughData),
    height: makeTexture(heightData),
    tone: makeTexture(toneData, THREE.SRGBColorSpace),
  }
}

let cachedMaps: WoolMaps | null = null
let cachedFiberMaps: WoolMaps | null = null
let cachedFuzzTexture: THREE.DataTexture | null = null

export function getWoolMaps(): WoolMaps {
  if (!cachedMaps) cachedMaps = buildMaps()
  return cachedMaps
}

/**
 * Pure spun multi-ply yarn fiber maps (no flat grid stitches baked into the normal map).
 * Designed for real 3D stitch meshes where U runs along the yarn strand and V wraps around it.
 */
export function getStrandFiberMaps(): WoolMaps {
  if (cachedFiberMaps) return cachedFiberMaps
  const size = 256
  const normalData = new Uint8Array(size * size * 4)
  const roughData = new Uint8Array(size * size * 4)
  const heightData = new Uint8Array(size * size * 4)
  const toneData = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  let seed = 0x517cc1b7
  const rng = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 0xffffffff
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      // Crisp 3-ply twisted yarn lines & deep seam grooves wrapping around V as U advances.
      const plyRaw = Math.sin((u * 12 + v * 3 + Math.sin(u * Math.PI * 6) * 0.16) * Math.PI * 2)
      const ply = Math.pow(0.5 + 0.5 * plyRaw, 0.72)
      const plySeam = Math.pow(Math.max(0, -plyRaw), 5) * 0.42
      const filamentA = 0.5 + 0.5 * Math.sin((v * 28 + u * 48 + Math.sin(u * 23) * 1.4) * Math.PI * 2)
      const filamentB = 0.5 + 0.5 * Math.sin((v * 46 - u * 32 + Math.cos(v * 17) * 1.1) * Math.PI * 2)
      const strayFiber = Math.pow(0.5 + 0.5 * Math.sin((v * 58 + u * 18) * Math.PI * 2), 4) * 0.22
      const hair = (rng() - 0.5) * 0.18
      heights[y * size + x] = Math.max(0, Math.min(1, ply * 0.58 - plySeam + filamentA * 0.22 + filamentB * 0.12 + strayFiber + 0.08 + hair))
    }
  }

  const sample = (x: number, y: number) => heights[((y & (size - 1)) * size) + (x & (size - 1))]
  const strength = 5.8

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      const h = heights[y * size + x]
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      normalData[index] = Math.round(((-dx / len) * 0.5 + 0.5) * 255)
      normalData[index + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255)
      normalData[index + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255)
      normalData[index + 3] = 255

      const hv = Math.round(h * 255)
      heightData[index] = hv
      heightData[index + 1] = hv
      heightData[index + 2] = hv
      heightData[index + 3] = 255

      const rv = Math.round(smoothstep(0, 1, 0.88 + (1 - h) * 0.1) * 255)
      roughData[index] = rv
      roughData[index + 1] = rv
      roughData[index + 2] = rv
      roughData[index + 3] = 255

      // Crisp contrast between dark twisted yarn line grooves (0.50) and fiber crowns (1.08).
      const tv = Math.round(Math.max(0, Math.min(1, 0.50 + h * 0.58)) * 255)
      toneData[index] = tv
      toneData[index + 1] = tv
      toneData[index + 2] = tv
      toneData[index + 3] = 255
    }
  }

  const makeTex = (data: Uint8Array, colorSpace: THREE.ColorSpace = THREE.NoColorSpace) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.magFilter = THREE.LinearFilter
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.anisotropy = 8
    tex.colorSpace = colorSpace
    tex.needsUpdate = true
    return tex
  }

  cachedFiberMaps = {
    normal: makeTex(normalData),
    roughness: makeTex(roughData),
    height: makeTex(heightData),
    tone: makeTex(toneData, THREE.SRGBColorSpace),
  }
  return cachedFiberMaps
}

/** Soft radial fibre-puff sprite texture for wool motes and extraction wisps. */
export function getWoolFuzzTexture(): THREE.DataTexture {
  if (cachedFuzzTexture) return cachedFuzzTexture
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size * 2 - 1
      const dy = (y + 0.5) / size * 2 - 1
      const dist = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      const wisps = 0.84 + 0.16 * Math.sin(angle * 7) * Math.cos(angle * 3)
      const alpha = Math.max(0, Math.min(1, 1 - dist / wisps))
      const soft = alpha * alpha * (3 - 2 * alpha)
      const i = (y * size + x) * 4
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = Math.round(soft * 255)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  cachedFuzzTexture = texture
  return texture
}

export type YarnSpecial = 'sparkle' | 'plush' | 'rainbow' | 'golden' | 'frozen' | 'mystery' | 'elastic' | 'locked' | 'sticky'

export type YarnMaterialOptions = {
  color: THREE.ColorRepresentation
  special?: YarnSpecial
  roughness?: number
  metalness?: number
  emissive?: THREE.ColorRepresentation
  emissiveIntensity?: number
  normalScale?: number
  envMapIntensity?: number
  /** Slight tonal darkening keeps inter-stitch gaps reading as shadowed wool. */
  tone?: number
  /** Enable vertex-color baked AO + spun-fiber maps for real 3D stitch meshes. */
  stitchMesh?: boolean
}

export function createYarnMaterial({
  color,
  special,
  roughness,
  metalness,
  emissive,
  emissiveIntensity,
  normalScale,
  envMapIntensity,
  tone = 0.96,
  stitchMesh = false,
}: YarnMaterialOptions) {
  const maps = stitchMesh ? getStrandFiberMaps() : getWoolMaps()
  const isGolden = special === 'golden'
  const isFrozen = special === 'frozen'
  const isLocked = special === 'locked'
  const isSticky = special === 'sticky'
  const isPlush = special === 'plush'
  const isElastic = special === 'elastic'
  const baseColor = new THREE.Color(color)
  const resolvedColor = baseColor.clone().multiplyScalar(isLocked ? tone * 0.86 : tone)
  const sheenTint = baseColor.clone().lerp(new THREE.Color('#fff7eb'), 0.65)
  const defaultScale = stitchMesh
    ? (isSticky ? 2.8 : isFrozen ? 1.45 : 2.65)
    : (isSticky ? 2.1 : isPlush ? 1.85 : isFrozen ? 1.1 : 1.7)
  const scale = normalScale ?? defaultScale

  return new THREE.MeshPhysicalMaterial({
    color: resolvedColor,
    roughness: roughness ?? (isFrozen ? 0.58 : isGolden ? 0.62 : isPlush ? 1 : 0.96),
    metalness: metalness ?? (isGolden ? 0.25 : isFrozen ? 0.1 : isLocked ? 0.16 : 0),
    specularIntensity: isFrozen ? 0.42 : isGolden ? 0.52 : 0.05,
    sheen: isFrozen ? 0.45 : 1.0,
    sheenRoughness: isPlush ? 0.58 : 0.62,
    sheenColor: sheenTint,
    vertexColors: stitchMesh,
    normalMap: maps.normal,
    normalScale: new THREE.Vector2(scale, scale),
    bumpMap: maps.height,
    bumpScale: stitchMesh ? 0.022 : (isFrozen ? 0.012 : 0.024),
    roughnessMap: maps.roughness,
    map: maps.tone,
    emissive: emissive ?? (isGolden ? '#f5c842' : isFrozen ? '#c8eeff' : isElastic ? '#ffaacc' : '#000000'),
    emissiveIntensity: emissiveIntensity ?? (isGolden ? 0.14 : isFrozen ? 0.1 : isElastic ? 0.08 : 0),
    envMapIntensity: envMapIntensity ?? (isGolden ? 0.85 : isFrozen ? 0.7 : stitchMesh ? 0.24 : 0.35),
  })
}

/** Cohesive YARNLOOPIA palette used by the hero and decorative yarn. */
export const YARN_PALETTE = {
  rose: '#ef7899',
  coral: '#e75d67',
  peach: '#f2a56f',
  butter: '#f0c64f',
  cream: '#f4dfb7',
  mint: '#79c995',
  sage: '#72bd6b',
  sky: '#64c8dc',
  lavender: '#9b88d7',
  cocoa: '#a9744f',
  navy: '#2f3d5a',
  white: '#f7f4ea',
} as const

/** Rose thread used for decorative stitching and the logo motif. */
export const ROSE_THREAD = '#f27a99'
