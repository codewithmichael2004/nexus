import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { env } from './env'
import type { Quality } from '../state/store'

const RAIN: Record<Quality, number> = { low: 2500, medium: 6000, high: 12000 }
const SNOW: Record<Quality, number> = { low: 2000, medium: 4500, high: 9000 }
const MOTES: Record<Quality, number> = { low: 300, medium: 600, high: 1100 }

const BOX = 70
const HEIGHT = 80

const rainVert = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aEnd;
  uniform float uTime;
  uniform vec3 uCenter;
  varying float vEnd;
  void main() {
    float speed = 70.0 + fract(aOffset.y * 13.7) * 30.0;
    vec3 p;
    p.xz = uCenter.xz + mod(aOffset.xz - uCenter.xz + ${BOX.toFixed(1)}, ${(BOX * 2).toFixed(1)}) - ${BOX.toFixed(1)};
    p.y = uCenter.y + mod(aOffset.y - uTime * speed, ${HEIGHT.toFixed(1)}) - ${(HEIGHT / 2).toFixed(1)};
    p += vec3(0.25, 1.9, 0.1) * aEnd;
    vEnd = aEnd;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`
const rainFrag = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vEnd;
  void main() { gl_FragColor = vec4(uColor, uOpacity * mix(0.7, 0.0, vEnd)); }
`

const snowVert = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aSeed;
  uniform float uTime, uPixelRatio, uSize, uFall;
  uniform vec3 uCenter;
  varying float vSeed;
  void main() {
    vSeed = aSeed;
    vec3 o = aOffset;
    o.x += sin(uTime * (0.4 + aSeed) + aSeed * 30.0) * 1.6;
    o.z += cos(uTime * (0.3 + aSeed * 0.7) + aSeed * 20.0) * 1.6;
    vec3 p;
    p.xz = uCenter.xz + mod(o.xz - uCenter.xz + ${BOX.toFixed(1)}, ${(BOX * 2).toFixed(1)}) - ${BOX.toFixed(1)};
    p.y = uCenter.y + mod(o.y - uTime * uFall * (0.6 + aSeed * 0.8), ${HEIGHT.toFixed(1)}) - ${(HEIGHT / 2).toFixed(1)};
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(uSize * (0.6 + aSeed * 0.8) * (60.0 / max(1.0, -mv.z)), 9.0) * uPixelRatio;
  }
`
const snowFrag = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d);
    gl_FragColor = vec4(uColor, a * uOpacity);
  }
`

function useParticleGeometry(count: number, lines: boolean) {
  return useMemo(() => {
    const verts = lines ? count * 2 : count
    const offset = new Float32Array(verts * 3)
    const extra = new Float32Array(verts)
    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 2 - 1) * BOX
      const y = Math.random() * HEIGHT
      const z = (Math.random() * 2 - 1) * BOX
      const s = Math.random()
      if (lines) {
        offset.set([x, y, z, x, y, z], i * 6)
        extra[i * 2] = 0
        extra[i * 2 + 1] = 1
      } else {
        offset.set([x, y, z], i * 3)
        extra[i] = s
      }
    }
    const g = new THREE.BufferGeometry()
    // position is required by three but unused by the shader
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3))
    g.setAttribute('aOffset', new THREE.BufferAttribute(offset, 3))
    g.setAttribute(lines ? 'aEnd' : 'aSeed', new THREE.BufferAttribute(extra, 1))
    return g
  }, [count, lines])
}

export function Weather({ quality }: { quality: Quality }) {
  const rainGeo = useParticleGeometry(RAIN[quality], true)
  const snowGeo = useParticleGeometry(SNOW[quality], false)
  const moteGeo = useParticleGeometry(MOTES[quality], false)

  const rainMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: rainVert,
        fragmentShader: rainFrag,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#b9c8ff') } },
      }),
    [],
  )
  const snowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: snowVert,
        fragmentShader: snowFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uCenter: { value: new THREE.Vector3() },
          uOpacity: { value: 0 },
          uPixelRatio: { value: 1 },
          uSize: { value: 5 },
          uFall: { value: 4 },
          uColor: { value: new THREE.Color('#f4f7ff') },
        },
      }),
    [],
  )
  // Sunshine: slow golden motes drifting in the light
  const moteMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: snowVert,
        fragmentShader: snowFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uCenter: { value: new THREE.Vector3() },
          uOpacity: { value: 0 },
          uPixelRatio: { value: 1 },
          uSize: { value: 2.6 },
          uFall: { value: -0.6 },
          uColor: { value: new THREE.Color('#ffe2a8') },
        },
        toneMapped: false,
      }),
    [],
  )

  useFrame((state) => {
    const c = state.camera.position
    const pr = state.gl.getPixelRatio()
    for (const m of [rainMat, snowMat, moteMat]) {
      m.uniforms.uTime.value = env.time
      ;(m.uniforms.uCenter.value as THREE.Vector3).copy(c)
      if (m.uniforms.uPixelRatio) m.uniforms.uPixelRatio.value = pr
    }
    rainMat.uniforms.uOpacity.value = env.rain * (0.35 + env.day * 0.25)
    rainMat.uniforms.uColor.value.setRGB(0.55 + env.flash, 0.6 + env.flash, 0.8 + env.flash)
    snowMat.uniforms.uOpacity.value = env.snow * (0.55 + env.day * 0.4)
    moteMat.uniforms.uOpacity.value = env.clear * env.day * 0.55
    // skip draw calls entirely when a layer is invisible
    for (const m of [rainMat, snowMat, moteMat]) m.visible = m.uniforms.uOpacity.value > 0.004
  })

  return (
    <>
      <lineSegments geometry={rainGeo} material={rainMat} frustumCulled={false} />
      <points geometry={snowGeo} material={snowMat} frustumCulled={false} />
      <points geometry={moteGeo} material={moteMat} frustumCulled={false} />
    </>
  )
}
