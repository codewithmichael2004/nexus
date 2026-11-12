import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { AREAS } from './config'
import { useStore } from '../state/store'

/** Widen the lens on portrait screens so the islands still fit. */
const baseFov = (aspect: number) => (aspect >= 1 ? 50 : Math.min(72, 50 + (1 - aspect) * 40))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

interface Tween {
  fromP: THREE.Vector3
  fromT: THREE.Vector3
  toP: THREE.Vector3
  toT: THREE.Vector3
  start: number
  duration: number
  arc: number
  fovKick: number
}

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const phase = useStore((s) => s.phase)
  const flight = useStore((s) => s.flight)
  const flying = useStore((s) => s.flying)
  const area = useStore((s) => s.area)
  const autoRotate = useStore((s) => s.autoRotate)
  const tween = useRef<Tween | null>(null)
  const clock = useThree((s) => s.clock)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const tmp = useRef({ p: new THREE.Vector3(), t: new THREE.Vector3(), c: new THREE.Vector3() })

  useEffect(() => {
    camera.fov = baseFov(aspect)
    camera.updateProjectionMatrix()
  }, [aspect, camera])

  useEffect(() => {
    if (!flight || !controls.current) return
    tween.current = {
      fromP: camera.position.clone(),
      fromT: controls.current.target.clone(),
      toP: new THREE.Vector3(...flight.position),
      toT: new THREE.Vector3(...flight.target),
      start: clock.elapsedTime,
      duration: flight.duration,
      arc: flight.arc,
      fovKick: flight.kind === 'teleport' ? 22 : flight.kind === 'intro' ? 8 : 0,
    }
  }, [flight, camera, clock])

  useFrame((state) => {
    const c = controls.current
    if (!c) return
    const s = useStore.getState()

    if (s.phase === 'loading' || s.phase === 'welcome') {
      // Slow cinematic orbit behind the welcome screen
      const a = state.clock.elapsedTime * 0.035 + 0.6
      camera.position.set(Math.cos(a) * 280, 105 + Math.sin(a * 1.7) * 18, Math.sin(a) * 280)
      c.target.set(0, 4, 0)
      camera.lookAt(c.target)
      return
    }

    const tw = tween.current
    if (tw) {
      const k = Math.min(1, (state.clock.elapsedTime - tw.start) / tw.duration)
      const e = ease(k)
      const { p, t } = tmp.current
      p.lerpVectors(tw.fromP, tw.toP, e)
      p.y += Math.sin(Math.PI * e) * tw.arc
      t.lerpVectors(tw.fromT, tw.toT, ease(Math.min(1, k * 1.15)))
      camera.position.copy(p)
      c.target.copy(t)
      camera.lookAt(t)
      camera.fov = baseFov(aspect) + Math.sin(Math.PI * e) * tw.fovKick
      camera.updateProjectionMatrix()
      if (k >= 1) {
        tween.current = null
        camera.fov = baseFov(aspect)
        camera.updateProjectionMatrix()
        c.update()
        s.endFlight()
      }
      return
    }

    // Keep the orbit target near the current area so users can't get lost.
    const a = AREAS[s.area]
    const center = tmp.current.c.set(a.center[0], a.center[1] + 6, a.center[2])
    const off = c.target.distanceTo(center)
    if (off > a.roam) {
      const pull = tmp.current.t.subVectors(c.target, center).setLength(off - a.roam)
      c.target.sub(pull)
      camera.position.sub(pull)
    }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={phase === 'explore' && !flying}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.55}
      zoomSpeed={0.9}
      panSpeed={0.8}
      screenSpacePanning
      minDistance={6}
      maxDistance={AREAS[area].maxDistance}
      maxPolarAngle={Math.PI * 0.94}
      autoRotate={autoRotate && phase === 'explore' && !flying}
      autoRotateSpeed={0.45}
    />
  )
}
