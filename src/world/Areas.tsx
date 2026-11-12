import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { useInteractive } from './interactive'
import { useStore } from '../state/store'
import { INFO } from './config'
import { makeCrystalMaterial, makeGlowInstancedMaterial } from './materials'
import type { World } from './worldgen'

/* ------------------------------------------------------------------ */
/* Crystal Spire                                                       */
/* ------------------------------------------------------------------ */

const SHARD = new THREE.CylinderGeometry(0, 0.55, 1, 6).translate(0, 0.5, 0)

export function CrystalSpire({ world }: { world: World }) {
  const island = world.islands.crystal
  const spireMat = useMemo(() => makeCrystalMaterial('#6d3cff', '#d07bff'), [])
  const shardMat = useMemo(() => makeCrystalMaterial('#4a2bd6', '#47b6ff'), [])
  const shardsRef = useRef<THREE.InstancedMesh>(null)
  const spire = useRef<THREE.Group>(null)
  const ring = useRef(0)
  const light = useRef<THREE.PointLight>(null)

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    world.shards.forEach((s, i) => {
      q.setFromEuler(new THREE.Euler(s.tilt, s.rot, s.tilt * 0.5))
      m.compose(new THREE.Vector3(s.x, s.y - 0.3, s.z), q, new THREE.Vector3(1 + s.h * 0.12, s.h, 1 + s.h * 0.12))
      shardsRef.current?.setMatrixAt(i, m)
    })
    if (shardsRef.current) shardsRef.current.instanceMatrix.needsUpdate = true
  }, [world])

  useFrame((_, dt) => {
    ring.current = Math.max(0, ring.current - dt * 0.6)
    const night = 1 - env.day
    const wave = ring.current > 0 ? Math.sin(env.time * 18) * 0.5 + 0.5 : 0
    spireMat.uniforms.uPower.value = 0.9 + night * 0.7 + ring.current * (1.5 + wave)
    spireMat.uniforms.uTime.value = env.time
    shardMat.uniforms.uPower.value = 0.75 + night * 0.6 + ring.current * 1.2
    shardMat.uniforms.uTime.value = env.time
    if (spire.current) spire.current.rotation.y += dt * (0.05 + ring.current * 1.5)
    if (light.current) light.current.intensity = (40 + night * 160) * (1 + ring.current * 2)
  })

  const handlers = useInteractive({
    label: 'The Resonant Spire',
    onSelect: () => {
      ring.current = 1.6
      const s = useStore.getState()
      s.sfx('chime')
      s.openInfo('crystal')
      s.focus(INFO.crystal.focus.position, INFO.crystal.focus.target)
    },
  })

  const base = island.heightAt(0, 0)
  return (
    <group position={island.center}>
      <group ref={spire} position={[0, base - 0.5, 0]} {...handlers}>
        <mesh material={spireMat} scale={[3.4, 24, 3.4]} geometry={SHARD} />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2
          return (
            <mesh
              key={i}
              material={spireMat}
              geometry={SHARD}
              position={[Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2]}
              rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]}
              scale={[1.6, 9 + (i % 3) * 3, 1.6]}
            />
          )
        })}
      </group>
      <instancedMesh ref={shardsRef} args={[SHARD, shardMat, world.shards.length]} />
      <pointLight ref={light} position={[0, base + 14, 0]} color="#a07bff" distance={60} decay={2} />
      <CrystalBloom position={[-6.5, island.heightAt(-6.5, -7.5), -7.5]} />
    </group>
  )
}

/** Secret: a tiny crystal flower hidden behind the spire. */
function CrystalBloom({ position }: { position: [number, number, number] }) {
  const group = useRef<THREE.Group>(null)
  const found = useStore((s) => s.discovered.includes('bloom'))
  useFrame(() => {
    if (!group.current) return
    group.current.rotation.y = env.time * 0.6
    const s = 1 + Math.sin(env.time * 2) * 0.06
    group.current.scale.setScalar(found ? s * 1.25 : s)
  })
  const handlers = useInteractive({
    label: 'A tiny glimmer',
    onSelect: () => useStore.getState().discover('bloom'),
  })
  return (
    <group position={position} {...handlers}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 1, 5]} />
        <meshBasicMaterial color={[0.3, 1.4, 0.8]} toneMapped={false} />
      </mesh>
      <group ref={group} position={[0, 1.05, 0]}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} rotation={[0.9, (i / 6) * Math.PI * 2, 0]} position={[Math.cos((i / 6) * Math.PI * 2) * 0.15, 0, Math.sin((i / 6) * Math.PI * 2) * 0.15]}>
            <coneGeometry args={[0.1, 0.45, 4]} />
            <meshBasicMaterial color={[2.6, 0.6, 2.2]} toneMapped={false} />
          </mesh>
        ))}
        <mesh>
          <icosahedronGeometry args={[0.1, 0]} />
          <meshBasicMaterial color={[3, 2.6, 1]} toneMapped={false} />
        </mesh>
      </group>
      {/* generous invisible hit area */}
      <mesh position={[0, 1, 0]}>
        <sphereGeometry args={[1.3, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Sky Observatory                                                     */
/* ------------------------------------------------------------------ */

export function Observatory({ world }: { world: World }) {
  const island = world.islands.observatory
  const base = island.heightAt(0, -2)
  const yaw = useRef<THREE.Group>(null)
  const pitch = useRef<THREE.Group>(null)
  const dishes = useRef<THREE.Group>(null)
  const lightsMat = useRef<THREE.MeshBasicMaterial>(null)
  const aim = useRef({ yaw: 0.6, pitch: 0.7, tYaw: 0.6, tPitch: 0.7 })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const a = aim.current
    a.yaw += (a.tYaw - a.yaw) * (1 - Math.exp(-dt * 1.2))
    a.pitch += (a.tPitch - a.pitch) * (1 - Math.exp(-dt * 1.2))
    if (yaw.current) yaw.current.rotation.y = a.yaw
    if (pitch.current) pitch.current.rotation.z = a.pitch
    if (dishes.current) dishes.current.children.forEach((d, i) => (d.rotation.y = env.time * (0.2 + i * 0.07) + i))
    if (lightsMat.current) lightsMat.current.color.setRGB(0.4, 0.9, 2.6).multiplyScalar(0.5 + (1 - env.day) * 1.2)
  })

  const handlers = useInteractive({
    label: 'Deep-Field Telescope',
    onSelect: () => {
      const a = aim.current
      a.tYaw = a.yaw + (Math.random() > 0.5 ? 1 : -1) * (0.8 + Math.random() * 1.8)
      a.tPitch = 0.25 + Math.random() * 0.9
      const s = useStore.getState()
      s.sfx('toggle')
      s.openInfo('observatory')
      s.focus(INFO.observatory.focus.position, INFO.observatory.focus.target)
    },
  })

  return (
    <group position={island.center}>
      <group position={[0, base, -2]}>
        <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[5.4, 5.8, 3.2, 40]} />
          <meshStandardMaterial color="#c9d2ea" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.45, 0.08, 6, 80]} />
          <meshBasicMaterial ref={lightsMat} toneMapped={false} />
        </mesh>
        <group ref={yaw} position={[0, 3.2, 0]} {...handlers}>
          <mesh castShadow>
            <sphereGeometry args={[5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#e6ebf7" metalness={0.55} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[0, 0, 0]}>
            <sphereGeometry args={[5.03, 40, 20, -0.25, 0.5, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#121828" metalness={0.3} roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
          <group ref={pitch} position={[0, 2.2, 0]}>
            <mesh position={[4.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.9, 1.15, 8.5, 24]} />
              <meshStandardMaterial color="#d9deea" metalness={0.75} roughness={0.25} />
            </mesh>
            <mesh position={[8.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <circleGeometry args={[0.82, 24]} />
              <meshBasicMaterial color={[0.6, 1.2, 3]} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      </group>
      <group ref={dishes}>
        {[
          [-8, 6],
          [8, 4],
          [2, 9],
        ].map(([x, z], i) => (
          <group key={i} position={[x, island.heightAt(x, z), z]}>
            <mesh position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.12, 0.2, 3, 8]} />
              <meshStandardMaterial color="#aab4cc" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 3.2, 0]} rotation={[-0.7, 0, 0]}>
              <sphereGeometry args={[1.6, 24, 8, 0, Math.PI * 2, 0, 0.9]} />
              <meshStandardMaterial color="#e3e8f5" metalness={0.6} roughness={0.3} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 3.2, 0]}>
              <sphereGeometry args={[0.15, 8, 8]} />
              <meshBasicMaterial color={[2.5, 0.4, 0.6]} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Verdant Halo gardens                                                */
/* ------------------------------------------------------------------ */

const waterVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const waterFrag = /* glsl */ `
  uniform float uTime, uGlow;
  varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  void main() {
    float x = vUv.x;
    float edge = smoothstep(0.0, 0.25, x) * smoothstep(1.0, 0.75, x);
    float streak = h(vec2(floor(x * 30.0), 0.0));
    float flow = fract(vUv.y * 3.0 + uTime * (0.6 + streak * 0.6));
    float s = smoothstep(0.0, 0.5, flow) * smoothstep(1.0, 0.6, flow);
    float fade = smoothstep(0.0, 0.5, vUv.y);
    vec3 col = mix(vec3(0.1, 0.5, 0.9), vec3(0.4, 1.0, 0.85), streak) * (0.6 + s * 0.8) * uGlow;
    gl_FragColor = vec4(col, edge * fade * (0.35 + s * 0.45));
  }
`

const TRUNK = new THREE.CylinderGeometry(0.12, 0.22, 1, 6).translate(0, 0.5, 0)
const CANOPY = new THREE.IcosahedronGeometry(1, 1)

export function Gardens({ world }: { world: World }) {
  const island = world.islands.gardens
  const trunkRef = useRef<THREE.InstancedMesh>(null)
  const canopyRef = useRef<THREE.InstancedMesh>(null)
  const halo = useRef<THREE.Group>(null)
  const haloSpin = useRef(1)
  const treeGlow = useRef(0)
  const spores = useRef<THREE.Points>(null)
  const sporeT = useRef(-1)
  const { material: canopyMat, uniforms: canopyU } = useMemo(
    () => makeGlowInstancedMaterial({ color: '#1d4a44', roughness: 0.6, flatShading: true }),
    [],
  )
  const { material: bigMat, uniforms: bigU } = useMemo(
    () => makeGlowInstancedMaterial({ color: '#2a2a55', roughness: 0.5, flatShading: true, vertexColors: true }),
    [],
  )
  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: waterVert,
        fragmentShader: waterFrag,
        uniforms: { uTime: { value: 0 }, uGlow: { value: 1 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  )

  const bigCanopy = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 2)
    const colors = new Float32Array(g.attributes.position.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < g.attributes.position.count; i++) {
      c.setHSL(0.78 + Math.random() * 0.12, 0.8, 0.45)
      colors.set([c.r * 0.6, c.g * 0.6, c.b * 0.6], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return g
  }, [])

  const sporeGeo = useMemo(() => {
    const n = 220
    const pos = new Float32Array(n * 3)
    const vel = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      vel.set([(Math.random() - 0.5) * 6, 2 + Math.random() * 6, (Math.random() - 0.5) * 6], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.userData.vel = vel
    return g
  }, [])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const c = new THREE.Color()
    world.trees.forEach((t, i) => {
      const h = 2.2 * t.s + 1
      m.compose(new THREE.Vector3(t.x, t.y - 0.1, t.z), q.identity(), new THREE.Vector3(t.s, h, t.s))
      trunkRef.current?.setMatrixAt(i, m)
      m.compose(new THREE.Vector3(t.x, t.y + h + 0.5 * t.s, t.z), q.setFromEuler(new THREE.Euler(t.hue * 3, t.hue * 7, 0)), new THREE.Vector3(1.2 * t.s, 1.0 * t.s, 1.2 * t.s))
      canopyRef.current?.setMatrixAt(i, m)
      c.setHSL(t.hue < 0.55 ? 0.47 + t.hue * 0.08 : 0.83 + (t.hue - 0.55) * 0.1, 0.9, 0.55)
      canopyRef.current?.setColorAt(i, c)
    })
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true
    if (canopyRef.current) {
      canopyRef.current.instanceMatrix.needsUpdate = true
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true
    }
  }, [world])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const night = 1 - env.day
    treeGlow.current = Math.max(0, treeGlow.current - dt * 0.5)
    canopyU.uGlow.value = 0.08 + night * 0.9
    bigU.uGlow.value = 0.6 + night * 2.2 + treeGlow.current * 3
    waterMat.uniforms.uTime.value = env.time
    waterMat.uniforms.uGlow.value = 0.8 + night * 1.2
    haloSpin.current += (1 - haloSpin.current) * (1 - Math.exp(-dt * 0.5))
    if (halo.current) {
      halo.current.rotation.y += dt * 0.12 * haloSpin.current
      halo.current.rotation.z = 0.18 + Math.sin(env.time * 0.2) * 0.05
    }
    const sp = spores.current
    if (sp && sporeT.current >= 0) {
      sporeT.current += dt
      const pos = sporeGeo.attributes.position as THREE.BufferAttribute
      const vel = sporeGeo.userData.vel as Float32Array
      const k = sporeT.current
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, vel[i * 3] * k, 6 + vel[i * 3 + 1] * k - 0.6 * k * k, vel[i * 3 + 2] * k)
      }
      pos.needsUpdate = true
      ;(sp.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - k / 4)
      sp.visible = true
      if (k > 4) {
        sporeT.current = -1
        sp.visible = false
      }
    }
  })

  const treeHandlers = useInteractive({
    label: 'The Tree of Light',
    onSelect: () => {
      treeGlow.current = 1.2
      sporeT.current = 0
      const s = useStore.getState()
      s.sfx('chime')
      s.openInfo('garden')
      s.focus(INFO.garden.focus.position, INFO.garden.focus.target)
    },
  })
  const haloHandlers = useInteractive({
    label: 'The Halo Ring',
    onSelect: () => {
      haloSpin.current = 14
      const s = useStore.getState()
      s.sfx('pulse')
      s.openInfo('halo')
      s.focus(INFO.halo.focus.position, INFO.halo.focus.target)
    },
  })

  const base = island.heightAt(0, 0)
  // Waterfall pouring off the island edge
  const wfAngle = -2.3
  const wfR = island.radius * 0.97
  return (
    <group position={island.center}>
      <instancedMesh ref={trunkRef} args={[TRUNK, undefined, world.trees.length]} castShadow>
        <meshStandardMaterial color="#2b2236" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[CANOPY, canopyMat, world.trees.length]} castShadow />

      {/* Tree of Light */}
      <group position={[0, base, 0]} {...treeHandlers}>
        <mesh position={[0, 3, 0]} castShadow>
          <cylinderGeometry args={[0.5, 1.1, 6, 7]} />
          <meshStandardMaterial color="#2a2038" roughness={0.7} />
        </mesh>
        {[
          [0, 7.4, 0, 3.4],
          [2.4, 6.4, 1, 2.2],
          [-2.2, 6.6, -1.2, 2.4],
          [0.6, 9.4, -1.4, 2],
          [-1, 8.6, 1.9, 1.8],
        ].map(([x, y, z, s], i) => (
          <mesh key={i} geometry={bigCanopy} material={bigMat} position={[x, y, z]} scale={s} castShadow />
        ))}
        <points ref={spores} geometry={sporeGeo} visible={false} frustumCulled={false}>
          <pointsMaterial color={[1.5, 0.9, 2.6]} size={0.25} transparent depthWrite={false} toneMapped={false} />
        </points>
      </group>

      {/* Halo ring */}
      <group ref={halo} position={[0, base + 15, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} {...haloHandlers}>
          <torusGeometry args={[23, 0.45, 10, 160]} />
          <meshBasicMaterial color={[0.4, 2.2, 1.4]} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[24.2, 0.08, 6, 160]} />
          <meshBasicMaterial color={[0.6, 1.2, 2.4]} toneMapped={false} />
        </mesh>
      </group>

      {/* Waterfall */}
      <mesh
        position={[Math.cos(wfAngle) * wfR, -21, Math.sin(wfAngle) * wfR]}
        rotation={[0, -wfAngle + Math.PI / 2, 0]}
        material={waterMat}
      >
        <planeGeometry args={[3.2, 42]} />
      </mesh>

      <Fireflies />
      <FrostWisp />
    </group>
  )
}

function Fireflies() {
  const ref = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)
  const geo = useMemo(() => {
    const n = 90
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * 18
      pos.set([Math.cos(a) * r, 1 + Math.random() * 6, Math.sin(a) * r], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  useFrame(() => {
    if (ref.current) {
      ref.current.rotation.y = env.time * 0.03
      ref.current.position.y = Math.sin(env.time * 0.5) * 0.4
    }
    if (mat.current) mat.current.opacity = Math.max(0, 1 - env.day * 1.4) * (1 - env.rain * 0.8)
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial ref={mat} color={[1.6, 2.4, 0.9]} size={0.22} transparent depthWrite={false} toneMapped={false} />
    </points>
  )
}

/** Secret: only appears while it is snowing. */
function FrostWisp() {
  const snowing = useStore((s) => s.weather === 'snow')
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!ref.current) return
    const t = env.time * 0.35
    ref.current.position.set(Math.cos(t) * 12, 7.5 + Math.sin(t * 3) * 1.5, Math.sin(t * 1.3) * 10)
    ref.current.scale.setScalar(Math.min(1, env.snow * 1.2))
  })
  const handlers = useInteractive({
    label: 'Frost Wisp',
    onSelect: () => useStore.getState().discover('wisp'),
  })
  if (!snowing) return null
  return (
    <group ref={ref} {...handlers}>
      <mesh>
        <icosahedronGeometry args={[0.45, 1]} />
        <meshBasicMaterial color={[2.2, 2.8, 3.4]} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.2, 12, 12]} />
        <meshBasicMaterial color={[0.6, 0.9, 1.6]} transparent opacity={0.18} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
