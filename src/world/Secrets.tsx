import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { useInteractive } from './interactive'
import { useStore } from '../state/store'
import type { World } from './worldgen'

const HitSphere = ({ r }: { r: number }) => (
  <mesh>
    <sphereGeometry args={[r, 10, 10]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>
)

/** A tiny pre-founding satellite circling Nexus Prime. */
export function LostSatellite() {
  const ref = useRef<THREE.Group>(null)
  const blink = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    const t = env.time * ((Math.PI * 2) / 80)
    ref.current?.position.set(Math.cos(t) * 74, 36 + Math.sin(t * 2) * 4, Math.sin(t) * 74)
    if (ref.current) ref.current.rotation.set(t * 3, -t, 0.4)
    blink.current?.color.setRGB(Math.sin(env.time * 5) > 0.7 ? 3 : 0.2, 0.4, 0.2)
  })
  const handlers = useInteractive({
    label: 'Something small and old',
    onSelect: () => useStore.getState().discover('satellite'),
  })
  return (
    <group ref={ref} {...handlers}>
      <mesh>
        <boxGeometry args={[0.9, 0.9, 1.3]} />
        <meshStandardMaterial color="#c8b27a" metalness={0.9} roughness={0.35} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.6, 0, 0]}>
          <boxGeometry args={[2.2, 0.05, 0.9]} />
          <meshStandardMaterial color="#1b2b6a" metalness={0.6} roughness={0.25} emissive="#1e3a8a" emissiveIntensity={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshBasicMaterial ref={blink} toneMapped={false} />
      </mesh>
      <HitSphere r={3.5} />
    </group>
  )
}

/** The seed of the island, hanging beneath Nexus Prime. */
export function Sleeper({ world }: { world: World }) {
  const core = world.islands.core
  const y = -core.depth - 14
  const egg = useRef<THREE.Mesh>(null)
  const runes = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const t = env.time
    if (egg.current) egg.current.position.y = Math.sin(t * 0.6) * 0.6
    if (runes.current) {
      runes.current.children[0].rotation.z = t * 0.4
      runes.current.children[1].rotation.x = t * 0.3
    }
    if (mat.current) mat.current.emissiveIntensity = 1.4 + Math.sin(t * 1.2) * 0.6
  })
  const handlers = useInteractive({
    label: 'Something dreaming',
    onSelect: () => useStore.getState().discover('sleeper'),
  })
  return (
    <group position={[0, y, 0]} {...handlers}>
      <mesh ref={egg} scale={[1, 1.45, 1]}>
        <icosahedronGeometry args={[2, 2]} />
        <meshStandardMaterial ref={mat} color="#120a28" emissive="#7c3aed" emissiveIntensity={1.5} roughness={0.3} metalness={0.4} flatShading />
      </mesh>
      <group ref={runes}>
        <mesh>
          <torusGeometry args={[4.2, 0.06, 6, 80]} />
          <meshBasicMaterial color={[1.6, 0.8, 3]} toneMapped={false} />
        </mesh>
        <mesh>
          <torusGeometry args={[5, 0.04, 6, 80]} />
          <meshBasicMaterial color={[0.6, 1.4, 3]} toneMapped={false} />
        </mesh>
      </group>
      <pointLight color="#8b5cf6" intensity={120} distance={40} decay={2} />
      <HitSphere r={5.5} />
    </group>
  )
}

/** A vast creature drifting along the edge of the world. */
export function Leviathan() {
  const SEG = 12
  const group = useRef<THREE.Group>(null)
  const segs = useRef<(THREE.Mesh | null)[]>([])
  const spotsMat = useRef<THREE.MeshBasicMaterial>(null)
  const path = useMemo(() => {
    return (u: number, out: THREE.Vector3) => {
      const a = u * Math.PI * 2
      return out.set(Math.cos(a) * 320, 70 + Math.sin(a * 3) * 18, Math.sin(a) * 260)
    }
  }, [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const ahead = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const base = env.time / 260
    for (let i = 0; i < SEG; i++) {
      const m = segs.current[i]
      if (!m) continue
      const u = base - i * 0.0042
      path(u, tmp)
      path(u + 0.001, ahead)
      tmp.y += Math.sin(env.time * 0.8 - i * 0.55) * 1.6
      m.position.copy(tmp)
      m.lookAt(ahead.x, ahead.y + Math.sin(env.time * 0.8 - i * 0.55 + 0.4) * 1.6, ahead.z)
    }
    if (spotsMat.current) spotsMat.current.color.setRGB(0.3, 1.2, 2.6).multiplyScalar(0.5 + (1 - env.day) * 1.2)
  })

  const handlers = useInteractive({
    label: 'Something enormous',
    onSelect: () => {
      const s = useStore.getState()
      s.sfx('whale')
      s.discover('leviathan')
    },
  })

  return (
    <group ref={group} {...handlers}>
      {Array.from({ length: SEG }, (_, i) => {
        const taper = i < 3 ? 0.75 + i * 0.12 : 1.1 - ((i - 3) / (SEG - 3)) * 0.8
        return (
          <mesh key={i} ref={(el) => void (segs.current[i] = el)} scale={[5 * taper, 4 * taper, 7]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color="#1a2140" roughness={0.6} metalness={0.2} />
            {i % 2 === 0 && (
              <mesh position={[0, 0.82, 0]} scale={[0.25, 0.12, 0.25]}>
                <sphereGeometry args={[1, 8, 6]} />
                <meshBasicMaterial ref={i === 0 ? spotsMat : undefined} color={[0.4, 1.4, 2.8]} toneMapped={false} />
              </mesh>
            )}
            {(i === 3 || i === 4) && (
              <mesh position={[0, -0.2, 0]} scale={[3.2, 0.06, 0.6]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color="#202a52" roughness={0.6} />
              </mesh>
            )}
          </mesh>
        )
      })}
    </group>
  )
}
