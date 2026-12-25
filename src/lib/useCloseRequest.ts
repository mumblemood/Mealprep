import { useEffect, useRef } from 'react'

/** Fehlt noch in den DOM-Typen von TypeScript. */
interface CloseWatcherLike extends EventTarget {
  destroy(): void
}
type CloseWatcherConstructor = new () => CloseWatcherLike

/**
 * Schließt ein Fenster, wenn das System darum bittet: Zurück-Taste oder -Geste auf Android,
 * Escape am Rechner. Der Browser reicht die Anfrage nur an das oberste Fenster weiter und
 * lässt den Verlauf in Ruhe, Seite und Scrollposition bleiben also, wie sie sind.
 *
 * In jedem schließbaren Dialog einmal aufrufen (`Sheet` tut das schon).
 */
export function useCloseRequest(onClose: () => void): void {
  // Der Watcher muss ein neues `onClose` überleben: Neu angelegt läge er über später geöffneten Fenstern
  const latest = useRef(onClose)
  useEffect(() => {
    latest.current = onClose
  }, [onClose])

  useEffect(() => {
    const Watcher = (window as { CloseWatcher?: CloseWatcherConstructor }).CloseWatcher
    if (Watcher) {
      const watcher = new Watcher()
      watcher.addEventListener('close', () => latest.current())
      return () => watcher.destroy()
    }
    // Ältere Browser: wenigstens Escape
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
