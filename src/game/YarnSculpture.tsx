import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { OrbitControls as ThreeOrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import * as THREE from 'three'
import { useGameStore } from '../store'
import { playYarnSound } from './sound'
import { GAME_CONFIG } from './config'
import { getSpecialEffect } from './specialYarn'
import { getWoolFuzzTexture } from './yarnMaterials'
import StudioLights from './StudioLights'
import {
  YARN_OBJECTS,
  buildObject,
  knitTexture,
  pickSide,
  pickYarn,
  pullYarn,
  startHoldReveal,
  type YarnHoldSession,
  type YarnMeshUserData,
} from './yarnObjects'

let orbitControls: ThreeOrbitControls | null = null

function getTemporarySlotWorldPoint(canvas: HTMLCanvasElement, camera: THREE.Camera, slot: number) {
  const slotElement = document.querySelector(`[data-temporary-slot="${slot}"]`)
  if (!slotElement) return null
  const slotRect = slotElement.getBoundingClientRect()
  const canvasRect = canvas.getBoundingClientRect()
  if (!canvasRect.width || !canvasRect.height) return null
  const ndcX = ((slotRect.left + slotRect.width * 0.5 - canvasRect.left) / canvasRect.width) * 2 - 1
  const ndcY = -((slotRect.top + slotRect.height * 0.5 - canvasRect.top) / canvasRect.height) * 2 + 1
  const targetDepth = Math.min(2.6, Math.max(1.2, camera.position.length() * 0.36))
  const rayDirection = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize()
  return camera.position.clone().addScaledVector(rayDirection, targetDepth)
}

function getCollectionBoxWorldPoint(canvas: HTMLCanvasElement, camera: THREE.Camera, boxId: string, spoolIndex: number) {
  const boxElement = document.querySelector(`[data-collection-box="${boxId}"]`)
  if (!boxElement) return null
  const spoolElement = boxElement.querySelector(`[data-spool-index="${Math.max(0, Math.min(2, spoolIndex))}"]`)
  const targetRect = (spoolElement ?? boxElement).getBoundingClientRect()
  const canvasRect = canvas.getBoundingClientRect()
  if (!canvasRect.width || !canvasRect.height) return null
  const ndcX = ((targetRect.left + targetRect.width * 0.5 - canvasRect.left) / canvasRect.width) * 2 - 1
  const ndcY = -((targetRect.top + targetRect.height * 0.5 - canvasRect.top) / canvasRect.height) * 2 + 1
  const targetDepth = Math.min(2.5, Math.max(1.1, camera.position.length() * 0.34))
  const rayDirection = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize()
  return camera.position.clone().addScaledVector(rayDirection, targetDepth)
}

function strandIdForMeshSide(level: number, u: YarnMeshUserData) {
  if (u.total <= 1) return `l${level}-m${u.meshIndex}-course-0`
  const side = pickSide(u)
  const course = side === 'bottom' ? 0 : 1
  return `l${level}-m${u.meshIndex}-course-${course}`
}

function KnittedSculptureObject({
  level,
  objectGroup,
  scaleFactor,
  centerOffset,
}: {
  level: number
  objectGroup: THREE.Group
  scaleFactor: number
  centerOffset: THREE.Vector3
}) {
  const { camera, gl } = useThree()
  const strandStates = useGameStore(state => state.strandStates)
  const hintStrandId = useGameStore(state => state.hintState.strandId)
  const errorStrandId = useGameStore(state => state.errorStrandId)
  const errorKey = useGameStore(state => state.errorFeedbackKey)
  const pendingPowerPull = useGameStore(state => state.pendingPowerPull)
  const downPoint = useRef<{ x: number; y: number } | null>(null)
  const holdRef = useRef<{
    hit: THREE.Mesh
    strandId: string
    touchedSide: 'top' | 'bottom'
    x: number
    y: number
    startedAt: number
    session: YarnHoldSession
  } | null>(null)
  const inFlightBoxes = useRef<Map<string, number>>(new Map())
  const inFlightSlots = useRef(0)
  const shakeUntil = useRef(0)
  const pivotRef = useRef<THREE.Group>(null)

  useEffect(() => {
    if (!errorStrandId || errorKey === 0) return
    shakeUntil.current = performance.now() + 360
  }, [errorKey, errorStrandId])

  // Sync cut state & visibility whenever Zustand changes (initial load, Undo, Reset, etc.)
  useEffect(() => {
    objectGroup.children.forEach(child => {
      if (!(child as THREE.Mesh).isMesh) return
      const mesh = child as THREE.Mesh
      const u = mesh.userData as YarnMeshUserData
      if (!u.cutTop || !u.cutBot || u.busy || u.holding) return

      if (u.total >= 2) {
        const topAvail = strandStates[`l${level}-m${u.meshIndex}-course-1`]?.collectionState === 'available'
        const botAvail = strandStates[`l${level}-m${u.meshIndex}-course-0`]?.collectionState === 'available'
        u.pulls = (topAvail ? 1 : 0) + (botAvail ? 1 : 0)
        if (topAvail && botAvail) {
          u.cutTop.value = 1.01
          u.cutBot.value = -0.01
        } else if (topAvail) {
          u.cutTop.value = 1.01
          u.cutBot.value = 0.5
        } else if (botAvail) {
          u.cutTop.value = 0.5
          u.cutBot.value = -0.01
        } else {
          u.cutTop.value = 0.5
          u.cutBot.value = 0.5
        }
        mesh.visible = topAvail || botAvail
      } else {
        const avail = strandStates[`l${level}-m${u.meshIndex}-course-0`]?.collectionState === 'available'
        u.pulls = avail ? 1 : 0
        u.cutTop.value = 1.01
        u.cutBot.value = avail ? -0.01 : 1.01
        mesh.visible = avail
      }
    })
  }, [level, objectGroup, strandStates])

  // Subtle idle float + gentle hint emissive pulse + blocked error shake
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (pivotRef.current) {
      const shaking = performance.now() < shakeUntil.current
      pivotRef.current.rotation.y = -0.26 + Math.sin(t * 0.32) * 0.024
      pivotRef.current.rotation.z = shaking ? Math.sin(t * 48) * 0.09 : 0
      pivotRef.current.position.y = Math.sin(t * 0.72) * 0.012
    }

    objectGroup.children.forEach(child => {
      if (!(child as THREE.Mesh).isMesh) return
      const mesh = child as THREE.Mesh
      const u = mesh.userData as YarnMeshUserData
      if (!u.cutTop || !u.cutBot) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      let hintMatch = false
      for (let c = 0; c < u.total; c++) {
        if (hintStrandId === `l${level}-m${u.meshIndex}-course-${c}`) {
          hintMatch = true
          break
        }
      }
      if (hintMatch && mesh.visible) {
        mat.emissive.set('#ffe07a')
        mat.emissiveIntensity = 0.22 + 0.14 * Math.sin(t * 6)
      } else if (mat.emissiveIntensity !== 0) {
        mat.emissive.set('#000000')
        mat.emissiveIntensity = 0
      }
    })
  })

  const reserveDestination = (colorHex: string, strandId: string) => {
    const state = useGameStore.getState()
    const strand = state.yarnStrands.find(item => item.id === strandId)
    const isWild = getSpecialEffect(strand?.specialYarn)?.wildColor

    for (const boxId of state.activeBoxIds) {
      const box = state.collectionBoxes[boxId]
      if (!box) continue
      const inFlight = inFlightBoxes.current.get(boxId) ?? 0
      if (box.strandIds.length + inFlight < box.target && (box.color === colorHex || isWild)) {
        const spoolIdx = box.strandIds.length + inFlight
        inFlightBoxes.current.set(boxId, inFlight + 1)
        return {
          kind: 'box' as const,
          boxId,
          spoolIdx,
          release: () => {
            const cur = inFlightBoxes.current.get(boxId) ?? 1
            if (cur <= 1) inFlightBoxes.current.delete(boxId)
            else inFlightBoxes.current.set(boxId, cur - 1)
          },
          getTargetLocal: () => {
            const world = getCollectionBoxWorldPoint(gl.domElement, camera, boxId, spoolIdx)
            if (!world) return null
            objectGroup.updateWorldMatrix(true, false)
            return objectGroup.worldToLocal(world.clone())
          },
        }
      }
    }

    const freeSlots = state.temporarySlots.reduce((sum, slot) => {
      return sum + Math.max(0, GAME_CONFIG.temporaryStrandCapacity - slot.length)
    }, 0)
    if (freeSlots - inFlightSlots.current > 0) {
      let targetSlot = 0
      let bestFree = -1
      state.temporarySlots.forEach((slot, idx) => {
        const free = GAME_CONFIG.temporaryStrandCapacity - slot.length
        if (free > bestFree) {
          bestFree = free
          targetSlot = idx
        }
      })
      inFlightSlots.current += 1
      return {
        kind: 'slot' as const,
        slotIndex: targetSlot,
        release: () => {
          inFlightSlots.current = Math.max(0, inFlightSlots.current - 1)
        },
        getTargetLocal: () => {
          const world = getTemporarySlotWorldPoint(gl.domElement, camera, targetSlot)
          if (!world) return null
          objectGroup.updateWorldMatrix(true, false)
          return objectGroup.worldToLocal(world.clone())
        },
      }
    }

    return null
  }

  const finishHold = (clientX: number, clientY: number) => {
    const activeHold = holdRef.current
    if (!activeHold) return false
    holdRef.current = null
    if (orbitControls) orbitControls.enabled = true

    const heldMs = performance.now() - activeHold.startedAt
    const dist = Math.hypot(clientX - activeHold.x, clientY - activeHold.y)

    // Hold >= 230ms (or dragged off): restore outer yarn cleanly after peeking inner yarn!
    if (heldMs >= 230 || dist > 12) {
      activeHold.session.release(true)
      return true
    }

    // Crisp tap (< 230ms): continue smoothly from hold-peel into full unravel extraction
    activeHold.session.release(false)
    const u = activeHold.hit.userData as YarnMeshUserData
    const state = useGameStore.getState()
    if (state.collectionStatus !== 'playing' || state.recoveryOpen) {
      activeHold.session.release(true)
      return true
    }

    const reservation = reserveDestination(u.colorHex, activeHold.strandId)
    if (!reservation) {
      activeHold.session.release(true)
      state.selectStrand(activeHold.strandId)
      return true
    }

    playYarnSound('pull')
    pullYarn(
      THREE,
      activeHold.hit,
      () => {
        reservation.release()
        const latest = useGameStore.getState()
        if (latest.collectionStatus !== 'playing') return
        if (latest.selectStrand(activeHold.strandId)) {
          latest.beginUnravel(activeHold.strandId)
          latest.completeUnravel(activeHold.strandId)
        }
      },
      reservation.getTargetLocal,
      activeHold.touchedSide,
    )
    return true
  }

  useEffect(() => {
    const onWinUp = (ev: PointerEvent) => {
      if (holdRef.current) finishHold(ev.clientX, ev.clientY)
    }
    window.addEventListener('pointerup', onWinUp)
    window.addEventListener('pointercancel', onWinUp)
    return () => {
      window.removeEventListener('pointerup', onWinUp)
      window.removeEventListener('pointercancel', onWinUp)
      if (holdRef.current) {
        holdRef.current.session.release(true)
        holdRef.current = null
      }
      if (orbitControls) orbitControls.enabled = true
    }
  }, [objectGroup])

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return
    downPoint.current = { x: event.clientX, y: event.clientY }

    const state = useGameStore.getState()
    if (state.collectionStatus !== 'playing' || state.recoveryOpen) return

    const hit = pickYarn(event.intersections)
    if (!hit) return

    const u = hit.userData as YarnMeshUserData
    const touchedSide = pickSide(u)
    const strandId = strandIdForMeshSide(level, u)
    const progress = state.strandStates[strandId]
    if (!progress || progress.collectionState !== 'available' || progress.accessibilityState === 'blocked') return

    event.stopPropagation()
    if (orbitControls) orbitControls.enabled = false
    const session = startHoldReveal(hit, touchedSide)
    if (!session) {
      if (orbitControls) orbitControls.enabled = true
      return
    }
    playYarnSound('select')
    holdRef.current = {
      hit,
      strandId,
      touchedSide,
      x: event.clientX,
      y: event.clientY,
      startedAt: performance.now(),
      session,
    }
  }

  const handlePointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return
    const down = downPoint.current
    downPoint.current = null
    if (holdRef.current) {
      event.stopPropagation()
      finishHold(event.clientX, event.clientY)
      return
    }
    if (!down) return
    const dist = Math.hypot(event.clientX - down.x, event.clientY - down.y)
    if (dist > 7) return

    event.stopPropagation()
    const hit = pickYarn(event.intersections)
    if (!hit) return

    const u = hit.userData as YarnMeshUserData
    const state = useGameStore.getState()
    if (state.collectionStatus !== 'playing' || state.recoveryOpen) return

    const strandId = strandIdForMeshSide(level, u)
    const progress = state.strandStates[strandId]
    if (!progress || progress.collectionState !== 'available') return

    if (progress.accessibilityState === 'blocked') {
      state.rejectStrand(strandId)
      playYarnSound('error')
      return
    }
  }

  useEffect(() => {
    if (!pendingPowerPull) return
    const { tool, strandId } = pendingPowerPull
    useGameStore.getState().clearPendingPowerPull()
    const match = strandId.match(/-m(\d+)-course-(\d+)$/)
    if (!match) return
    const targetMeshIndex = Number(match[1])
    const targetCourse = Number(match[2])
    const hit = objectGroup.children.find(child => {
      if (!(child as THREE.Mesh).isMesh) return false
      const u = child.userData as Partial<YarnMeshUserData>
      return u.meshIndex === targetMeshIndex
    }) as THREE.Mesh | undefined
    if (!hit) return
    const u = hit.userData as YarnMeshUserData
    if (!hit.visible) hit.visible = true
    if (u.pulls <= 0 || u.busy) return

    if (tool === 'hammer') shakeUntil.current = performance.now() + 260
    const reservation = reserveDestination(u.colorHex, strandId)
    if (!reservation) {
      useGameStore.getState().selectStrand(strandId)
      return
    }
    const forcedSide = u.total >= 2 ? (targetCourse === 0 ? 'bottom' : 'top') : undefined
    playYarnSound('pull')
    pullYarn(
      THREE,
      hit,
      () => {
        reservation.release()
        const latest = useGameStore.getState()
        if (latest.collectionStatus !== 'playing') return
        if (latest.selectStrand(strandId)) {
          latest.beginUnravel(strandId)
          latest.completeUnravel(strandId)
        }
      },
      reservation.getTargetLocal,
      forcedSide,
    )
  }, [objectGroup, pendingPowerPull])

  return (
    <group ref={pivotRef} rotation={[0.12, -0.26, 0]}>
      <group
        scale={scaleFactor}
        position={[centerOffset.x, centerOffset.y, centerOffset.z]}
      >
        <primitive
          object={objectGroup}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        />
      </group>
    </group>
  )
}

function CollectionBurst() {
  const key = useGameStore(state => state.collectionFeedbackKey)
  const lastCollectedId = useGameStore(state => state.lastCollectedStrandId)
  const particlesEnabled = useGameStore(state => state.particlesEnabled)
  const collectedColor = useGameStore(state => state.yarnStrands.find(item => item.id === lastCollectedId)?.color ?? '#fff4cc')
  const { camera, gl } = useThree()
  const points = useRef<THREE.Points>(null)
  const start = useRef(-1)
  const geometry = useMemo(() => {
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(new Float32Array(42), 3).setUsage(THREE.DynamicDrawUsage))
    return buffer
  }, [])
  const material = useMemo(() => new THREE.PointsMaterial({
    color: '#fff4cc',
    size: 0.068,
    map: getWoolFuzzTexture(),
    alphaTest: 0.02,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    sizeAttenuation: true,
  }), [])

  useEffect(() => {
    if (!particlesEnabled || key === 0) return
    material.color.set(collectedColor)
    start.current = 0
    if (points.current) points.current.visible = true
  }, [key, collectedColor, material, particlesEnabled])

  useEffect(() => {
    if (!particlesEnabled && points.current) {
      points.current.visible = false
      start.current = -1
    }
  }, [particlesEnabled])

  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame((_, delta) => {
    if (!particlesEnabled || !points.current || start.current < 0) return
    const state = useGameStore.getState()
    const strand = state.yarnStrands.find(item => item.id === lastCollectedId)
    const collectionTarget = state.lastCollectionTarget
    const slot = strand && state.getTemporarySlotIndex(strand.id)
    const target = collectionTarget
      ? getCollectionBoxWorldPoint(gl.domElement, camera, collectionTarget.boxId, collectionTarget.spoolIndex)
      : slot === null || slot === undefined ? null : getTemporarySlotWorldPoint(gl.domElement, camera, slot)
    if (target) points.current.position.copy(target)
    start.current += delta
    const progress = Math.min(1, start.current / 0.68)
    const attribute = geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < 14; i++) {
      const angle = (i * Math.PI * 2) / 14
      const radius = 0.08 + progress * (0.17 + (i % 3) * 0.035)
      attribute.setXYZ(i, Math.cos(angle) * radius, progress * (0.1 + (i % 4) * 0.035), Math.sin(angle) * radius)
    }
    attribute.needsUpdate = true
    material.opacity = (1 - progress) * 0.9
    if (progress >= 1) {
      start.current = -1
      points.current.visible = false
    }
  })

  return <points ref={points} geometry={geometry} material={material} visible={false} />
}

function TraySparkles({ boxId, color }: { boxId: string; color: string }) {
  const { camera, gl } = useThree()
  const points = useRef<THREE.Points>(null)
  const elapsed = useRef(0)
  const geometry = useMemo(() => {
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60), 3).setUsage(THREE.DynamicDrawUsage))
    return buffer
  }, [])
  const material = useMemo(() => new THREE.PointsMaterial({
    color,
    size: 0.088,
    map: getWoolFuzzTexture(),
    alphaTest: 0.02,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    sizeAttenuation: true,
  }), [color])

  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame((_, delta) => {
    if (!points.current) return
    const box = useGameStore.getState().collectionBoxes[boxId]
    const target = box ? getCollectionBoxWorldPoint(gl.domElement, camera, boxId, Math.max(0, box.target - 1)) : null
    if (target) points.current.position.copy(target)
    elapsed.current += delta
    const progress = Math.min(1, elapsed.current / 0.9)
    const attribute = geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < 20; i++) {
      const angle = (i * Math.PI * 2) / 20 + progress * 2.2
      const radius = 0.07 + progress * (0.16 + (i % 4) * 0.05)
      attribute.setXYZ(i, Math.cos(angle) * radius, 0.04 + progress * (0.18 + (i % 5) * 0.045), Math.sin(angle) * radius)
    }
    attribute.needsUpdate = true
    material.opacity = (1 - progress) * 0.95
  })

  return <points ref={points} geometry={geometry} material={material} />
}

function TrayCompleteBurst() {
  const particlesEnabled = useGameStore(state => state.particlesEnabled)
  const completedCount = useGameStore(state => state.completedBoxIds.length)
  const previousCount = useRef(completedCount)
  const [burst, setBurst] = useState<{ id: string; color: string; key: number } | null>(null)
  useEffect(() => {
    if (completedCount <= previousCount.current) { previousCount.current = completedCount; return }
    previousCount.current = completedCount
    if (!particlesEnabled) return
    const state = useGameStore.getState()
    const boxId = state.completedBoxIds[state.completedBoxIds.length - 1]
    const color = boxId ? state.collectionBoxes[boxId]?.color : undefined
    if (boxId && color) setBurst({ id: boxId, color, key: Date.now() })
  }, [completedCount, particlesEnabled])
  useEffect(() => {
    if (!burst) return
    const timer = window.setTimeout(() => setBurst(null), 1000)
    return () => window.clearTimeout(timer)
  }, [burst])
  return burst ? <TraySparkles key={burst.key} boxId={burst.id} color={burst.color} /> : null
}

const minDistance = 2.55
const maxDistance = 7.75
const distanceForZoom = (zoom: number) => maxDistance - (THREE.MathUtils.clamp(zoom, 0, GAME_CONFIG.maxCameraZoom) / 100) * (maxDistance - minDistance)
const zoomForDistance = (distance: number) => Math.min(GAME_CONFIG.maxCameraZoom, Math.round(((maxDistance - distance) / (maxDistance - minDistance)) * 100))

function Camera({ zoom, onZoomChange, resetKey, focusY }: { zoom: number; onZoomChange: (value: number) => void; resetKey: number; focusY: number }) {
  const controls = useRef<ThreeOrbitControls | null>(null)
  const zoomCallback = useRef(onZoomChange)
  zoomCallback.current = onZoomChange
  const { camera, gl } = useThree()

  useEffect(() => {
    const controller = new ThreeOrbitControls(camera, gl.domElement)
    controller.enableDamping = true
    controller.dampingFactor = 0.09
    controller.enablePan = false
    controller.enableRotate = true
    controller.enableZoom = true
    controller.minDistance = distanceForZoom(GAME_CONFIG.maxCameraZoom)
    controller.maxDistance = maxDistance
    controller.minPolarAngle = 0.35
    controller.maxPolarAngle = 2.55
    controller.rotateSpeed = 0.65
    controller.zoomSpeed = 0.75
    controller.target.set(0, focusY, 0)
    controls.current = controller
    orbitControls = controller
    const changeZoom = () => zoomCallback.current(zoomForDistance(controller.object.position.distanceTo(controller.target)))
    controller.addEventListener('change', changeZoom)
    controller.update()
    return () => {
      controller.removeEventListener('change', changeZoom)
      controller.dispose()
      controls.current = null
      if (orbitControls === controller) orbitControls = null
    }
  }, [camera, gl, focusY])

  useEffect(() => {
    const controller = controls.current
    if (!controller) return
    const direction = new THREE.Vector3(0.14, 0.24, 1).normalize()
    camera.position.copy(direction.multiplyScalar(distanceForZoom(zoom)))
    controller.target.set(0, focusY, 0)
    controller.update()
  }, [camera, focusY, resetKey])

  useEffect(() => {
    const controller = controls.current
    if (!controller) return
    const offset = camera.position.clone().sub(controller.target)
    if (Math.abs(offset.length() - distanceForZoom(zoom)) > 0.035) {
      camera.position.copy(controller.target).add(offset.normalize().multiplyScalar(distanceForZoom(zoom)))
      controller.update()
    }
  }, [camera, zoom])

  useFrame(() => controls.current?.update())
  return null
}

export default function YarnSculpture({ zoom, onZoomChange, resetKey }: { zoom: number; onZoomChange: (value: number) => void; resetKey: number }) {
  const level = useGameStore(state => state.level)
  const particlesEnabled = useGameStore(state => state.particlesEnabled)
  const graphicsQuality = useGameStore(state => state.graphicsQuality)
  const highQuality = graphicsQuality === 'high'
  const lowQuality = graphicsQuality === 'low'
  const canvasDpr: [number, number] = highQuality ? [1, 2] : graphicsQuality === 'balanced' ? [1, 1.5] : [0.75, 1]

  const knit = useMemo(() => knitTexture(THREE), [])
  useEffect(() => () => knit.dispose(), [knit])

  const { objectGroup, scaleFactor, centerOffset, floorY, stageScale } = useMemo(() => {
    const def = YARN_OBJECTS[Math.max(0, Math.min(YARN_OBJECTS.length - 1, level - 1))]
    const group = buildObject(THREE, def, knit)
    const box = new THREE.Box3().setFromObject(group)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const maxDim = Math.max(size.x, size.y, size.z, 0.2)
    const s = 2.25 / maxDim
    const offset = center.multiplyScalar(-s)
    const scaledHeight = size.y * s
    const footprint = Math.max(0.85, Math.hypot(size.x * s * 0.5, size.z * s * 0.5))
    return {
      objectGroup: group,
      scaleFactor: s,
      centerOffset: offset,
      floorY: -scaledHeight * 0.5 - 0.14,
      stageScale: Math.max(1.0, Math.min(1.55, footprint * 1.12)),
    }
  }, [level, knit])

  useEffect(() => () => {
    objectGroup.traverse(obj => {
      if (!(obj as THREE.Mesh).isMesh) return
      const m = obj as THREE.Mesh
      const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial
      if ('map' in mat && mat.map) mat.map.dispose()
      mat.dispose()
    })
  }, [objectGroup])

  return (
    <Canvas
      className="yarn-canvas"
      shadows={lowQuality ? false : 'soft'}
      dpr={canvasDpr}
      camera={{ fov: 36, near: 0.1, far: 40, position: [0.7, 1.25, 5.1] }}
      gl={{
        antialias: !lowQuality,
        alpha: true,
        powerPreference: highQuality ? 'high-performance' : 'default',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
    >
      <StudioLights
        quality={graphicsQuality}
        shadows={!lowQuality}
        keyIntensity={2.35}
        keyPosition={[-3.0, 5.8, 4.8]}
        shadowSize={highQuality ? 2048 : 1024}
        shadowExtent={5.0}
        ambientIntensity={0.62}
      />
      {particlesEnabled && <CollectionBurst />}
      {particlesEnabled && <TrayCompleteBurst />}
      <KnittedSculptureObject
        level={level}
        objectGroup={objectGroup}
        scaleFactor={scaleFactor}
        centerOffset={centerOffset}
      />
      {!lowQuality && (
        <ContactShadows
          position={[0, floorY, 0]}
          opacity={0.38}
          scale={4.2 * stageScale}
          blur={2.8}
          far={4.2}
          resolution={highQuality ? 512 : 256}
          frames={1}
          color="#3b5a6b"
        />
      )}
      <Camera zoom={zoom} onZoomChange={onZoomChange} resetKey={resetKey} focusY={-0.08} />
    </Canvas>
  )
}
