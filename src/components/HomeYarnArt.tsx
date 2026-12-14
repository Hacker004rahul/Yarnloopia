import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { fuzzTexture, knitTexture, strandTwistTexture } from '../game/yarnObjects'
import { knitRelief } from '../game/yarnMaterials'
import StudioLights from '../game/StudioLights'
import { useGameStore, type GraphicsQuality } from '../store'

type Vec3 = [number, number, number]

function displaceKnitGeometry(geometry: THREE.BufferGeometry, stitches: number, rows: number, depth: number) {
  const position = geometry.attributes.position as THREE.BufferAttribute
  const uv = geometry.attributes.uv as THREE.BufferAttribute
  const point = new THREE.Vector3()
  const normal = new THREE.Vector3()
  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index)
    normal.copy(point).normalize()
    const relief = knitRelief(uv.getX(index), uv.getY(index), stitches, rows)
    point.addScaledVector(normal, (relief - 0.34) * depth)
    position.setXYZ(index, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

function createKnitSphereGeometry(radius: number, stitches: number, rows: number, depth: number) {
  return displaceKnitGeometry(new THREE.SphereGeometry(radius, 56, 40), stitches, rows, depth)
}

const DOME_CUT = Math.PI / 2 + 0.34

function createKnitDomeGeometry(radius: number, stitches: number, rows: number, depth: number) {
  return displaceKnitGeometry(new THREE.SphereGeometry(radius, 56, 28, 0, Math.PI * 2, 0, DOME_CUT), stitches, rows, depth)
}

function createKnitCylinderGeometry(top: number, bottom: number, height: number, stitches: number, rows: number, depth: number) {
  const geometry = new THREE.CylinderGeometry(top, bottom, height, 48, 24, false)
  const position = geometry.attributes.position as THREE.BufferAttribute
  const uv = geometry.attributes.uv as THREE.BufferAttribute
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index)
    const z = position.getZ(index)
    const radial = Math.hypot(x, z)
    if (radial < 0.001) continue
    const relief = knitRelief(uv.getX(index), uv.getY(index), stitches, rows)
    const scale = 1 + ((relief - 0.34) * depth) / radial
    position.setXYZ(index, x * scale, position.getY(index), z * scale)
  }
  geometry.computeVertexNormals()
  return geometry
}

function useDisposable<T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(resource: T) {
  useEffect(() => () => resource.dispose(), [resource])
}

function makeWoolMat(
  color: string,
  baseTex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  bumpScale = 0.075,
): THREE.MeshStandardMaterial {
  const map = baseTex.clone()
  map.needsUpdate = true
  map.repeat.set(repeatX, repeatY)
  return new THREE.MeshStandardMaterial({
    color,
    map,
    bumpMap: map,
    bumpScale,
    roughness: 0.96,
    metalness: 0,
  })
}

function makeFuzzMat(color: string, fuzzMap: THREE.Texture, opacity = 0.38): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    alphaMap: fuzzMap,
    transparent: true,
    opacity,
    depthWrite: false,
  })
}

const capSpots: Vec3[] = [
  [0.28, 0.86, 0.42],
  [-0.55, 0.66, 0.48],
  [0.72, 0.52, -0.24],
  [-0.4, 0.74, -0.48],
  [0.08, 0.96, -0.08],
  [-0.8, 0.62, 0.12],
]

type MushroomProps = {
  position: Vec3
  stemHeight: number
  stemRadius: number
  capRadius: number
  capHeight: number
  capMaterial: THREE.Material
  capFuzzMaterial: THREE.Material
  stemMaterial: THREE.Material
  spotMaterial: THREE.Material
  spotGeometry: THREE.BufferGeometry
  spin: number
  crownFlower?: boolean
  flowerCenterMat?: THREE.Material
}

function KnittedMushroom({
  position,
  stemHeight,
  stemRadius,
  capRadius,
  capHeight,
  capMaterial,
  capFuzzMaterial,
  stemMaterial,
  spotMaterial,
  spotGeometry,
  spin,
  crownFlower,
  flowerCenterMat,
}: MushroomProps) {
  const stemGeometry = useMemo(
    () => createKnitCylinderGeometry(stemRadius * 0.84, stemRadius, stemHeight, 12, Math.max(7, Math.round(stemHeight * 6)), 0.036),
    [stemHeight, stemRadius],
  )
  const capGeometry = useMemo(() => createKnitDomeGeometry(capRadius, 14, 8, 0.052), [capRadius])
  const gillGeometry = useMemo(() => new THREE.CylinderGeometry(capRadius * 0.88, capRadius * 0.96, 0.06, 48), [capRadius])
  useDisposable(stemGeometry)
  useDisposable(capGeometry)
  useDisposable(gillGeometry)

  const stemTop = stemHeight - 0.1
  const bellDrop = Math.abs(Math.cos(DOME_CUT)) * capHeight
  const capCenterY = stemTop + bellDrop * 0.95
  const gillY = stemTop - 0.005
  const spots = useMemo(() => capSpots.map(([x, y, z]) => {
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length] as Vec3
  }), [])

  const capTilt = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!capTilt.current) return
    capTilt.current.rotation.z = Math.sin(clock.elapsedTime * 0.5 + spin) * 0.014
    capTilt.current.rotation.x = Math.cos(clock.elapsedTime * 0.42 + spin) * 0.01
  })

  return (
    <group position={position}>
      <mesh geometry={stemGeometry} material={stemMaterial} position={[0, stemHeight / 2 - 0.1, 0]} castShadow receiveShadow />
      <mesh geometry={gillGeometry} material={stemMaterial} position={[0, gillY, 0]} castShadow receiveShadow />
      <group ref={capTilt} position={[0, capCenterY, 0]}>
        <mesh geometry={capGeometry} material={capMaterial} scale={[1, capHeight / capRadius, 1]} castShadow receiveShadow />
        <mesh geometry={capGeometry} material={capFuzzMaterial} scale={[1.028, (capHeight / capRadius) * 1.028, 1.028]} />
        {spots.map(([x, y, z], index) => (
          <mesh
            key={index}
            geometry={spotGeometry}
            material={spotMaterial}
            position={[x * (capRadius + 0.038), y * (capHeight + 0.038), z * (capRadius + 0.038)]}
            scale={[capRadius * (0.14 + (index % 3) * 0.018), capRadius * 0.055, capRadius * (0.14 + (index % 2) * 0.022)]}
          />
        ))}
        {crownFlower && flowerCenterMat && (
          <group position={[-0.08, capHeight + 0.02, 0.14]} rotation={[0.18, 0.2, 0.12]}>
            {[0, 1, 2, 3, 4].map(idx => {
              const ang = (idx * Math.PI * 2) / 5
              return (
                <mesh
                  key={idx}
                  geometry={spotGeometry}
                  material={spotMaterial}
                  position={[Math.cos(ang) * 0.11, 0, Math.sin(ang) * 0.11]}
                  scale={[0.075, 0.04, 0.075]}
                  castShadow
                />
              )
            })}
            <mesh geometry={spotGeometry} material={flowerCenterMat} position={[0, 0.015, 0]} scale={[0.07, 0.045, 0.07]} castShadow />
          </group>
        )}
      </group>
    </group>
  )
}

type FlowerProps = {
  position: Vec3
  stemHeight: number
  petalMaterial: THREE.Material
  centerMaterial: THREE.Material
  stemMaterial: THREE.Material
  leafMaterial: THREE.Material
}

function KnittedFlower({ position, stemHeight, petalMaterial, centerMaterial, stemMaterial, leafMaterial }: FlowerProps) {
  const stemGeometry = useMemo(() => createKnitCylinderGeometry(0.04, 0.058, stemHeight, 8, 14, 0.022), [stemHeight])
  const petalGeometry = useMemo(() => createKnitSphereGeometry(0.2, 7, 4, 0.032), [])
  const centerGeometry = useMemo(() => createKnitSphereGeometry(0.16, 8, 5, 0.036), [])
  const leafGeometry = useMemo(() => createKnitSphereGeometry(0.2, 6, 4, 0.026), [])
  useDisposable(stemGeometry)
  useDisposable(petalGeometry)
  useDisposable(centerGeometry)
  useDisposable(leafGeometry)

  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!head.current) return
    head.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.035
    head.current.rotation.x = Math.cos(clock.elapsedTime * 0.48) * 0.03
  })
  const petals = Array.from({ length: 8 }, (_, index) => (index * Math.PI * 2) / 8)
  return (
    <group position={position}>
      <mesh geometry={stemGeometry} material={stemMaterial} position={[0, stemHeight / 2 - 0.12, 0]} rotation={[0.08, 0, 0.06]} castShadow />
      <mesh geometry={leafGeometry} material={leafMaterial} position={[0.14, stemHeight * 0.36, 0.02]} rotation={[0.1, 0.5, 0.9]} scale={[0.72, 0.28, 1.38]} castShadow />
      <mesh geometry={leafGeometry} material={leafMaterial} position={[-0.12, stemHeight * 0.56, 0]} rotation={[0.1, -0.7, -1]} scale={[0.64, 0.25, 1.18]} castShadow />
      <group ref={head} position={[0, stemHeight - 0.12, 0]}>
        {petals.map((angle, index) => (
          <mesh
            key={index}
            geometry={petalGeometry}
            material={petalMaterial}
            position={[Math.sin(angle) * 0.235, index % 2 === 0 ? 0.012 : -0.004, Math.cos(angle) * 0.235]}
            rotation={[0.34, angle, 0]}
            scale={[0.84, 0.62, 1.3]}
            castShadow
          />
        ))}
        <mesh geometry={centerGeometry} material={centerMaterial} scale={[1, 0.8, 1]} position={[0, 0.03, 0]} castShadow />
      </group>
    </group>
  )
}

type YarnBallProps = {
  position: Vec3
  radius: number
  coreMaterial: THREE.Material
  strandMaterial: THREE.Material
  fuzzMaterial: THREE.Material
}

function KnittedYarnBall({ position, radius, coreMaterial, strandMaterial, fuzzMaterial }: YarnBallProps) {
  const coreGeo = useMemo(() => new THREE.SphereGeometry(radius * 0.94, 40, 28), [radius])
  const wrapGeo = useMemo(() => new THREE.TorusGeometry(0.96, 0.135, 12, 56), [])
  useDisposable(coreGeo)
  useDisposable(wrapGeo)

  const wraps: Array<[number, number, number, number]> = [
    [0.15, 0.0, 0.1, 1.0],
    [0.72, 0.65, 0.3, 1.02],
    [1.35, 1.25, -0.2, 1.03],
    [1.98, 2.0, 0.4, 1.01],
    [2.62, 0.45, -0.45, 1.04],
    [0.45, 2.55, 0.85, 1.03],
    [1.1, -1.8, 0.55, 1.02],
    [2.1, -0.7, -0.95, 1.04],
  ]

  return (
    <group position={position} rotation={[0.14, -0.35, -0.08]}>
      <mesh geometry={coreGeo} material={coreMaterial} castShadow receiveShadow />
      <mesh geometry={coreGeo} material={fuzzMaterial} scale={1.08} />
      {wraps.map(([rx, ry, rz, s], idx) => (
        <mesh
          key={idx}
          geometry={wrapGeo}
          material={strandMaterial}
          scale={radius * s}
          rotation={[rx, ry, rz]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}

function HeroCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = Math.max(0.45, size.width / Math.max(1, size.height))
    const fov = THREE.MathUtils.degToRad(35)
    const fitHeight = 4.35 / (2 * Math.tan(fov / 2))
    const fitWidth = 3.55 / (2 * Math.tan(fov / 2) * aspect)
    const distance = Math.max(fitHeight, fitWidth)
    camera.position.set(0, 0.92, distance)
    camera.lookAt(0, 0.18, 0)
  }, [camera, size])
  return null
}

function GardenScene({ compact }: { compact: boolean }) {
  const knitTex = useMemo(() => knitTexture(THREE), [])
  const twistTex = useMemo(() => strandTwistTexture(THREE), [])
  const fuzzTex = useMemo(() => fuzzTexture(THREE), [])
  useDisposable(knitTex)

  const materials = useMemo(() => ({
    cap: makeWoolMat('#f598ba', knitTex, 7, 3, 0.068),
    capFuzz: makeFuzzMat('#ffd4e3', fuzzTex, 0.3),
    capSmall: makeWoolMat('#92cbf0', knitTex, 5, 3, 0.062),
    capSmallFuzz: makeFuzzMat('#d2ecfc', fuzzTex, 0.28),
    capMini: makeWoolMat('#c3aff4', knitTex, 4, 2, 0.056),
    capMiniFuzz: makeFuzzMat('#ebe2ff', fuzzTex, 0.28),
    stem: makeWoolMat('#faf1df', knitTex, 5, 7, 0.058),
    spot: makeWoolMat('#fffcf4', knitTex, 2, 2, 0.032),
    sage: makeWoolMat('#93dcab', knitTex, 8, 4, 0.068),
    mint: makeWoolMat('#7cc894', knitTex, 4, 3, 0.06),
    petal: makeWoolMat('#ffb392', knitTex, 4, 3, 0.06),
    petalPink: makeWoolMat('#ff9db8', knitTex, 4, 3, 0.06),
    butter: makeWoolMat('#ffe28e', knitTex, 3, 2, 0.055),
    yarnCore: makeWoolMat('#ec8868', twistTex, 8, 2, 0.068),
    yarnStrand: makeWoolMat('#ffac8d', twistTex, 14, 2, 0.08),
    yarnFuzz: makeFuzzMat('#ffd4c4', fuzzTex, 0.32),
    goldStrand: makeWoolMat('#ffe28e', twistTex, 12, 2, 0.072),
    goldCore: makeWoolMat('#eeb84e', twistTex, 8, 2, 0.06),
    pedestal: makeWoolMat('#faf2e3', knitTex, 10, 2, 0.052),
    braidRim: makeWoolMat('#f0e2c9', twistTex, 22, 2, 0.07),
    blush: makeWoolMat('#e6d5bc', knitTex, 8, 2, 0.045),
  }), [knitTex, twistTex, fuzzTex])

  useEffect(() => () => {
    Object.values(materials).forEach(mat => {
      if ('map' in mat && mat.map) mat.map.dispose()
      mat.dispose()
    })
  }, [materials])

  const spotGeometry = useMemo(() => new THREE.SphereGeometry(1, 16, 12), [])
  const platformGeometry = useMemo(() => createKnitCylinderGeometry(1.64, 1.7, 0.22, 28, 5, 0.036), [])
  const baseGeometry = useMemo(() => new THREE.CylinderGeometry(1.82, 1.86, 0.09, 64), [])
  const hoopGeometry = useMemo(() => new THREE.TorusGeometry(1.82, 0.072, 14, 72), [])
  const moundGeometry = useMemo(() => createKnitSphereGeometry(1, 26, 14, 0.07), [])
  const pebbleGeometry = useMemo(() => createKnitSphereGeometry(0.15, 8, 5, 0.026), [])
  const tuftGeometry = useMemo(() => createKnitSphereGeometry(0.14, 6, 4, 0.032), [])

  useEffect(() => () => {
    spotGeometry.dispose()
    platformGeometry.dispose()
    baseGeometry.dispose()
    hoopGeometry.dispose()
    moundGeometry.dispose()
    pebbleGeometry.dispose()
    tuftGeometry.dispose()
  }, [spotGeometry, platformGeometry, baseGeometry, hoopGeometry, moundGeometry, pebbleGeometry, tuftGeometry])

  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!group.current) return
    const time = clock.elapsedTime
    group.current.rotation.y = Math.sin(time * 0.24) * 0.13 - 0.04
    group.current.position.y = Math.sin(time * 0.62) * 0.016
  })

  const tufts: Array<{ position: Vec3; scale: Vec3 }> = [
    { position: [-0.82, -0.58, 0.72], scale: [1.1, 0.72, 1.0] },
    { position: [0.06, -0.55, 0.92], scale: [1.25, 0.78, 1.05] },
    { position: [1.05, -0.68, 0.36], scale: [1.0, 0.72, 0.95] },
    { position: [-1.15, -0.66, -0.22], scale: [1.05, 0.68, 1.05] },
    { position: [0.46, -0.62, -0.66], scale: [1.15, 0.72, 1.0] },
  ]

  return (
    <group ref={group} scale={compact ? 1.04 : 1}>
      <mesh geometry={hoopGeometry} material={materials.braidRim} position={[0, -1.45, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow castShadow />
      <mesh geometry={baseGeometry} material={materials.blush} position={[0, -1.46, 0]} receiveShadow castShadow />
      <mesh geometry={platformGeometry} material={materials.pedestal} position={[0, -1.32, 0]} receiveShadow castShadow />
      <mesh geometry={moundGeometry} material={materials.sage} position={[0, -1.01, 0]} scale={[1.56, 0.48, 1.24]} receiveShadow castShadow />

      <KnittedMushroom
        position={[-0.48, -0.98, 0.02]}
        stemHeight={2.42}
        stemRadius={0.27}
        capRadius={0.82}
        capHeight={0.45}
        capMaterial={materials.cap}
        capFuzzMaterial={materials.capFuzz}
        stemMaterial={materials.stem}
        spotMaterial={materials.spot}
        spotGeometry={spotGeometry}
        spin={0.4}
        crownFlower
        flowerCenterMat={materials.butter}
      />
      <KnittedMushroom
        position={[0.72, -0.94, 0.34]}
        stemHeight={1.48}
        stemRadius={0.19}
        capRadius={0.54}
        capHeight={0.3}
        capMaterial={materials.capSmall}
        capFuzzMaterial={materials.capSmallFuzz}
        stemMaterial={materials.stem}
        spotMaterial={materials.butter}
        spotGeometry={spotGeometry}
        spin={2.1}
      />
      <KnittedMushroom
        position={[-1.08, -0.98, 0.14]}
        stemHeight={1.06}
        stemRadius={0.13}
        capRadius={0.38}
        capHeight={0.21}
        capMaterial={materials.capMini}
        capFuzzMaterial={materials.capMiniFuzz}
        stemMaterial={materials.stem}
        spotMaterial={materials.spot}
        spotGeometry={spotGeometry}
        spin={3.6}
      />
      <KnittedFlower
        position={[0.98, -1.0, -0.32]}
        stemHeight={2.05}
        petalMaterial={materials.petalPink}
        centerMaterial={materials.butter}
        stemMaterial={materials.mint}
        leafMaterial={materials.sage}
      />
      <KnittedYarnBall
        position={[-1.02, -0.78, 0.56]}
        radius={0.44}
        coreMaterial={materials.yarnCore}
        strandMaterial={materials.yarnStrand}
        fuzzMaterial={materials.yarnFuzz}
      />
      <KnittedYarnBall
        position={[-0.04, -0.88, -0.86]}
        radius={0.24}
        coreMaterial={materials.goldCore}
        strandMaterial={materials.goldStrand}
        fuzzMaterial={materials.yarnFuzz}
      />

      {tufts.map((tuft, index) => (
        <mesh
          key={index}
          geometry={tuftGeometry}
          material={index % 2 === 0 ? materials.mint : materials.sage}
          position={tuft.position}
          scale={tuft.scale}
          castShadow
          receiveShadow
        />
      ))}

      {/* Little knitted ground blossom */}
      <group position={[0.04, -0.54, 0.92]} rotation={[0.3, 0.1, 0]}>
        {[0, 1, 2, 3, 4].map(idx => {
          const ang = (idx * Math.PI * 2) / 5
          return (
            <mesh
              key={idx}
              geometry={spotGeometry}
              material={materials.spot}
              position={[Math.cos(ang) * 0.1, 0, Math.sin(ang) * 0.1]}
              scale={[0.07, 0.038, 0.07]}
              castShadow
            />
          )
        })}
        <mesh geometry={spotGeometry} material={materials.butter} position={[0, 0.015, 0]} scale={[0.065, 0.042, 0.065]} />
      </group>

      {[[-1.24, -0.78, -0.58], [1.28, -0.74, -0.5], [0.34, -0.72, 0.72]].map(([x, y, z], index) => (
        <mesh
          key={index}
          geometry={pebbleGeometry}
          material={index === 1 ? materials.blush : materials.spot}
          position={[x, y, z]}
          scale={[1.05, 0.62, 0.92]}
          castShadow
        />
      ))}
    </group>
  )
}

function YarnScene({ quality }: { quality: GraphicsQuality }) {
  const { size } = useThree()
  const compact = size.width / size.height < 0.72
  return (
    <>
      <StudioLights
        quality={quality}
        shadows={quality !== 'low'}
        keyIntensity={2.5}
        keyPosition={[-3.2, 6.2, 5.2]}
        shadowSize={quality === 'high' ? 1024 : 512}
        shadowExtent={4.2}
        ambientIntensity={0.58}
      />
      <GardenScene compact={compact} />
      <HeroCamera />
    </>
  )
}

export default function HomeYarnArt() {
  const graphicsQuality = useGameStore(state => state.graphicsQuality)
  const low = graphicsQuality === 'low'
  const dpr: [number, number] = graphicsQuality === 'high' ? [1, 1.8] : graphicsQuality === 'balanced' ? [1, 1.35] : [0.8, 1]
  return (
    <Canvas
      className="home-yarn-canvas"
      shadows={low ? false : 'soft'}
      dpr={dpr}
      camera={{ position: [0, 0.92, 8], fov: 35, near: 0.1, far: 40 }}
      gl={{ alpha: true, antialias: !low, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
    >
      <YarnScene quality={graphicsQuality} />
    </Canvas>
  )
}
