import { useCallback } from 'react'

/**
 * Leichtgängiges horizontales Scrollen für Chip- und Kachelreihen:
 * - Maus: Ziehen mit gedrückter Taste scrollt die Reihe (ein Klick nach dem Ziehen wird verschluckt).
 * - Mausrad: senkrechtes Drehen scrollt waagerecht, solange die Reihe noch Platz hat – danach scrollt die Seite.
 * Touch bleibt beim nativen Scrollen des Browsers (mit Schwung).
 * Gibt eine Callback-Ref zurück, damit es auch bei später erscheinenden Reihen greift.
 */
export function useDragScroll<T extends HTMLElement>(): (el: T | null) => void | (() => void) {
  return useCallback((el: T | null) => {
    if (!el) return
    let startX = 0
    let startLeft = 0
    let pointerId: number | null = null
    let dragged = false

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      pointerId = e.pointerId
      startX = e.clientX
      startLeft = el.scrollLeft
      dragged = false
    }
    const onMove = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return
      const dx = e.clientX - startX
      if (!dragged && Math.abs(dx) < 6) return
      if (!dragged) {
        dragged = true
        el.setPointerCapture?.(e.pointerId)
        el.style.cursor = 'grabbing'
      }
      el.scrollLeft = startLeft - dx
    }
    const onUp = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return
      pointerId = null
      el.style.cursor = ''
      if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId)
    }
    const onClick = (e: MouseEvent) => {
      if (!dragged) return
      dragged = false
      e.preventDefault()
      e.stopPropagation()
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      const max = el.scrollWidth - el.clientWidth
      if (max <= 0) return
      const canScroll = e.deltaY > 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 0
      if (!canScroll) return
      e.preventDefault()
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('click', onClick, true)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('click', onClick, true)
      el.removeEventListener('wheel', onWheel)
    }
  }, [])
}

/** Gemeinsame Klassen für waagerecht scrollende Reihen: kein Einrasten, kein Wischen-zurück des Browsers. */
export const SCROLL_ROW = 'no-scrollbar overflow-x-auto overscroll-x-contain touch-pan-x touch-pan-y'
