import { AnimatePresence, motion } from 'framer-motion'
import { Volume2, VolumeX } from 'lucide-react'
import { useStore } from '../state/store'
import { audio } from '../audio/engine'

export function LoadingScreen() {
  const phase = useStore((s) => s.phase)
  const progress = useStore((s) => s.loadProgress)
  const label = useStore((s) => s.loadLabel)
  return (
    <AnimatePresence>
      {phase === 'loading' && (
        <motion.div
          key="loader"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 1.2, ease: 'easeInOut' } }}
          role="status"
          aria-live="polite"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse at 50% 60%, rgba(76,90,255,0.18), transparent 60%)' }}
          />
          <div className="relative h-40 w-40">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute inset-0 rounded-full border"
                style={{
                  borderColor: i === 1 ? 'rgba(139,92,246,0.5)' : 'rgba(76,201,255,0.45)',
                  inset: i * 16,
                  borderTopColor: 'transparent',
                  borderLeftColor: i === 2 ? 'transparent' : undefined,
                }}
                animate={{ rotate: i % 2 ? -360 : 360 }}
                transition={{ duration: 3 + i * 1.5, repeat: Infinity, ease: 'linear' }}
              />
            ))}
            <motion.div
              className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-45"
              style={{ background: 'linear-gradient(135deg,#4cc9ff,#8b5cf6)', boxShadow: '0 0 30px #6a7bff' }}
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </div>
          <div className="mt-10 font-display text-sm tracking-[0.6em] text-white/90">NEXUS</div>
          <div className="mt-6 h-px w-64 overflow-hidden bg-white/10">
            <motion.div
              className="h-full"
              style={{ background: 'linear-gradient(90deg,#4cc9ff,#8b5cf6)' }}
              animate={{ width: `${Math.round(progress * 100)}%` }}
              transition={{ ease: 'easeOut', duration: 0.4 }}
            />
          </div>
          <div className="mt-3 flex w-64 justify-between text-[11px] tracking-wider text-haze/70">
            <span>{label}</span>
            <span className="tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function WelcomeScreen() {
  const phase = useStore((s) => s.phase)
  const muted = useStore((s) => s.muted)
  const toggleMuted = useStore((s) => s.toggleMuted)
  const startIntro = useStore((s) => s.startIntro)

  const enter = async () => {
    await audio.start()
    const s = useStore.getState()
    audio.setVolume(s.volume)
    audio.setMuted(s.muted)
    audio.setEnvironment({ night: s.isNight, weather: s.weather })
    audio.sfx('teleport')
    startIntro()
  }

  return (
    <AnimatePresence>
      {phase === 'welcome' && (
        <motion.div
          key="welcome"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 1.4 } }}
          exit={{ opacity: 0, scale: 1.04, filter: 'blur(8px)', transition: { duration: 1 } }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse at center, rgba(4,6,15,0.15) 0%, rgba(4,6,15,0.75) 85%)' }}
          />
          <motion.p
            className="relative mb-5 text-[11px] uppercase tracking-[0.5em] text-electric/80"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.3, duration: 1 } }}
          >
            An interactive world
          </motion.p>
          <motion.h1
            className="text-gradient relative font-display text-6xl font-light tracking-[0.35em] sm:text-8xl"
            style={{ paddingLeft: '0.35em' }}
            initial={{ opacity: 0, letterSpacing: '0.8em' }}
            animate={{ opacity: 1, letterSpacing: '0.35em', transition: { delay: 0.5, duration: 1.8, ease: [0.16, 1, 0.3, 1] } }}
          >
            NEXUS
          </motion.h1>
          <motion.p
            className="relative mt-6 max-w-md text-sm leading-relaxed text-haze/75 sm:text-base"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 1.1, duration: 1 } }}
          >
            Islands adrift between the stars. Seven secrets hidden in the light. Explore, change the sky, and find them all.
          </motion.p>
          <motion.button
            type="button"
            onClick={enter}
            className="enter-btn relative z-0 mt-10 rounded-full px-10 py-4 font-display text-sm tracking-[0.4em] text-white transition-transform hover:scale-[1.04] active:scale-[0.98]"
            style={{ paddingLeft: 'calc(2.5rem + 0.4em)' }}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 1.5, duration: 0.9 } }}
            autoFocus
          >
            ENTER WORLD
          </motion.button>
          <motion.button
            type="button"
            onClick={toggleMuted}
            className="glass-btn relative mt-6 text-xs text-white/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 1.9 } }}
            aria-pressed={!muted}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            Sound {muted ? 'off' : 'on'}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function FatalScreen({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink px-6">
      <div className="glass max-w-md rounded-2xl p-8 text-center">
        <div className="font-display text-xs tracking-[0.5em] text-electric/80">NEXUS</div>
        <h1 className="mt-4 font-display text-2xl text-white">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-haze/75">{detail}</p>
        <button type="button" className="glass-btn active mt-6 px-5" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    </div>
  )
}
