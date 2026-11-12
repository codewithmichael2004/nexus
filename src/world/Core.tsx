import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { useInteractive } from './interactive'
import { useStore } from '../state/store'
import { INFO } from './config'
import { makeCrystalMaterial } from './materials'

const beamVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const beamFrag = /* glsl */ `
  uniform float uPower, uTime, uGold;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float edge = pow(abs(dot(vN, vV)), 1.5);
    float fade = pow(1.0 - vUv.y, 2.0);
    float stripes = 0.75 + 0.25 * sin(vUv.y * 120.0 - uTime * 6.0);
    vec3 col = mix(vec3(0.25, 0.6, 1.0), vec3(1.0, 0.75, 0.3), uGold);
    gl_FragColor = vec4(col * uPower, edge * fade * stripes * 0.55);
  }
`

export function Core() {
  const crystal = useRef<THREE.Mesh>(null)
  const rings = useRef<THREE.Group>(null)
  const shock = useRef<THREE.Mesh>(null)
  const shockMat = useRef<THREE.MeshBasicMaterial>(null)
  const light = useRef<THREE.PointLight>(null)
  const shardsRef = useRef<THREE.InstancedMesh>(null)
  const bandsMat = useRef<THREE.MeshBasicMaterial>(null)
  const plazaRings = useRef<THREE.MeshBasicMaterial>(null)
  const state = useRef({ pulse: 0, shock: -1, gold: 0, spin: 1, clicks: [] as number[] })

  const crystalMat = useMemo(() => makeCrystalMaterial('#1f8cff', '#9e52ff'), [])
  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVert,
        fragmentShader: beamFrag,
        uniforms: { uPower: { value: 1 }, uTime: { value: 0 }, uGold: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  )

  const shards = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        r: 9 + Math.random() * 4,
        speed: (0.15 + Math.random() * 0.25) * (i % 2 ? 1 : -1),
        phase: Math.random() * Math.PI * 2,
        tilt: (Math.random() - 0.5) * 0.9,
        y: 14 + (Math.random() - 0.5) * 6,
        s: 0.25 + Math.random() * 0.35,
      })),
    [],
  )
  useLayoutEffect(() => {
    const c = new THREE.Color()
    shards.forEach((_, i) => {
      c.set(i % 3 ? '#4cc9ff' : '#a78bfa').multiplyScalar(2.5)
      shardsRef.current?.setColorAt(i, c)
    })
    if (shardsRef.current?.instanceColor) shardsRef.current.instanceColor.needsUpdate = true
  }, [shards])

  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const v = useMemo(() => new THREE.Vector3(), [])
  const sc = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = state.current
    const t = env.time
    const night = 1 - env.day
    s.pulse = Math.max(0, s.pulse - dt * 1.2)
    s.gold = Math.max(0, s.gold - dt * 0.18)
    s.spin += (1 - s.spin) * (1 - Math.exp(-dt * 0.8))

    if (crystal.current) {
      crystal.current.rotation.y += dt * 0.35 * s.spin
      crystal.current.rotation.x = Math.sin(t * 0.3) * 0.2
      crystal.current.position.y = 16 + Math.sin(t * 0.8) * 0.4
      const sca = 1 + s.pulse * 0.25
      crystal.current.scale.setScalar(sca)
    }
    crystalMat.uniforms.uPower.value = 1 + night * 0.6 + s.pulse * 2.5
    crystalMat.uniforms.uGold.value = Math.min(1, s.gold)
    crystalMat.uniforms.uTime.value = t
    beamMat.uniforms.uPower.value = (0.5 + night * 1.2) * (1 + s.pulse * 2) * (1 - env.fog * 0.4)
    beamMat.uniforms.uTime.value = t
    beamMat.uniforms.uGold.value = Math.min(1, s.gold)

    if (rings.current) {
      const r = rings.current.children
      r[0].rotation.x += dt * 0.5 * s.spin
      r[1].rotation.y += dt * 0.4 * s.spin
      r[1].rotation.z += dt * 0.2 * s.spin
      r[2].rotation.x -= dt * 0.3 * s.spin
      r[2].rotation.z += dt * 0.45 * s.spin
    }
    if (light.current) light.current.intensity = (60 + night * 260) * (1 + s.pulse * 3)
    if (bandsMat.current) bandsMat.current.color.setRGB(0.3, 0.8, 2.2).multiplyScalar(0.6 + night * 0.9 + s.pulse * 2)
    if (plazaRings.current) plazaRings.current.color.setRGB(0.3, 0.7, 2).multiplyScalar(0.5 + night * 0.9 + s.pulse * 2)

    if (shock.current && shockMat.current) {
      if (s.shock >= 0) {
        s.shock += dt
        const k = s.shock / 1.8
        shock.current.visible = true
        shock.current.scale.setScalar(1 + k * 70)
        shockMat.current.opacity = Math.max(0, 1 - k) * 0.9
        if (k >= 1) s.shock = -1
      } else shock.current.visible = false
    }

    const mesh = shardsRef.current
    if (mesh) {
      shards.forEach((sh, i) => {
        const a = sh.phase + t * sh.speed * s.spin
        v.set(Math.cos(a) * sh.r, sh.y + Math.sin(a * 2) * 0.8, Math.sin(a) * sh.r)
        v.applyAxisAngle(new THREE.Vector3(1, 0, 0), sh.tilt * 0.2)
        e.set(t * 0.8 + i, t * 0.6, 0)
        q.setFromEuler(e)
        sc.setScalar(sh.s * (1 + s.pulse))
        m4.compose(v, q, sc)
        mesh.setMatrixAt(i, m4)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  const handlers = useInteractive({
    label: 'The Nexus Core',
    allowWhileFlying: true,
    onSelect: () => {
      const s = state.current
      const store = useStore.getState()
      s.pulse = 1
      s.shock = 0
      s.spin = 6
      store.sfx('pulse')
      const now = performance.now()
      s.clicks = [...s.clicks.filter((c) => now - c < 4000), now]
      if (s.clicks.length >= 5) {
        s.gold = 2.5
        s.clicks = []
        store.discover('overcharge')
      }
      if (store.info !== 'core') {
        store.openInfo('core')
        store.focus(INFO.core.focus.position, INFO.core.focus.target)
      }
    },
  })

  return (
    <group>
      {/* Plaza */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <cylinderGeometry args={[10.5, 11, 0.9, 64]} />
        <meshStandardMaterial color="#0c1120" metalness={0.75} roughness={0.32} />
      </mesh>
      <group position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {[10, 7.2, 4.4].map((r) => (
          <mesh key={r}>
            <ringGeometry args={[r - 0.07, r, 96]} />
            <meshBasicMaterial ref={r === 10 ? plazaRings : undefined} color="#3b82f6" toneMapped={false} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation={[0, (i / 6) * Math.PI * 2 + Math.PI / 6, 0]}>
          <mesh position={[7.6, 4.6, 0]} rotation={[0, 0, 0.32]} castShadow>
            <boxGeometry args={[0.9, 10, 1.6]} />
            <meshStandardMaterial color="#0d1324" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[8.08, 4.6, 0]} rotation={[0, 0, 0.32]}>
            <boxGeometry args={[0.06, 9.4, 0.28]} />
            <meshBasicMaterial color={i % 2 ? [0.4, 1.0, 2.6] : [1.2, 0.7, 2.8]} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Shockwave */}
      <mesh ref={shock} position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.92, 1, 96]} />
        <meshBasicMaterial ref={shockMat} color={[0.6, 1.4, 3]} transparent toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      <group {...handlers}>
        <mesh position={[0, 5, 0]} castShadow>
          <cylinderGeometry args={[1.0, 2.2, 10, 6]} />
          <meshStandardMaterial color="#0b0f1d" metalness={0.9} roughness={0.22} />
        </mesh>
        {[2.4, 5.2, 8].map((y, i) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.05 - i * 0.36, 0.07, 8, 48]} />
            <meshBasicMaterial ref={i === 0 ? bandsMat : undefined} color={[0.4, 1, 2.5]} toneMapped={false} />
          </mesh>
        ))}
        <mesh ref={crystal} position={[0, 16, 0]} material={crystalMat}>
          <icosahedronGeometry args={[3.2, 0]} />
        </mesh>
        <group ref={rings} position={[0, 16, 0]}>
          <mesh>
            <torusGeometry args={[5, 0.09, 8, 120]} />
            <meshBasicMaterial color={[0.4, 1.1, 2.8]} toneMapped={false} />
          </mesh>
          <mesh rotation={[0.6, 0, 0]}>
            <torusGeometry args={[6.3, 0.07, 8, 120]} />
            <meshBasicMaterial color={[1.4, 0.8, 3]} toneMapped={false} />
          </mesh>
          <mesh rotation={[0, 0.8, 1.1]}>
            <torusGeometry args={[7.6, 0.05, 8, 140]} />
            <meshBasicMaterial color={[0.6, 1.3, 2.6]} toneMapped={false} />
          </mesh>
        </group>
      </group>

      <mesh position={[0, 16 + 90, 0]} material={beamMat}>
        <cylinderGeometry args={[2.2, 0.5, 180, 32, 1, true]} />
      </mesh>
      <instancedMesh ref={shardsRef} args={[undefined, undefined, shards.length]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <pointLight ref={light} position={[0, 16, 0]} color="#6aa8ff" distance={90} decay={2} />
    </group>
  )
}
