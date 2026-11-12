import { useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { useStore } from '../state/store'

interface Options {
  label: string
  onSelect: (e: ThreeEvent<MouseEvent>) => void
  /** Allow clicks during camera flights (default false). */
  allowWhileFlying?: boolean
}

let hoverCount = 0
const setCursor = (on: boolean) => {
  hoverCount = Math.max(0, hoverCount + (on ? 1 : -1))
  document.body.style.cursor = hoverCount > 0 ? 'pointer' : ''
}

/**
 * Shared pointer behaviour for clickable 3D objects: hover label + cursor,
 * click sound, and ignoring clicks that were really camera drags.
 */
export function useInteractive({ label, onSelect, allowWhileFlying }: Options) {
  return useMemo(
    () => ({
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        const s = useStore.getState()
        if (s.phase !== 'explore') return
        setCursor(true)
        s.setHover(label)
        s.sfx('hover')
      },
      onPointerOut: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setCursor(false)
        const s = useStore.getState()
        if (s.hover === label) s.setHover(null)
      },
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        const s = useStore.getState()
        if (e.delta > 8) return // it was a drag, not a click
        if (s.phase !== 'explore') return
        if (s.flying && !allowWhileFlying) return
        s.sfx('click')
        onSelect(e)
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [label, onSelect],
  )
}
