import * as THREE from 'three'
import { AREAS, type AreaId } from './config'
import { fbm, mulberry32, noise2, ridged, smoothstep } from './noise'

/**
 * Procedural world generation. Everything here is pure geometry/texture
 * generation with no network assets. It runs once, in stages, behind the
 * loading screen so the progress bar reflects real work.
 */

interface Palette {
  low: string
  mid: string
  rock: string
  peak: string
  underA: string
  underB: string
}

interface IslandSpec {
  id: AreaId
  radius: number
  depth: number
  seed: number
  rings: number
  segments: number
  palette: Palette
  height: (x: number, z: number, r: number) => number
  peakLine: number
}

export interface Island {
  id: AreaId
  center: THREE.Vector3
  radius: number
  depth: number
  geometry: THREE.BufferGeometry
  rim: THREE.TubeGeometry
  /** Terrain height in local space (0 = island datum). */
  heightAt: (x: number, z: number) => number
  hanging: { position: THREE.Vector3; scale: number; rot: number }[]
}

export interface Building {
  x: number
  z: number
  y: number
  w: number
  d: number
  h: number
  hex: boolean
  rot: number
}

export interface World {
  islands: Record<AreaId, Island>
  buildings: Building[]
  beacons: THREE.Vector3[]
  trees: { x: number; z: number; y: number; s: number; hue: number }[]
  shards: { x: number; z: number; y: number; h: number; tilt: number; rot: number }[]
  platforms: { position: THREE.Vector3; radius: number; phase: number; kind: number }[]
  cloudTexture: THREE.CanvasTexture
  glowTexture: THREE.CanvasTexture
}

const SPECS: IslandSpec[] = [
  {
    id: 'core',
    radius: 46,
    depth: 58,
    seed: 11,
    rings: 64,
    segments: 128,
    peakLine: 16,
    palette: {
      low: '#1b3446',
      mid: '#2a5560',
      rock: '#3b4166',
      peak: '#e6edff',
      underA: '#151427',
      underB: '#2c2950',
    },
    height: (x, z, r) => {
      // Flat plaza and city in the centre/front, mountain range across the back.
      const nz = z / r
      const back = smoothstep(-0.18, -0.62, nz)
      const sides = smoothstep(0.55, 0.9, Math.abs(x / r)) * smoothstep(0.3, -0.2, nz)
      const mountainMask = Math.max(back, sides * 0.55)
      const m = ridged(x * 0.045 + 3.1, z * 0.045 - 1.7, 11, 5)
      const mountains = Math.pow(m, 1.6) * 34 * mountainMask
      const gentle = fbm(x * 0.06, z * 0.06, 5, 3) * 0.6 * smoothstep(12, 30, Math.hypot(x, z))
      return mountains + gentle
    },
  },
  {
    id: 'crystal',
    radius: 21,
    depth: 34,
    seed: 23,
    rings: 36,
    segments: 80,
    peakLine: 8,
    palette: {
      low: '#2a2452',
      mid: '#3d3270',
      rock: '#4f4386',
      peak: '#cbbcff',
      underA: '#140f2a',
      underB: '#2d2258',
    },
    height: (x, z, r) => {
      const d = Math.hypot(x, z) / r
      const hills = ridged(x * 0.09, z * 0.09, 23, 4) * 9 * smoothstep(0.32, 0.75, d)
      return hills + fbm(x * 0.1, z * 0.1, 3, 3) * 0.6
    },
  },
  {
    id: 'observatory',
    radius: 16,
    depth: 28,
    seed: 37,
    rings: 30,
    segments: 72,
    peakLine: 7,
    palette: {
      low: '#223352',
      mid: '#2f4570',
      rock: '#465886',
      peak: '#d8e2ff',
      underA: '#10162b',
      underB: '#26355c',
    },
    height: (x, z, r) => {
      const d = Math.hypot(x, z) / r
      return ridged(x * 0.12, z * 0.12, 37, 4) * 6 * smoothstep(0.55, 0.85, d) + fbm(x * 0.1, z * 0.1, 9, 2) * 0.35
    },
  },
  {
    id: 'gardens',
    radius: 22,
    depth: 32,
    seed: 51,
    rings: 36,
    segments: 84,
    peakLine: 99,
    palette: {
      low: '#173f37',
      mid: '#256b4d',
      rock: '#3c5e58',
      peak: '#9ff0c8',
      underA: '#0e1a22',
      underB: '#1e3a40',
    },
    height: (x, z, r) => {
      const d = Math.hypot(x, z) / r
      return (fbm(x * 0.07, z * 0.07, 51, 4) * 0.5 + 0.5) * 4.5 * smoothstep(0.25, 0.7, d)
    },
  },
]

const col = (hex: string) => new THREE.Color(hex)

function buildIsland(spec: IslandSpec): Island {
  const { radius: R, rings, segments: S, depth, seed } = spec
  const rand = mulberry32(seed)
  const edgeR = (theta: number) =>
    R * (1 + 0.07 * noise2(Math.cos(theta) * 2.2 + seed, Math.sin(theta) * 2.2, seed) + 0.03 * noise2(theta * 6, 0, seed + 3))

  const heightAt = (x: number, z: number) => {
    const theta = Math.atan2(z, x)
    const t = Math.hypot(x, z) / edgeR(theta)
    const base = spec.height(x, z, R)
    return base * smoothstep(1.02, 0.8, t) - smoothstep(0.9, 1.0, t) * 1.2
  }

  const positions: number[] = []
  const indices: number[] = []

  // ---- Top surface (polar grid) ----
  positions.push(0, heightAt(0, 0), 0)
  for (let i = 1; i <= rings; i++) {
    const t = i / rings
    for (let j = 0; j < S; j++) {
      const theta = (j / S) * Math.PI * 2
      const r = edgeR(theta) * t
      const x = Math.cos(theta) * r
      const z = Math.sin(theta) * r
      positions.push(x, heightAt(x, z), z)
    }
  }
  const ringStart = (i: number) => 1 + (i - 1) * S
  for (let j = 0; j < S; j++) {
    const a = ringStart(1) + j
    const b = ringStart(1) + ((j + 1) % S)
    indices.push(0, b, a)
  }
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < S; j++) {
      const a0 = ringStart(i) + j
      const a1 = ringStart(i) + ((j + 1) % S)
      const b0 = ringStart(i + 1) + j
      const b1 = ringStart(i + 1) + ((j + 1) % S)
      indices.push(a0, b1, b0, a0, a1, b1)
    }
  }
  const topVertexCount = positions.length / 3

  // ---- Underside (jagged inverted cone) ----
  const K = 16
  const rimRow = ringStart(rings)
  const rowStart: number[] = [rimRow]
  for (let k = 1; k <= K; k++) {
    const s = k / K
    rowStart.push(positions.length / 3)
    for (let j = 0; j < S; j++) {
      const theta = (j / S) * Math.PI * 2
      const jag = 1 + 0.22 * fbm(theta * 2.5 + seed, s * 3.5, seed + 7, 4) + 0.1 * noise2(theta * 14, s * 9, seed + 9)
      const r = edgeR(theta) * Math.pow(1 - s, 1.15) * jag * (1 - 0.05 * s)
      const y = -depth * Math.pow(s, 1.05) - 1.2 + noise2(theta * 9, s * 6, seed + 13) * 1.8 * (1 - s)
      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r)
    }
  }
  const tip = positions.length / 3
  positions.push((rand() - 0.5) * 2, -depth - 4, (rand() - 0.5) * 2)
  for (let k = 0; k < K; k++) {
    for (let j = 0; j < S; j++) {
      const u0 = rowStart[k] + j
      const u1 = rowStart[k] + ((j + 1) % S)
      const l0 = rowStart[k + 1] + j
      const l1 = rowStart[k + 1] + ((j + 1) % S)
      indices.push(u0, l1, l0, u0, u1, l1)
    }
  }
  for (let j = 0; j < S; j++) {
    indices.push(rowStart[K] + j, rowStart[K] + ((j + 1) % S), tip)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  // ---- Vertex colours ----
  const p = spec.palette
  const cLow = col(p.low)
  const cMid = col(p.mid)
  const cRock = col(p.rock)
  const cPeak = col(p.peak)
  const cUA = col(p.underA)
  const cUB = col(p.underB)
  const normals = geometry.getAttribute('normal') as THREE.BufferAttribute
  const colors = new Float32Array(positions.length)
  const c = new THREE.Color()
  for (let v = 0; v < positions.length / 3; v++) {
    const x = positions[v * 3]
    const y = positions[v * 3 + 1]
    const z = positions[v * 3 + 2]
    if (v < topVertexCount) {
      const ny = normals.getY(v)
      const n = fbm(x * 0.15, z * 0.15, seed + 2, 3) * 0.5 + 0.5
      c.copy(cLow).lerp(cMid, n * 0.8)
      c.lerp(cRock, smoothstep(0.92, 0.62, ny))
      c.lerp(cRock, smoothstep(spec.peakLine * 0.35, spec.peakLine * 0.8, y) * 0.8)
      c.lerp(cPeak, smoothstep(spec.peakLine, spec.peakLine + 6, y + n * 3) * smoothstep(0.45, 0.75, ny))
    } else {
      const band = 0.5 + 0.5 * Math.sin(y * 0.55 + fbm(x * 0.1, z * 0.1, seed, 2) * 3)
      c.copy(cUA).lerp(cUB, band * 0.85)
      // lighter soil just under the rim
      c.lerp(cMid, smoothstep(-6, -1, y) * 0.5)
    }
    colors[v * 3] = c.r
    colors[v * 3 + 1] = c.g
    colors[v * 3 + 2] = c.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()

  // ---- Glowing rim ----
  const rimPts: THREE.Vector3[] = []
  for (let j = 0; j < S; j++) {
    const theta = (j / S) * Math.PI * 2
    const r = edgeR(theta) * 0.995
    rimPts.push(new THREE.Vector3(Math.cos(theta) * r, heightAt(Math.cos(theta) * r * 0.99, Math.sin(theta) * r * 0.99) - 0.4, Math.sin(theta) * r))
  }
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), S * 2, R > 30 ? 0.16 : 0.11, 6, true)

  // ---- Crystals hanging from the underside ----
  const hanging: Island['hanging'] = []
  const hangCount = Math.round(R * 0.9)
  for (let h = 0; h < hangCount; h++) {
    const theta = rand() * Math.PI * 2
    const s = 0.12 + rand() * 0.7
    const r = edgeR(theta) * Math.pow(1 - s, 1.15) * 0.82
    hanging.push({
      position: new THREE.Vector3(Math.cos(theta) * r, -depth * s - 1, Math.sin(theta) * r),
      scale: 0.6 + rand() * 1.8 * (1 - s * 0.5),
      rot: rand() * Math.PI,
    })
  }

  return {
    id: spec.id,
    center: new THREE.Vector3(...AREAS[spec.id].center),
    radius: R,
    depth,
    geometry,
    rim,
    heightAt,
    hanging,
  }
}

function buildCity(core: Island) {
  const rand = mulberry32(901)
  const buildings: Building[] = []
  const beacons: THREE.Vector3[] = []
  const step = 4.3
  const keepClear = [
    [-24, 14, 7],
    [26, -4, 7],
    [4, 30, 7],
    [9, 19, 4.5], // monolith
  ]
  for (let gx = -9; gx <= 9; gx++) {
    for (let gz = -9; gz <= 9; gz++) {
      const x = gx * step + (rand() - 0.5) * 0.8
      const z = gz * step + (rand() - 0.5) * 0.8
      const d = Math.hypot(x, z)
      if (d < 14.5 || d > 35) continue
      if (Math.abs(x) < 2.6 || Math.abs(z) < 2.6) continue // avenues
      if (Math.abs(x - z) < 2.4) continue // diagonal boulevard
      if (keepClear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue
      const ground = core.heightAt(x, z)
      if (ground > 1.3 || ground < -0.6) continue
      // check slope roughly flat
      if (Math.abs(core.heightAt(x + 1.5, z) - ground) > 0.5 || Math.abs(core.heightAt(x, z + 1.5) - ground) > 0.5) continue
      if (rand() < 0.3) continue
      const nearCore = 1 - smoothstep(13, 34, d)
      const h = 2 + Math.pow(rand(), 2.4) * 15 * (0.45 + (1 - nearCore) * 0.55) + (d > 22 ? Math.pow(rand(), 3) * 8 : 0)
      const w = 2 + rand() * 1.4
      const b: Building = {
        x,
        z,
        y: ground - 0.3,
        w,
        d: 2 + rand() * 1.4,
        h,
        hex: rand() < 0.25,
        rot: rand() < 0.5 ? 0 : (Math.floor(rand() * 4) * Math.PI) / 8,
      }
      buildings.push(b)
      if (h > 9) beacons.push(new THREE.Vector3(x, b.y + h + 0.6, z))
    }
  }
  return { buildings, beacons }
}

function buildTrees(gardens: Island) {
  const rand = mulberry32(77)
  const trees: World['trees'] = []
  let attempts = 0
  while (trees.length < 34 && attempts++ < 600) {
    const a = rand() * Math.PI * 2
    const r = 5 + rand() * 13
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue
    if (Math.hypot(x - -11, z - 13) < 4 || Math.hypot(x - 11, z - 14) < 4) continue // portals
    trees.push({ x, z, y: gardens.heightAt(x, z), s: 0.7 + rand() * 0.8, hue: rand() })
  }
  return trees
}

function buildShards(crystal: Island) {
  const rand = mulberry32(55)
  const shards: World['shards'] = []
  let attempts = 0
  while (shards.length < 28 && attempts++ < 600) {
    const a = rand() * Math.PI * 2
    const r = 5 + rand() * 13
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (Math.hypot(x - 13, z - 12) < 4 || Math.hypot(x - -10, z - 14) < 4) continue
    shards.push({ x, z, y: crystal.heightAt(x, z), h: 1.5 + rand() * 6, tilt: (rand() - 0.5) * 0.7, rot: rand() * Math.PI * 2 })
  }
  return shards
}

function buildPlatforms() {
  const rand = mulberry32(303)
  const platforms: World['platforms'] = []
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.3
    const r = 62 + rand() * 40
    platforms.push({
      position: new THREE.Vector3(Math.cos(a) * r, -10 + rand() * 38, Math.sin(a) * r),
      radius: 2.5 + rand() * 4,
      phase: rand() * Math.PI * 2,
      kind: Math.floor(rand() * 3),
    })
  }
  return platforms
}

function makeCloudTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  const rand = mulberry32(5)
  for (let i = 0; i < 26; i++) {
    const x = size * (0.25 + rand() * 0.5)
    const y = size * (0.3 + rand() * 0.4)
    const r = size * (0.12 + rand() * 0.2)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(255,255,255,0.32)')
    g.addColorStop(0.6, 'rgba(255,255,255,0.1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeGlowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

let cached: World | null = null
export const getWorld = () => {
  if (!cached) throw new Error('World not generated yet')
  return cached
}

const frame = () => new Promise<void>((r) => setTimeout(r, 16))

export async function buildWorld(onProgress: (p: number, label: string) => void): Promise<World> {
  if (cached) return cached
  const islands = {} as Record<AreaId, Island>
  const labels: Record<AreaId, string> = {
    core: 'Raising Nexus Prime',
    crystal: 'Growing the Crystal Spire',
    observatory: 'Assembling the Observatory',
    gardens: 'Seeding Verdant Halo',
  }
  let p = 0.04
  for (const spec of SPECS) {
    onProgress(p, labels[spec.id])
    await frame()
    islands[spec.id] = buildIsland(spec)
    p += 0.14
  }
  onProgress(p, 'Constructing the city')
  await frame()
  const { buildings, beacons } = buildCity(islands.core)
  const trees = buildTrees(islands.gardens)
  const shards = buildShards(islands.crystal)
  const platforms = buildPlatforms()
  p += 0.08
  onProgress(p, 'Weaving clouds and light')
  await frame()
  const cloudTexture = makeCloudTexture()
  const glowTexture = makeGlowTexture()
  cached = { islands, buildings, beacons, trees, shards, platforms, cloudTexture, glowTexture }
  onProgress(0.72, 'Compiling shaders')
  return cached
}
