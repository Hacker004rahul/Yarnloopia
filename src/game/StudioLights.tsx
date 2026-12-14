import { Environment, Lightformer } from '@react-three/drei'
import type { GraphicsQuality } from '../store'

type StudioLightsProps = {
  quality: GraphicsQuality
  shadows?: boolean
  keyIntensity?: number
  keyPosition?: [number, number, number]
  shadowSize?: number
  shadowExtent?: number
  ambientIntensity?: number
}

/**
 * Premium miniature-studio rig: warm soft key, cool fill, gentle back rim and a
 * small procedurally-rendered environment for wool sheen. The environment uses
 * in-scene lightformers, so no network HDR asset is required.
 */
export default function StudioLights({
  quality,
  shadows = true,
  keyIntensity = 2.45,
  keyPosition = [-3.0, 6.2, 4.8],
  shadowSize = 1024,
  shadowExtent = 4,
  ambientIntensity = 0.5,
}: StudioLightsProps) {
  const low = quality === 'low'
  const high = quality === 'high'
  return <>
    <ambientLight intensity={ambientIntensity} color="#f8f2eb" />
    <hemisphereLight args={['#fffaf4', '#9bc0d3', low ? 0.65 : 0.78]} />
    <directionalLight
      position={keyPosition}
      intensity={keyIntensity}
      color="#fff6ec"
      castShadow={shadows && !low}
      shadow-mapSize-width={shadowSize}
      shadow-mapSize-height={shadowSize}
      shadow-camera-near={0.1}
      shadow-camera-far={20}
      shadow-camera-left={-shadowExtent}
      shadow-camera-right={shadowExtent}
      shadow-camera-top={shadowExtent}
      shadow-camera-bottom={-shadowExtent}
      shadow-bias={-0.00025}
      shadow-normalBias={0.025}
    />
    <directionalLight position={[4.4, 2.4, 2.2]} intensity={0.72} color="#dff0ff" />
    <directionalLight position={[0.4, 4.8, -4.2]} intensity={0.64} color="#ffece0" />
    <directionalLight position={[0, -3.2, 2.8]} intensity={0.42} color="#fff3e6" />
    {!low && <Environment resolution={high ? 128 : 64} frames={1}>
      <Lightformer form="rect" intensity={1.35} color="#fff5ea" scale={[9, 6, 1]} position={[-4, 5, 3]} rotation={[0, 0.4, 0]} />
      <Lightformer form="rect" intensity={0.95} color="#ddf0ff" scale={[8, 5, 1]} position={[5, 2, -3]} rotation={[0, -0.7, 0]} />
      <Lightformer form="circle" intensity={1.15} color="#fff2f6" scale={[5, 5, 1]} position={[0, 6, 0]} rotation={[-Math.PI / 2, 0, 0]} />
    </Environment>}
  </>
}
