import { useEffect } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useStore } from '../state/store'
import { EnvController } from './env'
import { Sky } from './Sky'
import { Lighting } from './Lighting'
import { IslandMesh } from './Islands'
import { Core } from './Core'
import { City } from './City'
import { CrystalSpire, Gardens, Observatory } from './Areas'
import { Portals } from './Portals'
import { Leviathan, LostSatellite, Sleeper } from './Secrets'
import { Clouds, FloatingPlatforms, OrbitalArcs, Ships } from './Scenery'
import { Weather } from './Weather'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import type { World } from './worldgen'

/** Pre-compiles every shader before revealing the world, then opens the welcome screen. */
function Warmup() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const get = useThree((s) => s.get)
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __three: object }).__three = { gl, scene, camera, get }
    let cancelled = false
    const run = async () => {
      // let one frame render so every material exists
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      try {
        useStore.getState().setLoad(0.8, 'Compiling shaders')
        await gl.compileAsync(scene, camera)
      } catch (err) {
        console.warn('Shader pre-compilation skipped:', err)
      }
      if (cancelled || useStore.getState().phase !== 'loading') return
      useStore.getState().setLoad(1, 'Ready')
      setTimeout(() => !cancelled && useStore.getState().phase === 'loading' && useStore.getState().setPhase('welcome'), 450)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, get])
  return null
}

export function Experience({ world }: { world: World }) {
  const quality = useStore((s) => s.quality)
  return (
    <>
      <fogExp2 attach="fog" args={['#8fa4ee', 0.0017]} />
      <EnvController />
      <Environment resolution={128} frames={1} environmentIntensity={1}>
        <mesh scale={100}>
          <sphereGeometry args={[1, 32, 16]} />
          <meshBasicMaterial color="#1a2350" side={THREE.BackSide} />
        </mesh>
        <Lightformer form="rect" intensity={3} color="#7fb2ff" position={[0, 8, -10]} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#a78bfa" position={[-10, 2, 6]} rotation-y={Math.PI / 2} scale={[14, 2, 1]} />
        <Lightformer form="ring" intensity={4} color="#ffffff" position={[6, 10, 8]} scale={4} />
      </Environment>

      <Sky quality={quality} />
      <Lighting quality={quality} />

      {Object.values(world.islands).map((island) => (
        <IslandMesh key={island.id} island={island} />
      ))}
      <Core />
      <City world={world} />
      <CrystalSpire world={world} />
      <Observatory world={world} />
      <Gardens world={world} />
      <Portals world={world} />

      <LostSatellite />
      <Sleeper world={world} />
      <Leviathan />

      <Clouds world={world} quality={quality} />
      <FloatingPlatforms world={world} />
      <OrbitalArcs />
      <Ships />
      <Weather quality={quality} />

      <CameraRig />
      <Effects quality={quality} />
      <Warmup />
    </>
  )
}
