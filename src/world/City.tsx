import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { useInteractive } from './interactive'
import { useStore } from '../state/store'
import { INFO } from './config'
import type { World } from './worldgen'

const cityUniforms = { uNight: { value: 0 }, uTime: { value: 0 } }

function makeBuildingMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: '#0d1222', roughness: 0.38, metalness: 0.7 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = cityUniforms.uNight
    shader.uniforms.uTime = cityUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNxWorld;\nvarying float vNxUp;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 nxWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          nxWorld = instanceMatrix * nxWorld;
        #endif
        vNxWorld = (modelMatrix * nxWorld).xyz;
        vNxUp = objectNormal.y;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNxWorld;\nvarying float vNxUp;\nuniform float uNight;\nuniform float uTime;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float nxSide = 1.0 - step(0.6, abs(vNxUp));
        float nxU = (vNxWorld.x + vNxWorld.z) * 1.25;
        float nxV = vNxWorld.y * 0.95;
        vec2 nxCell = floor(vec2(nxU, nxV));
        vec2 nxF = fract(vec2(nxU, nxV));
        float nxWin = step(0.18, nxF.x) * step(nxF.x, 0.82) * step(0.25, nxF.y) * step(nxF.y, 0.78) * nxSide;
        float nxR = fract(sin(dot(nxCell, vec2(12.9898, 78.233))) * 43758.5453);
        float nxR2 = fract(nxR * 17.13);
        float nxLit = step(0.7 - uNight * 0.2, nxR);
        vec3 nxCol = mix(vec3(0.25, 0.7, 1.0), vec3(0.62, 0.42, 1.0), step(0.6, nxR2));
        nxCol = mix(nxCol, vec3(1.0, 0.78, 0.5), step(0.88, nxR2));
        float nxFlick = 0.85 + 0.15 * sin(uTime * (1.0 + nxR2 * 3.0) + nxR * 50.0);
        totalEmissiveRadiance += nxCol * nxWin * nxLit * (0.15 + uNight * 1.45) * nxFlick;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.1, 0.22), nxWin * 0.7);`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `roughnessFactor = mix(roughnessFactor, 0.06, nxWin);
        #include <lights_physical_fragment>`,
      )
  }
  mat.customProgramCacheKey = () => 'nexus-building'
  return mat
}

const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
const HEX = new THREE.CylinderGeometry(0.62, 0.62, 1, 6).translate(0, 0.5, 0)

export function City({ world }: { world: World }) {
  const material = useMemo(makeBuildingMaterial, [])
  const boxes = useMemo(() => world.buildings.filter((b) => !b.hex), [world])
  const hexes = useMemo(() => world.buildings.filter((b) => b.hex), [world])
  const boxRef = useRef<THREE.InstancedMesh>(null)
  const hexRef = useRef<THREE.InstancedMesh>(null)
  const capRef = useRef<THREE.InstancedMesh>(null)
  const beaconMat = useRef<THREE.MeshBasicMaterial>(null)
  const caps = useMemo(() => world.buildings.filter((b) => b.h > 8), [world])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const fill = (mesh: THREE.InstancedMesh | null, list: typeof boxes) => {
      if (!mesh) return
      list.forEach((b, i) => {
        q.setFromAxisAngle(up, b.rot)
        m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d))
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    fill(boxRef.current, boxes)
    fill(hexRef.current, hexes)
    const cap = capRef.current
    if (cap) {
      const c = new THREE.Color()
      caps.forEach((b, i) => {
        q.setFromAxisAngle(up, b.rot)
        m.compose(new THREE.Vector3(b.x, b.y + b.h, b.z), q, new THREE.Vector3(b.w * 1.04, 0.14, b.d * 1.04))
        cap.setMatrixAt(i, m)
        c.set(i % 3 === 0 ? '#a78bfa' : '#4cc9ff').multiplyScalar(2.2)
        cap.setColorAt(i, c)
      })
      cap.instanceMatrix.needsUpdate = true
      if (cap.instanceColor) cap.instanceColor.needsUpdate = true
    }
  }, [boxes, hexes, caps])

  useFrame(() => {
    cityUniforms.uNight.value = 1 - env.day
    cityUniforms.uTime.value = env.time
    if (beaconMat.current) {
      const on = Math.sin(env.time * 3) > 0.6 ? 1 : 0.08
      beaconMat.current.color.setRGB(3 * on, 0.25 * on, 0.4 * on)
    }
  })

  return (
    <group>
      <instancedMesh ref={boxRef} args={[BOX, material, boxes.length]} castShadow receiveShadow />
      <instancedMesh ref={hexRef} args={[HEX, material, hexes.length]} castShadow receiveShadow />
      <instancedMesh ref={capRef} args={[BOX, undefined, caps.length]}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <Beacons positions={world.beacons} materialRef={beaconMat} />
      <Traffic />
      <Monolith position={[9, world.islands.core.heightAt(9, 19), 19]} />
    </group>
  )
}

function Beacons({
  positions,
  materialRef,
}: {
  positions: THREE.Vector3[]
  materialRef: React.RefObject<THREE.MeshBasicMaterial | null>
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    positions.forEach((p, i) => ref.current?.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)))
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true
  }, [positions])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]} frustumCulled={false}>
      <sphereGeometry args={[0.22, 8, 8]} />
      <meshBasicMaterial ref={materialRef} toneMapped={false} />
    </instancedMesh>
  )
}

/** Small glowing hover-cars gliding along the avenues. */
function Traffic() {
  const COUNT = 48
  const ref = useRef<THREE.InstancedMesh>(null)
  const cars = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        axis: i % 2,
        lane: (i % 4 < 2 ? 1 : -1) * 1.1,
        dir: i % 4 < 2 ? 1 : -1,
        offset: Math.random() * 68,
        speed: 6 + Math.random() * 6,
        y: 1.6 + Math.random() * 2.4,
        warm: Math.random() < 0.4,
      })),
    [],
  )
  useLayoutEffect(() => {
    const c = new THREE.Color()
    cars.forEach((car, i) => {
      c.set(car.warm ? '#ffb27a' : '#7fd8ff').multiplyScalar(3)
      ref.current?.setColorAt(i, c)
    })
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [cars])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const s = useMemo(() => new THREE.Vector3(0.22, 0.12, 1.1), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const tmpScale = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    cars.forEach((car, i) => {
      // Each car loops along one avenue segment between the plaza and the city edge.
      const span = 15
      const t = (((car.offset + env.time * car.speed * car.dir) % span) + span) % span
      const side = i % 3 === 0 ? -1 : 1
      const d = side * (11.5 + t)
      if (car.axis === 0) {
        p.set(car.lane, car.y, d)
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, 0)
      } else {
        p.set(d, car.y, car.lane)
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI / 2)
      }
      // fade in/out at the ends of the segment
      const edge = Math.min(t, span - t)
      const k = Math.min(1, edge / 1.5)
      m.compose(p, q, tmpScale.copy(s).multiplyScalar(k))
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[BOX, undefined, COUNT]} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

const screenFrag = /* glsl */ `
  uniform float uTime, uGlitch;
  varying vec2 vUv;
  float h(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec2 uv = vUv;
    float row = floor(uv.y * 40.0);
    uv.x += (h(row + floor(uTime * 20.0)) - 0.5) * uGlitch * 0.3;
    float col = floor(uv.x * 14.0);
    float speed = 0.4 + h(col) * 1.2;
    float y = fract(uv.y + uTime * speed * 0.1 + h(col * 7.0));
    float glyph = step(0.55, h(floor(y * 40.0) + col * 13.0 + floor(uTime * speed * 2.0)));
    float cell = step(0.2, fract(uv.x * 14.0)) * step(0.25, fract(y * 40.0));
    float fade = smoothstep(0.0, 0.6, y);
    vec3 c = mix(vec3(0.15, 0.55, 1.0), vec3(0.6, 0.4, 1.0), uv.y);
    vec3 color = c * glyph * cell * fade * 2.2 + c * 0.06;
    color += vec3(1.0) * uGlitch * step(0.92, h(row + uTime));
    gl_FragColor = vec4(color, 1.0);
  }
`
const screenVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

function Monolith({ position }: { position: [number, number, number] }) {
  const glitch = useRef(0)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: screenVert,
        fragmentShader: screenFrag,
        uniforms: { uTime: { value: 0 }, uGlitch: { value: 0 } },
        toneMapped: false,
      }),
    [],
  )
  useFrame((_, dt) => {
    glitch.current = Math.max(0, glitch.current - dt * 0.7)
    mat.uniforms.uTime.value = env.time
    mat.uniforms.uGlitch.value = glitch.current
  })
  const handlers = useInteractive({
    label: 'Data Monolith',
    onSelect: () => {
      glitch.current = 1.4
      const s = useStore.getState()
      s.sfx('chime')
      s.openInfo('monolith')
      s.focus(INFO.monolith.focus.position, INFO.monolith.focus.target)
    },
  })
  return (
    <group position={position} rotation={[0, 0.5, 0]} {...handlers}>
      <mesh position={[0, 3.6, 0]} castShadow>
        <boxGeometry args={[2.4, 7.2, 0.7]} />
        <meshStandardMaterial color="#05060c" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh position={[0, 3.6, 0.36]} material={mat}>
        <planeGeometry args={[2.05, 6.7]} />
      </mesh>
      <mesh position={[0, 3.6, -0.36]} rotation={[0, Math.PI, 0]} material={mat}>
        <planeGeometry args={[2.05, 6.7]} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[2.2, 2.4, 0.16, 32]} />
        <meshStandardMaterial color="#0b1020" metalness={0.8} roughness={0.3} emissive="#2a6bff" emissiveIntensity={0.4} />
      </mesh>
    </group>
  )
}
