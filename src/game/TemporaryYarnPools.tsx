import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { OrthographicCamera, TubeGeometry, Vector3, type Group, type Mesh } from 'three'
import { TEMPORARY_STRAND_CAPACITY, useGameStore } from '../store'
import type { YarnStrandDefinition } from './strandData'
import { getWoolMaps } from './yarnMaterials'

type SlotRect = { x: number; y: number; width: number; height: number }
type PoolCurve = ConstructorParameters<typeof TubeGeometry>[0]
const CatmullRomCurve3 = (THREE as unknown as {
  CatmullRomCurve3: new (points: Vector3[], closed?: boolean, curveType?: string) => PoolCurve
}).CatmullRomCurve3

const TAU = Math.PI * 2

function hashString(value: string) {
  let hash = 0
  for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) | 0
  return Math.abs(hash)
}

function makePoolPath(strand: YarnStrandDefinition, wrapIndex: number, slotIndex: number) {
  const seed = hashString(`${strand.id}-${slotIndex}`)
  const phase = (seed % 360) * Math.PI / 180 + wrapIndex * 2.1
  const turns = 2.7 + wrapIndex * 0.45 + (seed % 5) * 0.08
  const outerRadius = 10.2 - wrapIndex * 0.35
  const innerRadius = 3.8 + wrapIndex * 0.2
  const radiusY = 8.3
  const twist = -0.48 + wrapIndex * 0.44 + ((seed >> 4) % 20) * 0.006
  const cosTwist = Math.cos(twist)
  const sinTwist = Math.sin(twist)
  const points: Vector3[] = [new Vector3(0, 9.2, 0.6)]
  const samples = 64 + wrapIndex * 6

  for (let index = 0; index <= samples; index++) {
    const t = index / samples
    const angle = phase + t * TAU * turns
    const radial = outerRadius + (innerRadius - outerRadius) * t + 0.22 * Math.sin(t * Math.PI * 3 + phase)
    const x = Math.cos(angle) * radial
    const y = Math.sin(angle) * radiusY * (1 - t * 0.25) + 0.2 + (wrapIndex - 1) * 0.3
    const z = Math.sin(angle * 0.9 + phase) * (2.2 + wrapIndex * 0.4)
    points.push(new Vector3(x * cosTwist - y * sinTwist, x * sinTwist + y * cosTwist, z))
  }

  const endAngle = phase + TAU * turns
  for (let index = 1; index <= 7; index++) {
    const t = index / 8
    const radial = innerRadius * (1 - t)
    const x = Math.cos(endAngle) * radial
    const y = Math.sin(endAngle) * radiusY * 0.75 * (1 - t) + (0.2 + (wrapIndex - 1) * 0.3) * (1 - t) - t * 1.2
    const z = Math.sin(endAngle * 0.9 + phase) * (2.2 + wrapIndex * 0.4) * (1 - t)
    points.push(new Vector3(x * cosTwist - y * sinTwist, x * sinTwist + y * cosTwist, z))
  }
  return points
}

function PoolStrand({ strand, wrapIndex, slotIndex }: { strand: YarnStrandDefinition; wrapIndex: number; slotIndex: number }) {
  const mesh = useRef<Mesh>(null)
  const joinedAt = useRef(performance.now())
  const maps = useMemo(() => getWoolMaps(), [])
  const geometry = useMemo(() => {
    const path = makePoolPath(strand, wrapIndex, slotIndex)
    const curve = new CatmullRomCurve3(path, false, 'centripetal')
    const tube = new TubeGeometry(curve, 132, 0.9, 7, false)
    const uv = tube.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * 1.4)
    }
    uv.needsUpdate = true
    return tube
  }, [strand, wrapIndex, slotIndex])
  const indexCount = geometry.index?.count ?? 0

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame(() => {
    if (!mesh.current) return
    const elapsed = (performance.now() - joinedAt.current) / 1000
    const reveal = Math.min(1, elapsed / 0.72)
    const eased = 1 - Math.pow(1 - reveal, 3)
    geometry.setDrawRange(0, Math.floor(indexCount * eased))
    const settle = 1 - Math.pow(1 - Math.min(1, elapsed / 0.9), 4)
    mesh.current.scale.setScalar(1.17 - 0.17 * settle)
    mesh.current.position.y = (1 - settle) * 1.8
    mesh.current.rotation.z = (1 - settle) * -0.1
  })

  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial
        color={strand.color}
        emissive={strand.color}
        emissiveIntensity={0.04}
        roughness={0.94}
        metalness={0}
        sheen={1}
        sheenColor="#fff6ea"
        sheenRoughness={0.86}
        normalMap={maps.normal}
        normalScale={new THREE.Vector2(1.4, 1.4)}
        roughnessMap={maps.roughness}
        bumpMap={maps.height}
        bumpScale={0.015}
        map={maps.tone}
      />
    </mesh>
  )
}

function SlotPool({ slotIndex, strands, rect }: { slotIndex: number; strands: YarnStrandDefinition[]; rect: SlotRect }) {
  const group = useRef<Group>(null)
  const phase = slotIndex * 1.7
  useFrame(({ clock }) => {
    if (!group.current) return
    const time = clock.getElapsedTime()
    group.current.rotation.z = Math.sin(time * 0.55 + phase) * 0.035
    group.current.position.z = Math.sin(time * 0.8 + phase) * 0.45
  })
  return (
    <group ref={group} position={[rect.x, rect.y, 0]}>
      {strands.map((strand, wrapIndex) => (
        <PoolStrand key={strand.id} strand={strand} wrapIndex={wrapIndex} slotIndex={slotIndex}/>
      ))}
    </group>
  )
}

function useSlotRects(slotCount: number) {
  const [rects, setRects] = useState<SlotRect[]>([])
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const nodes = document.querySelectorAll<HTMLElement>('[data-temporary-slot]')
        setRects(Array.from(nodes).map(node => {
          const box = node.getBoundingClientRect()
          return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height }
        }))
      })
    }
    update()
    window.addEventListener('resize', update)
    const row = document.querySelector('.temp-slots-row')
    const observer = new ResizeObserver(update)
    if (row) observer.observe(row)
    observer.observe(document.body)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [slotCount])
  return rects
}

function PoolScene() {
  const slots = useGameStore(state => state.temporarySlots)
  const strands = useGameStore(state => state.yarnStrands)
  const { camera, size } = useThree()
  const rects = useSlotRects(slots.length)

  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return
    camera.left = -size.width / 2
    camera.right = size.width / 2
    camera.top = size.height / 2
    camera.bottom = -size.height / 2
    camera.updateProjectionMatrix()
  }, [camera, size.height, size.width])

  const pools = useMemo(() => slots.map((ids, slotIndex) => ({
    slotIndex,
    strands: ids.map(id => strands.find(strand => strand.id === id)).filter((strand): strand is YarnStrandDefinition => Boolean(strand)),
  })), [slots, strands])

  return (
    <>
      <ambientLight intensity={1.55}/>
      <hemisphereLight args={['#fffaf2', '#a8cad8', 1.1]}/>
      <directionalLight position={[-36, 52, 90]} intensity={2.15} color="#fff6e8"/>
      <pointLight position={[34, -18, 48]} intensity={18} distance={140} color="#ffffff"/>
      {pools.map(pool => {
        const rect = rects[pool.slotIndex]
        if (!rect || !pool.strands.length) return null
        return (
          <SlotPool
            key={pool.slotIndex}
            slotIndex={pool.slotIndex}
            strands={pool.strands}
            rect={{ x: rect.x - size.width / 2, y: size.height / 2 - rect.y, width: rect.width, height: rect.height }}
          />
        )
      })}
    </>
  )
}

export default function TemporaryYarnPools() {
  return (
    <div className="temporary-yarn-pools" aria-hidden="true">
      {TEMPORARY_STRAND_CAPACITY > 0 && (
        <Canvas
          orthographic
          camera={{ position: [0, 0, 100], near: 0.1, far: 1000, zoom: 1 }}
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
          style={{ background: 'transparent' }}
        >
          <PoolScene/>
        </Canvas>
      )}
    </div>
  )
}
