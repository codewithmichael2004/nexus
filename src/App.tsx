import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useStore, type Quality } from './state/store'
import { buildWorld, type World } from './world/worldgen'
import { Experience } from './world/Experience'
import { setThunderHook } from './world/env'
import { audio } from './audio/engine'
import { hasWebGL } from './lib/webgl'
import { FatalScreen, LoadingScreen, WelcomeScreen } from './ui/Screens'
import { Hud } from './ui/Hud'
import { ErrorBoundary, LocationBanner, TeleportFlash, Toasts, Tooltip } from './ui/Overlays'

// Wire the store's sound hook and world events to the audio engine.
useStore.setState({ sfx: (name) => audio.sfx(name) })
setThunderHook(() => setTimeout(() => audio.sfx('thunder'), 200 + Math.random() * 900))
useStore.subscribe((s, prev) => {
  if (s.muted !== prev.muted) audio.setMuted(s.muted)
  if (s.volume !== prev.volume) audio.setVolume(s.volume)
  if (s.isNight !== prev.isNight || s.weather !== prev.weather) audio.setEnvironment({ night: s.isNight, weather: s.weather })
})

// Dev-only handle for automated testing in the browser console.
if (import.meta.env.DEV) (window as unknown as { __nexus: typeof useStore }).__nexus = useStore

const DPR: Record<Quality, [number, number]> = { low: [0.75, 1], medium: [1, 1.5], high: [1, 2] }

export default function App() {
  const [world, setWorld] = useState<World | null>(null)
  const [fatal, setFatal] = useState<{ title: string; detail: string } | null>(null)
  const quality = useStore((s) => s.quality)

  useEffect(() => {
    if (!hasWebGL()) {
      setFatal({
        title: 'WebGL is unavailable',
        detail: 'NEXUS needs a browser with WebGL enabled. Try a recent version of Chrome, Safari, Firefox or Edge, and check hardware acceleration is on.',
      })
      return
    }
    let cancelled = false
    buildWorld((p, label) => !cancelled && useStore.getState().setLoad(p, label))
      .then((w) => !cancelled && setWorld(w))
      .catch((err: unknown) => {
        console.error(err)
        setFatal({ title: 'The world failed to generate', detail: String(err instanceof Error ? err.message : err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (fatal) return <FatalScreen {...fatal} />

  return (
    <>
      <ErrorBoundary
        fallback={(e) => <FatalScreen title="Something went wrong in the 3D scene" detail={e.message || 'Unknown rendering error. Reloading usually fixes it.'} />}
      >
        {world && (
          <Canvas
            className="!fixed inset-0"
            dpr={DPR[quality]}
            shadows="percentage"
            camera={{ fov: 50, near: 0.5, far: 3000, position: [280, 110, 0] }}
            gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
            onCreated={({ gl }) => {
              gl.setClearColor('#04060f')
              const canvas = gl.domElement
              canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault()
                // R3F deliberately releases the context when the canvas unmounts (e.g. hot reload);
                // only a loss on a canvas that is still on the page is a real GPU reset.
                setTimeout(() => {
                  if (!canvas.isConnected) return
                  setFatal({
                    title: 'Graphics context lost',
                    detail: 'Your GPU reset the 3D context (this can happen when memory is low or the device sleeps). Reload to continue — try a lower graphics setting.',
                  })
                }, 300)
              })
            }}
          >
            <Suspense fallback={null}>
              <Experience world={world} />
            </Suspense>
          </Canvas>
        )}
      </ErrorBoundary>
      <Tooltip />
      <LocationBanner />
      <TeleportFlash />
      <Hud />
      <Toasts />
      <WelcomeScreen />
      <LoadingScreen />
    </>
  )
}
