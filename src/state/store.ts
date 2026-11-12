import { create } from 'zustand'
import { AREAS, SECRETS, type AreaId, type InfoId, type SecretId, type Vec3 } from '../world/config'
import { storage } from '../lib/storage'
import type { SfxName } from '../audio/engine'

export type Phase = 'loading' | 'welcome' | 'intro' | 'explore'
export type Weather = 'clear' | 'rain' | 'fog' | 'snow'
export type Quality = 'low' | 'medium' | 'high'

export interface Flight {
  id: number
  position: Vec3
  target: Vec3
  duration: number
  /** Height of the arc the camera travels along. */
  arc: number
  /** Area the user will be in on arrival (teleports and intro). */
  area?: AreaId
  kind: 'intro' | 'teleport' | 'focus'
}

export interface Toast {
  id: number
  title: string
  body?: string
  kind: 'secret' | 'info' | 'error'
}


interface State {
  phase: Phase
  loadProgress: number
  loadLabel: string
  isNight: boolean
  weather: Weather
  quality: Quality
  muted: boolean
  volume: number
  autoRotate: boolean
  area: AreaId
  flight: Flight | null
  flying: boolean
  discovered: SecretId[]
  info: InfoId | null
  dockOpen: boolean
  settingsOpen: boolean
  discoveriesOpen: boolean
  toasts: Toast[]
  hover: string | null
  screenshotRequest: number
  teleportFlash: number
  allFound: boolean

  setLoad: (progress: number, label: string) => void
  setPhase: (phase: Phase) => void
  toggleNight: () => void
  setWeather: (w: Weather) => void
  setQuality: (q: Quality) => void
  toggleMuted: () => void
  setVolume: (v: number) => void
  setAutoRotate: (v: boolean) => void
  startIntro: () => void
  teleport: (to: AreaId) => void
  focus: (position: Vec3, target: Vec3) => void
  returnToArea: () => void
  endFlight: () => void
  discover: (id: SecretId) => void
  resetDiscoveries: () => void
  openInfo: (id: InfoId) => void
  closeInfo: () => void
  setDockOpen: (v: boolean) => void
  setSettingsOpen: (v: boolean) => void
  setDiscoveriesOpen: (v: boolean) => void
  pushToast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
  setHover: (label: string | null) => void
  requestScreenshot: () => void
  /** Wired up by the audio engine once it exists. */
  sfx: (name: SfxName) => void
}

function defaultQuality(): Quality {
  if (typeof window === 'undefined') return 'medium'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency ?? 4
  if (coarse) return cores >= 8 ? 'medium' : 'low'
  return cores >= 8 ? 'high' : 'medium'
}

const savedQuality = storage.get<Quality>('quality')
const savedDiscovered = (storage.get<SecretId[]>('discovered') ?? []).filter((id) =>
  SECRETS.some((s) => s.id === id),
)

let flightId = 0
let toastId = 0

export const useStore = create<State>((set, get) => ({
  phase: 'loading',
  loadProgress: 0,
  loadLabel: 'Initialising',
  isNight: false,
  weather: 'clear',
  quality: savedQuality && ['low', 'medium', 'high'].includes(savedQuality) ? savedQuality : defaultQuality(),
  muted: storage.get<boolean>('muted') ?? false,
  volume: storage.get<number>('volume') ?? 0.7,
  autoRotate: false,
  area: 'core',
  flight: null,
  flying: false,
  discovered: savedDiscovered,
  info: null,
  dockOpen: true,
  settingsOpen: false,
  discoveriesOpen: false,
  toasts: [],
  hover: null,
  screenshotRequest: 0,
  teleportFlash: 0,
  allFound: savedDiscovered.length === SECRETS.length,

  setLoad: (loadProgress, loadLabel) => set({ loadProgress, loadLabel }),
  setPhase: (phase) => set({ phase }),
  toggleNight: () => {
    get().sfx('toggle')
    set((s) => ({ isNight: !s.isNight }))
  },
  setWeather: (weather) => {
    if (weather === get().weather) return
    get().sfx('toggle')
    set({ weather })
  },
  setQuality: (quality) => {
    storage.set('quality', quality)
    set({ quality })
  },
  toggleMuted: () => {
    const muted = !get().muted
    storage.set('muted', muted)
    set({ muted })
  },
  setVolume: (volume) => {
    storage.set('volume', volume)
    set({ volume })
  },
  setAutoRotate: (autoRotate) => set({ autoRotate }),

  startIntro: () => {
    const a = AREAS.core
    set({
      phase: 'intro',
      flying: true,
      flight: { id: ++flightId, position: a.view.position, target: a.view.target, duration: 6.5, arc: 40, area: 'core', kind: 'intro' },
    })
  },
  teleport: (to) => {
    const s = get()
    if (s.flying) return
    const a = AREAS[to]
    s.sfx('teleport')
    set({
      info: null,
      flying: true,
      teleportFlash: s.teleportFlash + 1,
      flight: { id: ++flightId, position: a.view.position, target: a.view.target, duration: 3.2, arc: 55, area: to, kind: 'teleport' },
    })
  },
  focus: (position, target) => {
    if (get().flying) return
    set({ flying: true, flight: { id: ++flightId, position, target, duration: 1.8, arc: 4, kind: 'focus' } })
  },
  returnToArea: () => {
    const s = get()
    if (s.flying) return
    const a = AREAS[s.area]
    set({ info: null, flying: true, flight: { id: ++flightId, position: a.view.position, target: a.view.target, duration: 1.8, arc: 6, kind: 'focus' } })
  },
  endFlight: () => {
    const f = get().flight
    set((s) => ({
      flying: false,
      area: f?.area ?? s.area,
      phase: f?.kind === 'intro' ? 'explore' : s.phase,
    }))
  },

  discover: (id) => {
    const s = get()
    if (s.discovered.includes(id)) return
    const discovered = [...s.discovered, id]
    storage.set('discovered', discovered)
    const def = SECRETS.find((x) => x.id === id)!
    s.sfx('discovery')
    const allFound = discovered.length === SECRETS.length
    set({ discovered, allFound })
    get().pushToast({ kind: 'secret', title: `Secret found · ${def.name}`, body: def.reveal })
    if (allFound) {
      setTimeout(() => {
        get().pushToast({
          kind: 'secret',
          title: 'Every secret uncovered',
          body: 'The sky remembers you. Look up — an aurora now crowns NEXUS.',
        })
      }, 2200)
    }
  },
  resetDiscoveries: () => {
    storage.set('discovered', [])
    set({ discovered: [], allFound: false })
  },

  openInfo: (info) => set({ info, settingsOpen: false, discoveriesOpen: false }),
  closeInfo: () => set({ info: null }),
  setDockOpen: (dockOpen) => set({ dockOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen, discoveriesOpen: false, info: settingsOpen ? null : get().info }),
  setDiscoveriesOpen: (discoveriesOpen) =>
    set({ discoveriesOpen, settingsOpen: false, info: discoveriesOpen ? null : get().info }),
  pushToast: (t) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }))
    setTimeout(() => get().dismissToast(id), t.kind === 'secret' ? 6500 : 4000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setHover: (hover) => {
    if (get().hover !== hover) set({ hover })
  },
  requestScreenshot: () => set((s) => ({ screenshotRequest: s.screenshotRequest + 1 })),
  sfx: () => {},
}))
