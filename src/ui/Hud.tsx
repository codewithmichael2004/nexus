import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  ChevronDown,
  CloudFog,
  CloudRain,
  Gem,
  House,
  Moon,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useStore, type Quality, type Weather } from '../state/store'
import { AREAS, INFO, SECRETS } from '../world/config'

const WEATHERS: { id: Weather; label: string; icon: ReactNode }[] = [
  { id: 'clear', label: 'Sunshine', icon: <Sun size={17} /> },
  { id: 'rain', label: 'Rain', icon: <CloudRain size={17} /> },
  { id: 'fog', label: 'Fog', icon: <CloudFog size={17} /> },
  { id: 'snow', label: 'Snow', icon: <Snowflake size={17} /> },
]

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

export function Hud() {
  const phase = useStore((s) => s.phase)
  const show = phase === 'explore'
  useShortcuts(show)
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="hud"
          className="pointer-events-none fixed inset-0 z-20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 1 } }}
          exit={{ opacity: 0 }}
        >
          <TopBar />
          <ControlDock />
          <InfoPanel />
          <SettingsPanel />
          <DiscoveryPanel />
          <HelpHint />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function useShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const s = useStore.getState()
      switch (e.key.toLowerCase()) {
        case 'n':
          s.toggleNight()
          break
        case '1':
        case '2':
        case '3':
        case '4':
          s.setWeather(WEATHERS[Number(e.key) - 1].id)
          break
        case 'm':
          s.toggleMuted()
          break
        case 'p':
          s.sfx('shutter')
          s.requestScreenshot()
          break
        case 'h':
          s.returnToArea()
          break
        case 'escape':
          s.closeInfo()
          s.setSettingsOpen(false)
          s.setDiscoveriesOpen(false)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}

function TopBar() {
  const area = useStore((s) => s.area)
  const found = useStore((s) => s.discovered.length)
  const discoveriesOpen = useStore((s) => s.discoveriesOpen)
  const setDiscoveriesOpen = useStore((s) => s.setDiscoveriesOpen)
  const a = AREAS[area]
  return (
    <div className="safe-top pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-4 sm:px-6">
      <div className="pointer-events-auto select-none">
        <div className="font-display text-sm font-medium tracking-[0.55em] text-white">NEXUS</div>
        <AnimatePresence mode="wait">
          <motion.div
            key={area}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="mt-1.5 flex items-center gap-2 text-[11px] tracking-wider text-haze/70"
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.accent, boxShadow: `0 0 8px ${a.accent}` }} />
            {a.name}
          </motion.div>
        </AnimatePresence>
      </div>
      <button
        type="button"
        className={`glass glass-btn pointer-events-auto rounded-full px-4 ${discoveriesOpen ? 'active' : ''}`}
        onClick={() => setDiscoveriesOpen(!discoveriesOpen)}
        aria-label={`Discoveries: ${found} of ${SECRETS.length} found`}
      >
        <Gem size={15} className="text-violet-300" />
        <span className="font-display tabular-nums tracking-widest">
          {found}
          <span className="text-white/40"> / {SECRETS.length}</span>
        </span>
      </button>
    </div>
  )
}

function ControlDock() {
  const dockOpen = useStore((s) => s.dockOpen)
  const setDockOpen = useStore((s) => s.setDockOpen)
  const isNight = useStore((s) => s.isNight)
  const toggleNight = useStore((s) => s.toggleNight)
  const weather = useStore((s) => s.weather)
  const setWeather = useStore((s) => s.setWeather)
  const muted = useStore((s) => s.muted)
  const toggleMuted = useStore((s) => s.toggleMuted)
  const settingsOpen = useStore((s) => s.settingsOpen)
  const setSettingsOpen = useStore((s) => s.setSettingsOpen)
  const requestScreenshot = useStore((s) => s.requestScreenshot)
  const area = useStore((s) => s.area)
  const [shot, setShot] = useState(0)

  const capture = () => {
    useStore.getState().sfx('shutter')
    setShot((n) => n + 1)
    requestScreenshot()
  }

  return (
    <>
      <AnimatePresence>
        {shot > 0 && (
          <motion.div
            key={shot}
            className="pointer-events-none fixed inset-0 z-50 bg-white"
            initial={{ opacity: 0.7 }}
            animate={{ opacity: 0, transition: { duration: 0.6 } }}
            onAnimationComplete={() => setShot(0)}
          />
        )}
      </AnimatePresence>
      <div className="safe-bottom pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-3">
        <AnimatePresence mode="wait" initial={false}>
          {dockOpen ? (
            <motion.div
              key="dock"
              className="glass pointer-events-auto flex max-w-[20rem] flex-wrap items-center justify-center gap-1 rounded-2xl p-1.5 sm:max-w-full sm:flex-nowrap"
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              role="toolbar"
              aria-label="World controls"
            >
              <button
                type="button"
                className="glass-btn"
                onClick={toggleNight}
                aria-label={isNight ? 'Switch to day' : 'Switch to night'}
                title={`${isNight ? 'Day' : 'Night'} (N)`}
              >
                <motion.span key={String(isNight)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
                  {isNight ? <Moon size={17} /> : <Sun size={17} />}
                </motion.span>
                <span className="hidden w-9 text-left sm:inline">{isNight ? 'Night' : 'Day'}</span>
              </button>
              <Divider />
              {WEATHERS.map((w, i) => (
                <button
                  key={w.id}
                  type="button"
                  className="glass-btn"
                  aria-pressed={weather === w.id}
                  onClick={() => setWeather(w.id)}
                  title={`${w.label} (${i + 1})`}
                  aria-label={w.label}
                >
                  {w.icon}
                </button>
              ))}
              <Divider />
              <button type="button" className="glass-btn" onClick={toggleMuted} aria-label={muted ? 'Unmute' : 'Mute'} title="Sound (M)">
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <button type="button" className="glass-btn" onClick={capture} aria-label="Take screenshot" title="Screenshot (P)">
                <Camera size={17} />
              </button>
              <button
                type="button"
                className="glass-btn"
                onClick={() => useStore.getState().returnToArea()}
                aria-label={`Recenter on ${AREAS[area].name}`}
                title="Recenter view (H)"
              >
                <House size={17} />
              </button>
              <button
                type="button"
                className="glass-btn"
                aria-pressed={settingsOpen}
                onClick={() => setSettingsOpen(!settingsOpen)}
                aria-label="Settings"
                title="Settings"
              >
                <Settings size={17} />
              </button>
              <Divider />
              <button type="button" className="glass-btn" onClick={() => setDockOpen(false)} aria-label="Collapse controls" title="Hide controls">
                <ChevronDown size={17} />
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="pill"
              type="button"
              className="glass glass-btn pointer-events-auto rounded-full px-4"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              onClick={() => setDockOpen(true)}
              aria-label="Show controls"
            >
              <SlidersHorizontal size={15} />
              <span className="text-xs tracking-widest">CONTROLS</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

const Divider = () => <span className="mx-0.5 hidden h-6 w-px shrink-0 bg-white/10 sm:block" />

function SidePanel({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key={label}
          className="glass pointer-events-auto absolute inset-x-3 bottom-32 max-h-[55vh] overflow-y-auto rounded-2xl p-6 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-20 sm:max-h-[calc(100vh-11rem)] sm:w-[22rem]"
          initial={{ opacity: 0, x: 30, filter: 'blur(6px)' }}
          animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, x: 30, filter: 'blur(6px)' }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          aria-label={label}
          role="dialog"
        >
          <button type="button" className="glass-btn absolute right-3 top-3 h-8 min-w-8 px-0" onClick={onClose} aria-label="Close panel">
            <X size={16} />
          </button>
          {children}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

function InfoPanel() {
  const id = useStore((s) => s.info)
  const close = useStore((s) => s.closeInfo)
  const info = id ? INFO[id] : null
  return (
    <SidePanel open={!!info} onClose={close} label="Information">
      {info && (
        <motion.div key={info.id} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.1 } }}>
          <div className="pr-8 text-[10px] uppercase tracking-[0.3em] text-electric/80">{info.kicker}</div>
          <h2 className="mt-2 font-display text-2xl font-light text-white">{info.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-haze/80">{info.body}</p>
          <dl className="mt-5 grid grid-cols-3 gap-2">
            {info.stats.map(([k, v]) => (
              <div key={k} className="rounded-xl border border-white/8 bg-white/[0.03] p-2.5">
                <dt className="text-[9px] uppercase tracking-widest text-white/45">{k}</dt>
                <dd className="mt-1 font-display text-sm text-white">{v}</dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            className="glass-btn mt-5 w-full border-white/10 text-xs"
            onClick={() => useStore.getState().returnToArea()}
          >
            <RotateCcw size={14} /> Back to overview
          </button>
        </motion.div>
      )}
    </SidePanel>
  )
}

const QUALITIES: { id: Quality; label: string; note: string }[] = [
  { id: 'low', label: 'Low', note: 'No bloom or shadows, fewer particles' },
  { id: 'medium', label: 'Medium', note: 'Bloom, balanced particles' },
  { id: 'high', label: 'High', note: 'Bloom, shadows, MSAA, full density' },
]

function SettingsPanel() {
  const open = useStore((s) => s.settingsOpen)
  const setOpen = useStore((s) => s.setSettingsOpen)
  const quality = useStore((s) => s.quality)
  const setQuality = useStore((s) => s.setQuality)
  const volume = useStore((s) => s.volume)
  const setVolume = useStore((s) => s.setVolume)
  const muted = useStore((s) => s.muted)
  const toggleMuted = useStore((s) => s.toggleMuted)
  const autoRotate = useStore((s) => s.autoRotate)
  const setAutoRotate = useStore((s) => s.setAutoRotate)
  const resetDiscoveries = useStore((s) => s.resetDiscoveries)
  const found = useStore((s) => s.discovered.length)
  const [confirm, setConfirm] = useState(false)

  return (
    <SidePanel open={open} onClose={() => setOpen(false)} label="Settings">
      <h2 className="font-display text-lg font-light tracking-wide text-white">Settings</h2>

      <Section title="Graphics">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/[0.03] p-1">
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              type="button"
              className="glass-btn text-xs"
              aria-pressed={quality === q.id}
              onClick={() => setQuality(q.id)}
            >
              {q.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-white/45">{QUALITIES.find((q) => q.id === quality)?.note}</p>
      </Section>

      <Section title="Sound">
        <div className="flex items-center gap-3">
          <button type="button" className="glass-btn h-9 min-w-9 px-0" onClick={toggleMuted} aria-label={muted ? 'Unmute' : 'Mute'}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="flex-1"
            style={{ ['--fill' as string]: `${volume * 100}%` }}
            aria-label="Volume"
            disabled={muted}
          />
          <span className="w-8 text-right text-xs tabular-nums text-white/60">{Math.round(volume * 100)}</span>
        </div>
      </Section>

      <Section title="Camera">
        <label className="flex cursor-pointer items-center justify-between text-sm text-haze/85">
          Cinematic auto-orbit
          <Toggle checked={autoRotate} onChange={setAutoRotate} label="Cinematic auto-orbit" />
        </label>
      </Section>

      <Section title="Progress">
        <div className="flex items-center justify-between text-sm text-haze/85">
          <span>
            {found} of {SECRETS.length} secrets found
          </span>
          {confirm ? (
            <span className="flex gap-1">
              <button
                type="button"
                className="glass-btn h-8 text-xs text-rose-300"
                onClick={() => {
                  resetDiscoveries()
                  setConfirm(false)
                }}
              >
                Reset
              </button>
              <button type="button" className="glass-btn h-8 text-xs" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </span>
          ) : (
            <button type="button" className="glass-btn h-8 text-xs" onClick={() => setConfirm(true)} disabled={found === 0}>
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>
      </Section>

      <Section title="Shortcuts">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-white/50">
          <li>N — day / night</li>
          <li>1–4 — weather</li>
          <li>M — mute</li>
          <li>P — screenshot</li>
          <li>H — recenter</li>
          <li>Esc — close panels</li>
        </ul>
      </Section>
    </SidePanel>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-[10px] uppercase tracking-[0.3em] text-white/45">{title}</h3>
      {children}
    </section>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full border transition-colors ${checked ? 'border-electric/50 bg-electric/30' : 'border-white/15 bg-white/5'}`}
    >
      <motion.span
        className="absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow"
        style={{ width: 18, height: 18 }}
        animate={{ left: checked ? 22 : 3 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      />
    </button>
  )
}

function DiscoveryPanel() {
  const open = useStore((s) => s.discoveriesOpen)
  const setOpen = useStore((s) => s.setDiscoveriesOpen)
  const discovered = useStore((s) => s.discovered)
  return (
    <SidePanel open={open} onClose={() => setOpen(false)} label="Discoveries">
      <h2 className="font-display text-lg font-light tracking-wide text-white">Discoveries</h2>
      <p className="mt-1 text-xs text-white/50">
        {discovered.length === SECRETS.length
          ? 'Every secret found. Look to the sky.'
          : 'Seven secrets are hidden across NEXUS. Hints are below.'}
      </p>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: 'linear-gradient(90deg,#4cc9ff,#8b5cf6)' }}
          animate={{ width: `${(discovered.length / SECRETS.length) * 100}%` }}
        />
      </div>
      <ul className="mt-4 space-y-2">
        {SECRETS.map((s) => {
          const got = discovered.includes(s.id)
          return (
            <li key={s.id} className={`rounded-xl border p-3 ${got ? 'border-violet-400/30 bg-violet-500/10' : 'border-white/8 bg-white/[0.02]'}`}>
              <div className="flex items-center gap-2">
                <Gem size={13} className={got ? 'text-violet-300' : 'text-white/25'} />
                <span className={`font-display text-sm ${got ? 'text-white' : 'text-white/40'}`}>{got ? s.name : 'Undiscovered'}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/50">{got ? s.reveal : s.hint}</p>
            </li>
          )
        })}
      </ul>
    </SidePanel>
  )
}

function HelpHint() {
  const [visible, setVisible] = useState(true)
  const touch = useRef(isTouch()).current
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 9000)
    return () => clearTimeout(t)
  }, [])
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="pointer-events-auto absolute inset-x-0 bottom-36 flex justify-center px-4 sm:bottom-24"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.6 } }}
          exit={{ opacity: 0 }}
          onClick={() => setVisible(false)}
        >
          <div className="glass rounded-full px-5 py-2.5 text-center text-[11px] tracking-wide text-haze/80">
            {touch
              ? 'Drag to orbit · Pinch to zoom · Two-finger drag to pan · Tap glowing objects'
              : 'Drag to orbit · Scroll to zoom · Right-drag to pan · Click glowing objects and portals'}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
