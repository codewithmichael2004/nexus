import * as THREE from 'three'

const crystalVert = /* glsl */ `
  varying vec3 vViewPos;
  void main() {
    vec4 p = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    vec4 mv = modelViewMatrix * p;
    vViewPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

const crystalFrag = /* glsl */ `
  uniform float uPower, uGold, uTime;
  uniform vec3 uA, uB;
  varying vec3 vViewPos;
  void main() {
    vec3 n = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
    vec3 v = normalize(-vViewPos);
    float fr = pow(1.0 - abs(dot(n, v)), 1.6);
    float facet = 0.5 + 0.5 * sin(dot(n, vec3(3.1, 5.7, 2.3)) * 3.0 + uTime * 1.5);
    vec3 col = mix(uA, uB, fr * 0.8 + facet * 0.3);
    col = mix(col, vec3(1.0, 0.72, 0.25), uGold);
    col *= (0.45 + fr * 2.4 + facet * 0.35) * uPower;
    gl_FragColor = vec4(col, 1.0);
  }
`

/** Faceted, fresnel-lit glowing crystal. Works on regular and instanced meshes. */
export function makeCrystalMaterial(a: THREE.ColorRepresentation, b: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    vertexShader: crystalVert,
    fragmentShader: crystalFrag,
    uniforms: {
      uPower: { value: 1 },
      uGold: { value: 0 },
      uTime: { value: 0 },
      uA: { value: new THREE.Color(a) },
      uB: { value: new THREE.Color(b) },
    },
    toneMapped: false,
  })
}

const swirlVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const swirlFrag = /* glsl */ `
  uniform float uTime, uPower;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float swirl = sin(a * 5.0 + r * 14.0 - uTime * 3.2) * 0.5 + 0.5;
    float swirl2 = sin(a * 3.0 - r * 9.0 + uTime * 2.1) * 0.5 + 0.5;
    float core = smoothstep(0.9, 0.0, r);
    float rim = smoothstep(0.75, 1.0, r);
    vec3 col = uColor * (swirl * 0.7 + swirl2 * 0.5) * (0.6 + core) + vec3(1.0) * pow(core, 4.0) * 0.8 + uColor * rim * 1.4;
    float alpha = clamp(0.35 + core * 0.5 + rim * 0.4, 0.0, 1.0);
    gl_FragColor = vec4(col * uPower, alpha);
  }
`

export function makePortalMaterial(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    vertexShader: swirlVert,
    fragmentShader: swirlFrag,
    uniforms: { uTime: { value: 0 }, uPower: { value: 1.2 }, uColor: { value: new THREE.Color(color) } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
}

/**
 * Standard material whose per-instance colour also glows. Used for
 * bioluminescent canopies. `uniforms.uGlow` controls the strength.
 */
export function makeGlowInstancedMaterial(params: THREE.MeshStandardMaterialParameters) {
  const uniforms = { uGlow: { value: 1 } }
  const mat = new THREE.MeshStandardMaterial(params)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = uniforms.uGlow
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_INSTANCING_COLOR
          totalEmissiveRadiance += vColor.rgb * uGlow;
        #elif defined(USE_COLOR)
          totalEmissiveRadiance += vColor.rgb * uGlow;
        #endif`,
      )
  }
  mat.customProgramCacheKey = () => 'nexus-glow-instanced'
  return { material: mat, uniforms }
}
