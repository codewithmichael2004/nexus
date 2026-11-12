import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Gem, Info } from 'lucide-react'
import { useStore } from '../state/store'
import { AREAS } from '../world/config'

/** Floating label that follows the cursor while hovering a 3D object. */
export function Tooltip() {
  const hover = useStore((s) => s.hover)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (ref.current) ref.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  return (
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-30">
      <AnimatePresence>
        {hover && (
          <motion.div
            key={hover}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="glass whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-xs tracking-wider text-white"
          >
            {hover}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  const dismiss = useStore((s) => s.dismissToast)
  return (
    <div className="safe-top pointer-events-none fixed inset-x-0 top-14 z-40 flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            type="button"
            key={t.id}
            layout
            onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className={`glass pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 text-left ${
              t.kind === 'secret' ? 'shadow-[0_0_40px_-10px_rgba(139,92,246,0.8)]' : ''
            }`}
          >
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                t.kind === 'secret' ? 'bg-violet-500/25 text-violet-200' : t.kind === 'error' ? 'bg-rose-500/20 text-rose-200' : 'bg-sky-500/20 text-sky-200'
              }`}
            >
              {t.kind === 'secret' ? <Gem size={14} /> : t.kind === 'error' ? <AlertTriangle size={14} /> : <Info size={14} />}
            </span>
            <span>
              <span className="block font-display text-sm text-white">{t.title}</span>
              {t.body && <span className="mt-0.5 block text-xs leading-relaxed text-haze/75">{t.body}</span>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Large area title shown on arrival. */
export function LocationBanner() {
  const area = useStore((s) => s.area)
  const flying = useStore((s) => s.flying)
  const phase = useStore((s) => s.phase)
  const [shown, setShown] = useState<string | null>(null)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (phase !== 'explore' || flying) return
    const key = area
    if (last.current === key) return
    last.current = key
    setShown(key)
    const t = setTimeout(() => setShown(null), 3200)
    return () => clearTimeout(t)
  }, [area, flying, phase])
  const a = shown ? AREAS[shown as keyof typeof AREAS] : null
  return (
    <AnimatePresence>
      {a && (
        <motion.div
          key={a.id}
          className="pointer-events-none fixed inset-x-0 top-[22%] z-10 text-center"
          initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1 } }}
          exit={{ opacity: 0, filter: 'blur(8px)', transition: { duration: 1.2 } }}
        >
          <div className="text-[10px] uppercase tracking-[0.5em]" style={{ color: a.accent }}>
            Arrived
          </div>
          <div className="mt-2 font-display text-3xl font-light tracking-[0.3em] text-white sm:text-5xl" style={{ textShadow: `0 0 40px ${a.accent}` }}>
            {a.name.toUpperCase()}
          </div>
          <div className="mt-2 text-xs tracking-wider text-white/60">{a.subtitle}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function TeleportFlash() {
  const n = useStore((s) => s.teleportFlash)
  const area = useStore((s) => s.flight?.area)
  if (n === 0) return null
  const accent = area ? AREAS[area].accent : '#4cc9ff'
  return (
    <motion.div
      key={n}
      className="pointer-events-none fixed inset-0 z-30"
      style={{ background: `radial-gradient(circle at center, ${accent}cc 0%, ${accent}33 35%, transparent 70%)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 0.9, 0], transition: { duration: 1.6, times: [0, 0.35, 1] } }}
    />
  )
}

interface BoundaryProps {
  fallback: (error: Error) => ReactNode
  children: ReactNode
}
export class ErrorBoundary extends Component<BoundaryProps, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error('NEXUS crashed:', error)
  }
  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children
  }
}
