import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { AREAS, PORTALS, type AreaId, type PortalDef } from './config'
import { env } from './env'
import { useInteractive } from './interactive'
import { useStore } from '../state/store'
import { makePortalMaterial } from './materials'
import type { World } from './worldgen'

const areaOf = (p: PortalDef): AreaId => p.id.split('-')[0] as AreaId

export function Portals({ world }: { world: World }) {
  return (
    <>
      {PORTALS.map((p) => {
        const from = areaOf(p)
        const island = world.islands[from]
        const lx = p.position[0] - island.center.x
        const lz = p.position[2] - island.center.z
        const y = island.center.y + island.heightAt(lx, lz)
        // Face the camera's arrival viewpoint for this island
        const cam = AREAS[from].view.position
        const rotationY = Math.atan2(cam[0] - p.position[0], cam[2] - p.position[2])
        return <Portal key={p.id} def={p} from={from} position={[p.position[0], y, p.position[2]]} rotationY={rotationY} />
      })}
    </>
  )
}

function Portal({
  def,
  from,
  position,
  rotationY,
}: {
  def: PortalDef
  from: AreaId
  position: [number, number, number]
  rotationY: number
}) {
  const dest = AREAS[def.to]
  const disc = useMemo(() => makePortalMaterial(dest.accent), [dest.accent])
  const ring = useRef<THREE.Group>(null)
  const hover = useRef(0)
  const hovered = useRef(false)
  const currentArea = useStore((s) => s.area)
  const phase = useStore((s) => s.phase)
  const flying = useStore((s) => s.flying)
  const accent = useMemo(() => new THREE.Color(dest.accent), [dest.accent])
  const rimMat = useRef<THREE.MeshBasicMaterial>(null)

  useFrame((_, dt) => {
    hover.current += ((hovered.current ? 1 : 0) - hover.current) * Math.min(1, dt * 6)
    disc.uniforms.uTime.value = env.time
    disc.uniforms.uPower.value = 1 + (1 - env.day) * 0.6 + hover.current * 0.8
    if (ring.current) {
      ring.current.rotation.z += dt * (0.3 + hover.current * 2)
      ring.current.scale.setScalar(1 + hover.current * 0.06)
    }
    rimMat.current?.color.copy(accent).multiplyScalar(2 + hover.current * 2)
  })

  const base = useInteractive({
    label: `Portal to ${dest.name}`,
    onSelect: () => useStore.getState().teleport(def.to),
  })
  const handlers = {
    ...base,
    onPointerOver: (e: Parameters<typeof base.onPointerOver>[0]) => {
      hovered.current = true
      base.onPointerOver(e)
    },
    onPointerOut: (e: Parameters<typeof base.onPointerOut>[0]) => {
      hovered.current = false
      base.onPointerOut(e)
    },
  }

  const showLabel = phase === 'explore' && !flying && currentArea === from

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* pedestal */}
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <cylinderGeometry args={[3.2, 3.6, 0.6, 6]} />
        <meshStandardMaterial color="#0c1222" metalness={0.8} roughness={0.3} />
      </mesh>
      <group position={[0, 4.4, 0]} {...handlers}>
        <group ref={ring}>
          <mesh castShadow>
            <torusGeometry args={[3.3, 0.28, 12, 6]} />
            <meshStandardMaterial color="#141b30" metalness={0.9} roughness={0.2} flatShading />
          </mesh>
        </group>
        <mesh>
          <torusGeometry args={[3.0, 0.06, 8, 96]} />
          <meshBasicMaterial ref={rimMat} toneMapped={false} />
        </mesh>
        <mesh material={disc}>
          <circleGeometry args={[2.95, 64]} />
        </mesh>
      </group>
      {showLabel && (
        <Html position={[0, 8.6, 0]} center distanceFactor={60} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="portal-label" style={{ ['--accent' as string]: dest.accent }}>
            <span className="dot" />
            {dest.name}
          </div>
        </Html>
      )}
    </group>
  )
}
