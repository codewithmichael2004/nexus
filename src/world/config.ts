export type Vec3 = [number, number, number]

export type AreaId = 'core' | 'crystal' | 'observatory' | 'gardens'

export interface AreaDef {
  id: AreaId
  name: string
  subtitle: string
  center: Vec3
  /** Camera position and look target when arriving. */
  view: { position: Vec3; target: Vec3 }
  /** How far the orbit target may wander from the centre. */
  roam: number
  maxDistance: number
  accent: string
}

export const AREAS: Record<AreaId, AreaDef> = {
  core: {
    id: 'core',
    name: 'Nexus Prime',
    subtitle: 'The central island · Core district',
    center: [0, 0, 0],
    view: { position: [58, 30, 74], target: [0, 9, 0] },
    roam: 55,
    maxDistance: 230,
    accent: '#4cc9ff',
  },
  crystal: {
    id: 'crystal',
    name: 'Crystal Spire',
    subtitle: 'Resonant shard fields',
    center: [-150, 28, -70],
    view: { position: [-108, 44, -28], target: [-150, 40, -70] },
    roam: 30,
    maxDistance: 140,
    accent: '#a78bfa',
  },
  observatory: {
    id: 'observatory',
    name: 'Sky Observatory',
    subtitle: 'Listening post at the edge of the sky',
    center: [135, 58, -100],
    view: { position: [168, 74, -62], target: [135, 64, -100] },
    roam: 26,
    maxDistance: 140,
    accent: '#60a5fa',
  },
  gardens: {
    id: 'gardens',
    name: 'Verdant Halo',
    subtitle: 'Bioluminescent gardens',
    center: [75, -26, 145],
    view: { position: [118, -6, 186], target: [75, -18, 145] },
    roam: 30,
    maxDistance: 140,
    accent: '#34d399',
  },
}

export const AREA_ORDER: AreaId[] = ['core', 'crystal', 'observatory', 'gardens']

/** Portals: where they stand and where they lead. */
export interface PortalDef {
  id: string
  position: Vec3
  to: AreaId
}

export const PORTALS: PortalDef[] = [
  { id: 'core-crystal', position: [-24, 0, 14], to: 'crystal' },
  { id: 'core-observatory', position: [26, 0, -4], to: 'observatory' },
  { id: 'core-gardens', position: [4, 0, 30], to: 'gardens' },
  { id: 'crystal-core', position: [-137, 0, -58], to: 'core' },
  { id: 'crystal-observatory', position: [-160, 0, -56], to: 'observatory' },
  { id: 'observatory-core', position: [129, 0, -91], to: 'core' },
  { id: 'observatory-gardens', position: [142, 0, -91], to: 'gardens' },
  { id: 'gardens-core', position: [64, 0, 158], to: 'core' },
  { id: 'gardens-crystal', position: [86, 0, 159], to: 'crystal' },
]

export type SecretId =
  | 'overcharge'
  | 'satellite'
  | 'sleeper'
  | 'constellation'
  | 'bloom'
  | 'leviathan'
  | 'wisp'

export interface SecretDef {
  id: SecretId
  name: string
  hint: string
  reveal: string
}

export const SECRETS: SecretDef[] = [
  {
    id: 'overcharge',
    name: 'Overcharge',
    hint: 'The Core answers those who are persistent. Very persistent. Quickly.',
    reveal: 'You pushed the Nexus Core past its limits. It sang in gold.',
  },
  {
    id: 'satellite',
    name: 'The Lost Satellite',
    hint: 'Something small has circled Nexus Prime since before the city was built.',
    reveal: 'A pre-founding relay, still transmitting a single repeating word: home.',
  },
  {
    id: 'sleeper',
    name: 'The Sleeper',
    hint: 'Look beneath your feet. Far beneath.',
    reveal: 'Under the island hangs the seed it grew from, still dreaming.',
  },
  {
    id: 'constellation',
    name: 'The Cartographer',
    hint: 'When the light goes out, a shape appears above the Observatory.',
    reveal: 'The founders drew their map in the stars. You found its heart.',
  },
  {
    id: 'bloom',
    name: 'Crystal Bloom',
    hint: 'Behind the tallest shard, a flower grows where no flower should.',
    reveal: 'A living crystal flower — the only one known in this sky.',
  },
  {
    id: 'leviathan',
    name: 'Sky Leviathan',
    hint: 'Something enormous drifts slowly at the edge of the world.',
    reveal: 'The Leviathan noticed you. It sang back.',
  },
  {
    id: 'wisp',
    name: 'Frost Wisp',
    hint: 'Only when snow falls on the gardens does a small spirit come out to play.',
    reveal: 'The Frost Wisp only appears in snowfall. You were patient.',
  },
]

export type InfoId = 'core' | 'monolith' | 'crystal' | 'observatory' | 'garden' | 'halo'

export interface InfoDef {
  id: InfoId
  kicker: string
  title: string
  body: string
  stats: [string, string][]
  /** Camera focus when opened. */
  focus: { position: Vec3; target: Vec3 }
}

export const INFO: Record<InfoId, InfoDef> = {
  core: {
    id: 'core',
    kicker: 'Structure 01 · Nexus Prime',
    title: 'The Nexus Core',
    body:
      'A suspended lattice of light that holds every island in orbit. Each pulse you trigger ripples through the plaza and out across the sky — the islands drift a few centimetres closer every time.',
    stats: [
      ['Output', '4.2 PW'],
      ['Ring velocity', '3 rev/min'],
      ['Status', 'Stable'],
    ],
    focus: { position: [19, 23, 19], target: [0, 13, 0] },
  },
  monolith: {
    id: 'monolith',
    kicker: 'Archive · Core district',
    title: 'Data Monolith',
    body:
      'Every conversation ever held on Nexus Prime is etched into this slab as moving light. Touching it scrambles the surface for a moment while it remembers you.',
    stats: [
      ['Records', '9.1 × 10¹²'],
      ['Age', '1,204 cycles'],
      ['Access', 'Open'],
    ],
    focus: { position: [12, 6, 30], target: [9, 4, 19] },
  },
  crystal: {
    id: 'crystal',
    kicker: 'Structure 02 · Crystal Spire',
    title: 'The Resonant Spire',
    body:
      'A single crystal grown over a thousand years, tuned to the Core’s frequency. Strike it and every shard on the island chimes in harmony.',
    stats: [
      ['Height', '24 m'],
      ['Resonance', '432 Hz'],
      ['Clarity', '99.7%'],
    ],
    focus: { position: [-128, 46, -46], target: [-150, 40, -70] },
  },
  observatory: {
    id: 'observatory',
    kicker: 'Structure 03 · Sky Observatory',
    title: 'Deep-Field Telescope',
    body:
      'It never stops listening. Click it and it slews to a new target. Astronomers here say the best maps are only visible at night.',
    stats: [
      ['Aperture', '8.4 m'],
      ['Targets logged', '61,280'],
      ['Mode', 'Tracking'],
    ],
    focus: { position: [152, 72, -78], target: [135, 66, -100] },
  },
  garden: {
    id: 'garden',
    kicker: 'Structure 04 · Verdant Halo',
    title: 'The Tree of Light',
    body:
      'The oldest living thing in the sky. It drinks starlight and glows brightest at night. Touch it and it releases a cloud of luminous spores.',
    stats: [
      ['Age', '≈ 3,000 cycles'],
      ['Spores', 'Countless'],
      ['Mood', 'Content'],
    ],
    focus: { position: [96, -6, 168], target: [75, -14, 145] },
  },
  halo: {
    id: 'halo',
    kicker: 'Phenomenon · Verdant Halo',
    title: 'The Halo Ring',
    body:
      'A ring of compressed light orbiting the gardens. It keeps the climate mild — mostly. Click to set it spinning faster.',
    stats: [
      ['Diameter', '46 m'],
      ['Temperature', '21 °C'],
      ['Spin', 'Variable'],
    ],
    focus: { position: [110, 4, 182], target: [75, -6, 145] },
  },
}
