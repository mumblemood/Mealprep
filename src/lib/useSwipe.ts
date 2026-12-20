import { useRef, type RefObject, type TouchEvent } from 'react'
import { classifySwipe, dragOffset, DRAG_LOCK_DISTANCE, type SwipeDirection } from './swipe'

interface Options {
  onSwipe: (direction: SwipeDirection) => void
  /** Element, das beim Ziehen dem Finger folgt (optional). */
  dragTarget?: RefObject<HTMLElement | null>
  enabled?: boolean
}

/**
 * Touch-Handler für horizontales Wischen. Vertikales Scrollen bleibt nativ;
 * Gesten, die in einem Dialog beginnen, werden ignoriert.
 */
export function useSwipe({ onSwipe, dragTarget, enabled = true }: Options) {
  const start = useRef<{ x: number; y: number; t: number; locked: boolean } | null>(null)

  const setOffset = (px: number | null) => {
    const el = dragTarget?.current
    if (!el) return
    el.style.transition = px === null ? 'transform 180ms ease-out' : 'none'
    el.style.transform = px === null ? '' : `translateX(${px}px)`
  }

  return {
    onTouchStart(e: TouchEvent) {
      const t = e.touches[0]
      const inDialog = e.target instanceof Element && e.target.closest('[role="dialog"]')
      start.current = enabled && e.touches.length === 1 && t && !inDialog ? { x: t.clientX, y: t.clientY, t: Date.now(), locked: false } : null
    },
    onTouchMove(e: TouchEvent) {
      const s = start.current
      const t = e.touches[0]
      if (!s || !t) return
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      if (!s.locked) {
        if (Math.abs(dy) > DRAG_LOCK_DISTANCE && Math.abs(dy) > Math.abs(dx)) {
          start.current = null // Vertikales Scrollen – Geste aufgeben
          return
        }
        if (Math.abs(dx) > DRAG_LOCK_DISTANCE) s.locked = true
      }
      if (s.locked) setOffset(dragOffset(dx, dragTarget?.current?.clientWidth ?? window.innerWidth))
    },
    onTouchEnd(e: TouchEvent) {
      const s = start.current
      const t = e.changedTouches[0]
      start.current = null
      if (!s || !t) return
      setOffset(null)
      const dir = classifySwipe({ dx: t.clientX - s.x, dy: t.clientY - s.y, ms: Date.now() - s.t })
      if (dir) onSwipe(dir)
    },
    onTouchCancel() {
      if (start.current) setOffset(null)
      start.current = null
    },
  }
}
