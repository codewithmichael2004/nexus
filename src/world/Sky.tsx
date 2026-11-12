import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import { useStore, type Quality } from '../state/store'
import { useInteractive } from './interactive'

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // pin to far plane
  }
`

const skyFragment = /* glsl */ `
  uniform float uDay, uOvercast, uFog, uFlash, uTime, uAurora, uNebula;
  uniform vec3 uSunDir, uMoonDir, uFogColor;
  varying vec3 vDir;

  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float s = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    vec3 dayTop = vec3(0.015, 0.06, 0.26);
    vec3 dayHor = vec3(0.15, 0.21, 0.62);
    vec3 dayLow = vec3(0.03, 0.05, 0.2);
    vec3 nightTop = vec3(0.0015, 0.002, 0.012);
    vec3 nightHor = vec3(0.020, 0.010, 0.060);
    vec3 nightLow = vec3(0.0, 0.0, 0.004);

    float up = pow(clamp(h, 0.0, 1.0), 0.5);
    float down = smoothstep(0.0, -0.55, h);
    vec3 dayCol = mix(mix(dayHor, dayTop, up), dayLow, down);
    vec3 nightCol = mix(mix(nightHor, nightTop, up), nightLow, down);

    // Night: deep-space nebula in violet and electric blue
    vec3 q = d * 2.2 + vec3(0.0, uTime * 0.004, 0.0);
    float n = fbm(q * uNebula + fbm(q * 1.7) * 1.4);
    float band = exp(-pow((d.y - 0.15 + d.x * 0.35) * 2.4, 2.0));
    vec3 neb = mix(vec3(0.10, 0.03, 0.30), vec3(0.02, 0.18, 0.45), smoothstep(0.35, 0.75, n));
    nightCol += neb * smoothstep(0.38, 0.85, n) * (0.35 + band * 0.9) * 0.55;

    vec3 col = mix(nightCol, dayCol, uDay);

    // Dusk tint when the sun is near the horizon
    float dusk = 1.0 - abs(uDay - 0.5) * 2.0;
    col += vec3(0.55, 0.18, 0.42) * dusk * exp(-abs(h) * 5.0) * 0.55;

    // Sun disc and glow
    float sd = max(dot(d, uSunDir), 0.0);
    float sunVis = smoothstep(-0.1, 0.05, uSunDir.y) * (1.0 - uOvercast * 0.9);
    col += vec3(1.0, 0.86, 0.62) * (smoothstep(0.9993, 0.9997, sd) * 18.0 + pow(sd, 10.0) * 0.45 + pow(sd, 3.0) * 0.08) * sunVis;

    // Moon
    float md = max(dot(d, uMoonDir), 0.0);
    float moonVis = smoothstep(-0.05, 0.08, uMoonDir.y) * (1.0 - uOvercast * 0.8);
    col += vec3(0.75, 0.82, 1.0) * (smoothstep(0.99955, 0.99975, md) * 2.6 + pow(md, 60.0) * 0.12) * moonVis;

    // Aurora reward
    if (uAurora > 0.01) {
      float a = fbm(vec3(d.x * 3.0, uTime * 0.05, d.z * 3.0));
      float curtain = smoothstep(0.12, 0.35, h) * smoothstep(0.75, 0.4, h);
      float ribbons = pow(abs(sin((d.x * 4.0 + d.z * 2.0 + a * 3.0) + uTime * 0.12)), 6.0);
      col += mix(vec3(0.1, 0.9, 0.7), vec3(0.5, 0.3, 1.0), h * 2.0) * ribbons * curtain * uAurora * (0.35 + 0.65 * (1.0 - uDay));
    }

    // Weather
    vec3 grey = mix(vec3(0.018, 0.02, 0.035), vec3(0.30, 0.33, 0.42), uDay);
    col = mix(col, grey, uOvercast * 0.8);
    col = mix(col, uFogColor, uFog * (1.0 - smoothstep(-0.3, 0.6, h)) * 0.95);
    col += vec3(0.55, 0.6, 0.9) * uFlash;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const starVertex = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime, uPixelRatio;
  varying float vTw;
  void main() {
    vTw = 0.6 + 0.4 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 40.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w * 0.99999;
    gl_PointSize = aSize * uPixelRatio;
  }
`
const starFragment = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor * (0.8 + a), a * uOpacity * vTw);
  }
`

const STAR_COUNTS: Record<Quality, number> = { low: 1400, medium: 3000, high: 5500 }

// Constellation centre: above the Observatory as seen from Nexus Prime
const CONST_DIR = new THREE.Vector3(0.62, 0.5, -0.6).normalize()
const CONST_PATTERN: [number, number][] = [
  [0, 0],
  [-0.09, 0.05],
  [-0.16, 0.02],
  [0.08, 0.07],
  [0.15, 0.03],
  [0.03, -0.09],
  [-0.04, -0.17],
  [0.11, -0.15],
]
const CONST_LINES = [
  [0, 1], [1, 2], [0, 3], [3, 4], [0, 5], [5, 6], [5, 7],
]
const CONST_R = 700

export function Sky({ quality }: { quality: Quality }) {
  const group = useRef<THREE.Group>(null)

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uDay: { value: 1 },
          uOvercast: { value: 0 },
          uFog: { value: 0 },
          uFlash: { value: 0 },
          uTime: { value: 0 },
          uAurora: { value: 0 },
          uNebula: { value: 1 },
          uSunDir: { value: env.sunDir },
          uMoonDir: { value: env.moonDir },
          uFogColor: { value: env.fogColor },
        },
      }),
    [],
  )

  const stars = useMemo(() => {
    const count = STAR_COUNTS[quality]
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const seed = new Float32Array(count)
    const v = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
      if (v.lengthSq() > 1 || v.lengthSq() < 0.01) {
        i--
        continue
      }
      v.normalize()
      v.y = Math.abs(v.y) * 0.9 + v.y * 0.1 + 0.02 // mostly above the horizon
      v.normalize().multiplyScalar(850)
      pos.set([v.x, v.y, v.z], i * 3)
      size[i] = Math.random() < 0.04 ? 3.2 + Math.random() * 2 : 1 + Math.random() * 1.8
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [quality])

  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPixelRatio: { value: 1 },
          uColor: { value: new THREE.Color('#dfe7ff') },
        },
      }),
    [],
  )

  useFrame((state) => {
    const cam = state.camera
    group.current?.position.copy(cam.position)
    const u = skyMat.uniforms
    u.uDay.value = env.day
    u.uOvercast.value = env.overcast
    u.uFog.value = env.fog
    u.uFlash.value = env.flash
    u.uTime.value = env.time
    u.uAurora.value = env.aurora
    starMat.uniforms.uTime.value = env.time
    starMat.uniforms.uPixelRatio.value = state.gl.getPixelRatio()
    starMat.uniforms.uOpacity.value = Math.max(0, 1 - env.day * 1.3) * (1 - env.overcast * 0.95) * (1 - env.fog * 0.8)
  })

  return (
    <group ref={group}>
      <mesh material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[900, 48, 32]} />
      </mesh>
      <points geometry={stars} material={starMat} renderOrder={-9} frustumCulled={false} />
      <Constellation />
    </group>
  )
}

function Constellation() {
  const isNight = useStore((s) => s.isNight)
  const discovered = useStore((s) => s.discovered.includes('constellation'))
  const mat = useRef<THREE.ShaderMaterial>(null)
  const lineMat = useRef<THREE.LineBasicMaterial>(null)

  const { points, lines, center } = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3().crossVectors(CONST_DIR, up).normalize()
    const realUp = new THREE.Vector3().crossVectors(right, CONST_DIR).normalize()
    const pts = CONST_PATTERN.map(([x, y]) =>
      CONST_DIR.clone().add(right.clone().multiplyScalar(x)).add(realUp.clone().multiplyScalar(y)).normalize().multiplyScalar(CONST_R),
    )
    const pg = new THREE.BufferGeometry().setFromPoints(pts)
    pg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(pts.map((_, i) => (i === 0 ? 16 : 10))), 1))
    pg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(pts.map((_, i) => i * 0.13)), 1))
    const lp: THREE.Vector3[] = []
    CONST_LINES.forEach(([a, b]) => lp.push(pts[a], pts[b]))
    const lg = new THREE.BufferGeometry().setFromPoints(lp)
    return { points: pg, lines: lg, center: pts[0] }
  }, [])

  useFrame((state) => {
    const night = Math.max(0, 1 - env.day * 1.6) * (1 - env.overcast * 0.9)
    if (mat.current) {
      mat.current.uniforms.uOpacity.value = night
      mat.current.uniforms.uTime.value = env.time
      mat.current.uniforms.uPixelRatio.value = state.gl.getPixelRatio()
    }
    if (lineMat.current) lineMat.current.opacity = night * (discovered ? 0.7 : 0.32 + 0.12 * Math.sin(env.time * 1.5))
  })

  const handlers = useInteractive({
    label: 'A strange star',
    onSelect: () => {
      const s = useStore.getState()
      s.sfx('chime')
      s.discover('constellation')
    },
  })

  return (
    <group>
      <points geometry={points} frustumCulled={false} renderOrder={-8}>
        <shaderMaterial
          ref={mat}
          vertexShader={starVertex}
          fragmentShader={starFragment}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uPixelRatio: { value: 1 },
            uColor: { value: new THREE.Color('#c9b8ff').multiplyScalar(2.2) },
          }}
        />
      </points>
      <lineSegments geometry={lines} frustumCulled={false} renderOrder={-8}>
        <lineBasicMaterial ref={lineMat} color={[0.8, 0.7, 2.2]} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </lineSegments>
      {isNight && (
        <mesh position={center} {...handlers}>
          <sphereGeometry args={[26, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
