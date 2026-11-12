import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { AREAS, type AreaId } from './config'
import { env } from './env'
import type { Island } from './worldgen'

const terrainMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.92,
  metalness: 0.05,
})

export function IslandMesh({ island }: { island: Island }) {
  const accent = useMemo(() => new THREE.Color(AREAS[island.id as AreaId].accent), [island.id])
  const rimMat = useRef<THREE.MeshBasicMaterial>(null)
  const crystalMat = useRef<THREE.MeshStandardMaterial>(null)
  const hangRef = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = hangRef.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    island.hanging.forEach((h, i) => {
      q.setFromEuler(new THREE.Euler(Math.PI, h.rot, 0.15 * Math.sin(h.rot * 5)))
      s.set(h.scale * 0.55, h.scale * 2.4, h.scale * 0.55)
      m.compose(h.position, q, s)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [island])

  useFrame(() => {
    const glow = 1.1 + (1 - env.day) * 2.2
    rimMat.current?.color.copy(accent).multiplyScalar(glow)
    if (crystalMat.current) {
      crystalMat.current.emissiveIntensity = 0.8 + (1 - env.day) * 2.2 + Math.sin(env.time * 1.3) * 0.2
    }
  })

  return (
    <group position={island.center}>
      <mesh geometry={island.geometry} material={terrainMaterial} receiveShadow castShadow />
      <mesh geometry={island.rim}>
        <meshBasicMaterial ref={rimMat} toneMapped={false} />
      </mesh>
      <instancedMesh ref={hangRef} args={[undefined, undefined, island.hanging.length]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={crystalMat}
          color="#1a1440"
          emissive={accent}
          emissiveIntensity={1}
          roughness={0.2}
          metalness={0.3}
          flatShading
        />
      </instancedMesh>
    </group>
  )
}
