import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { env } from './env'
import type { Quality } from '../state/store'

const SUN_DAY = new THREE.Color('#fff1dc')
const SUN_DUSK = new THREE.Color('#ff9a7a')
const SKY_DAY = new THREE.Color('#9fb6ff')
const SKY_NIGHT = new THREE.Color('#2a2a6a')
const GROUND_DAY = new THREE.Color('#2a2440')
const GROUND_NIGHT = new THREE.Color('#06040e')

export function Lighting({ quality }: { quality: Quality }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const moon = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const ambient = useRef<THREE.AmbientLight>(null)
  const scene = useThree((s) => s.scene)
  const target = useMemo(() => new THREE.Object3D(), [])
  const shadows = quality === 'high'

  useEffect(() => {
    scene.add(target)
    if (sun.current) sun.current.target = target
    if (moon.current) moon.current.target = target
    return () => {
      scene.remove(target)
    }
  }, [scene, target])

  useFrame((state) => {
    const controls = state.controls as unknown as { target?: THREE.Vector3 } | null
    const focus = controls?.target ?? new THREE.Vector3()
    target.position.copy(focus)
    target.updateMatrixWorld()
    const dusk = 1 - Math.abs(env.day - 0.5) * 2
    if (sun.current) {
      sun.current.position.copy(focus).addScaledVector(env.sunDir, 160)
      sun.current.intensity = Math.max(0, env.sunDir.y + 0.1) * 3.6 * (1 - env.overcast * 0.7) * (0.85 + env.clear * 0.25)
      sun.current.color.copy(SUN_DAY).lerp(SUN_DUSK, dusk * 0.7)
    }
    if (moon.current) {
      moon.current.position.copy(focus).addScaledVector(env.moonDir, 160)
      moon.current.intensity = Math.max(0, env.moonDir.y) * 1.1 * (1 - env.overcast * 0.6)
    }
    if (hemi.current) {
      hemi.current.intensity = 0.35 + env.day * 0.8 + env.flash * 2.5
      hemi.current.color.copy(SKY_NIGHT).lerp(SKY_DAY, env.day)
      hemi.current.groundColor.copy(GROUND_NIGHT).lerp(GROUND_DAY, env.day)
    }
    if (ambient.current) ambient.current.intensity = 0.08 + env.fog * 0.25 * env.day + env.snow * 0.15
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#9fb6ff', '#2a2440', 1]} />
      <ambientLight ref={ambient} color="#8090c0" intensity={0.1} />
      <directionalLight
        ref={sun}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-near={10}
        shadow-camera-far={400}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <directionalLight ref={moon} color="#8ea2ff" />
    </>
  )
}
