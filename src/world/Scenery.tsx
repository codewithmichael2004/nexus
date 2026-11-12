import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { AREAS } from './config'
import type { Quality } from '../state/store'
import type { World } from './worldgen'

/* ------------------------------------------------------------------ */
/* Clouds: instanced camera-facing billboards with fog                 */
/* ------------------------------------------------------------------ */

const cloudVert = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  attribute float aRot;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vUv = uv;
    vec3 center = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float scale = length(instanceMatrix[0].xyz);
    float c = cos(aRot), s = sin(aRot);
    vec2 corner = mat2(c, -s, s, c) * position.xy * scale;
    vec4 mvPosition = modelViewMatrix * vec4(center, 1.0);
    mvPosition.xy += corner;
    vShade = 0.35 + (position.y + 0.5) * 0.8;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`
const cloudFrag = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform vec3 uShadow;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 col = mix(uShadow, uColor, clamp(vShade, 0.0, 1.0));
    gl_FragColor = vec4(col, tex.a * uOpacity);
    #include <fog_fragment>
  }
`

const CLOUD_COUNT: Record<Quality, number> = { low: 110, medium: 220, high: 360 }
const C_DAY = new THREE.Color('#d4dbff')
const C_NIGHT = new THREE.Color('#1c1f3e')
const C_GREY = new THREE.Color('#6b7088')
const S_DAY = new THREE.Color('#5864a8')
const S_NIGHT = new THREE.Color('#0a0b1c')
const C_DUSK = new THREE.Color('#ffb3c8')

export function Clouds({ world, quality }: { world: World; quality: Quality }) {
  const count = CLOUD_COUNT[quality]
  const ref = useRef<THREE.InstancedMesh>(null)
  const group = useRef<THREE.Group>(null)
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1)
    const rot = new Float32Array(count)
    for (let i = 0; i < count; i++) rot[i] = Math.random() * Math.PI * 2
    g.setAttribute('aRot', new THREE.InstancedBufferAttribute(rot, 1))
    return g
  }, [count])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: cloudVert,
        fragmentShader: cloudFrag,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            uMap: { value: world.cloudTexture },
            uColor: { value: new THREE.Color() },
            uShadow: { value: new THREE.Color() },
            uOpacity: { value: 0.8 },
          },
        ]),
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    [world],
  )
  // UniformsUtils.merge clones textures; point back at the shared one
  material.uniforms.uMap.value = world.cloudTexture

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const s = new THREE.Vector3()
    const islands = Object.values(AREAS).map((a) => new THREE.Vector3(...a.center))
    let i = 0
    let guard = 0
    while (i < count && guard++ < count * 20) {
      const sea = i < count * 0.72
      const a = Math.random() * Math.PI * 2
      const r = sea ? 30 + Math.sqrt(Math.random()) * 520 : 90 + Math.random() * 380
      v.set(Math.cos(a) * r, sea ? -105 - Math.random() * 45 : -40 + Math.random() * 120, Math.sin(a) * r)
      // keep floating puffs away from the islands
      if (!sea && islands.some((c) => c.distanceTo(v) < 55)) continue
      const size = sea ? 60 + Math.random() * 80 : 18 + Math.random() * 26
      s.setScalar(size)
      m.compose(v, q, s)
      mesh.setMatrixAt(i, m)
      i++
    }
    mesh.count = i
    mesh.instanceMatrix.needsUpdate = true
  }, [count])

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.004
    const u = material.uniforms
    const dusk = 1 - Math.abs(env.day - 0.5) * 2
    ;(u.uColor.value as THREE.Color).copy(C_NIGHT).lerp(C_DAY, env.day).lerp(C_DUSK, dusk * 0.35).lerp(C_GREY, env.overcast * 0.6 * env.day)
    ;(u.uShadow.value as THREE.Color).copy(S_NIGHT).lerp(S_DAY, env.day).multiplyScalar(1 - env.overcast * 0.4)
    u.uOpacity.value = 0.42 + env.overcast * 0.35 + env.flash * 0.2
  })

  return (
    <group ref={group}>
      <instancedMesh ref={ref} args={[geometry, material, count]} frustumCulled={false} renderOrder={-1} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Floating platforms and orbital arcs                                 */
/* ------------------------------------------------------------------ */

const rockMat = new THREE.MeshStandardMaterial({ color: '#2a2a4a', roughness: 0.9, flatShading: true })
const capMat = new THREE.MeshStandardMaterial({ color: '#1f3b4a', roughness: 0.85, flatShading: true })

export function FloatingPlatforms({ world }: { world: World }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const glowMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    world.platforms.forEach((p, i) => {
      const g = refs.current[i]
      if (!g) return
      g.position.y = p.position.y + Math.sin(env.time * 0.5 + p.phase) * 1.2
      g.rotation.y = env.time * 0.03 * (i % 2 ? 1 : -1) + p.phase
    })
    glowMat.current?.color.setRGB(0.4, 1.1, 2.6).multiplyScalar(0.6 + (1 - env.day) * 1.4)
  })
  return (
    <>
      {world.platforms.map((p, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)} position={p.position}>
          <mesh material={rockMat} scale={[p.radius, p.radius * 1.4, p.radius]} position={[0, -p.radius * 0.7, 0]} castShadow>
            <coneGeometry args={[1, 1.4, 7, 2]} />
          </mesh>
          <mesh material={capMat} scale={[p.radius, 0.6, p.radius]} position={[0, 0.25, 0]} rotation={[Math.PI, 0, 0]}>
            <cylinderGeometry args={[1, 1.05, 1, 7]} />
          </mesh>
          {p.kind === 0 && (
            <group position={[0, 0.5, 0]}>
              <mesh position={[0, 1.6, 0]}>
                <cylinderGeometry args={[0.08, 0.12, 3.2, 6]} />
                <meshStandardMaterial color="#1a2238" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0, 3.4, 0]}>
                <icosahedronGeometry args={[0.35, 0]} />
                <meshBasicMaterial ref={i === 0 ? glowMat : undefined} color={[0.6, 1.4, 3]} toneMapped={false} />
              </mesh>
            </group>
          )}
          {p.kind === 1 && (
            <mesh position={[0, 2.6, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
              <torusGeometry args={[p.radius * 0.55, 0.06, 6, 60]} />
              <meshBasicMaterial color={[1.4, 0.7, 2.8]} toneMapped={false} />
            </mesh>
          )}
          {p.kind === 2 && (
            <mesh position={[0, 1.6, 0]} scale={[0.6, 2.2, 0.6]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#1b1440" emissive="#7c5cff" emissiveIntensity={1.6} flatShading />
            </mesh>
          )}
        </group>
      ))}
    </>
  )
}

export function OrbitalArcs() {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    ref.current.children.forEach((c, i) => (c.rotation.z += dt * (0.02 + i * 0.012) * (i % 2 ? -1 : 1)))
  })
  return (
    <group ref={ref}>
      {[
        { r: 66, tilt: [1.25, 0.2, 0], arc: Math.PI * 1.2, color: [0.3, 0.9, 2.4] },
        { r: 82, tilt: [1.45, -0.35, 0.4], arc: Math.PI * 0.8, color: [1.2, 0.6, 2.6] },
        { r: 98, tilt: [1.62, 0.5, -0.2], arc: Math.PI * 0.55, color: [0.5, 1.2, 2.4] },
      ].map((o, i) => (
        <mesh key={i} rotation={o.tilt as [number, number, number]} position={[0, 10, 0]}>
          <torusGeometry args={[o.r, 0.18, 6, 200, o.arc]} />
          <meshBasicMaterial color={o.color as [number, number, number]} toneMapped={false} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Ships flying between the islands                                    */
/* ------------------------------------------------------------------ */

export function Ships() {
  const routes = useMemo(() => {
    const c = Object.values(AREAS).map((a) => new THREE.Vector3(...a.center))
    const lift = (v: THREE.Vector3, y: number) => v.clone().add(new THREE.Vector3(0, y, 0))
    return [
      new THREE.CatmullRomCurve3([lift(c[0], 40), lift(c[1], 30), lift(c[2], 35), lift(c[3], 45)], true),
      new THREE.CatmullRomCurve3([lift(c[0], 25).add(new THREE.Vector3(60, 0, 0)), lift(c[2], 22), lift(c[1], 50), lift(c[3], 30)], true),
      new THREE.CatmullRomCurve3(
        Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2) * 120, 20 + (i % 2) * 20, Math.sin((i / 8) * Math.PI * 2) * 120)),
        true,
      ),
    ]
  }, [])
  const ships = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({ route: i % 3, offset: i / 7 + Math.random() * 0.1, speed: 0.006 + Math.random() * 0.006 })),
    [],
  )
  const refs = useRef<(THREE.Group | null)[]>([])
  const p = useMemo(() => new THREE.Vector3(), [])
  const a = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    ships.forEach((s, i) => {
      const g = refs.current[i]
      if (!g) return
      const u = (s.offset + env.time * s.speed) % 1
      routes[s.route].getPointAt(u, p)
      routes[s.route].getPointAt((u + 0.002) % 1, a)
      g.position.copy(p)
      g.lookAt(a)
    })
  })
  return (
    <>
      {ships.map((_, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.6, 3, 5]} />
            <meshStandardMaterial color="#cfd6ea" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, -0.2]} scale={[2.6, 0.08, 0.9]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#8892b0" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -1.6]}>
            <sphereGeometry args={[0.35, 8, 8]} />
            <meshBasicMaterial color={i % 2 ? [0.5, 1.4, 3.2] : [2.4, 0.8, 3]} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -4]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.25, 5, 6, 1, true]} />
            <meshBasicMaterial color={[0.4, 0.9, 2]} toneMapped={false} transparent opacity={0.35} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}
