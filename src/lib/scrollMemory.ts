/**
 * Scroll-Gedächtnis pro Verlaufseintrag.
 *
 * Jeder Eintrag im Browser-Verlauf bekommt in `history.state` einen eigenen Schlüssel.
 * Beim Scrollen merken wir uns die Position unter diesem Schlüssel. Führt die
 * System-Zurück-Aktion (oder Vorwärts) wieder auf einen bekannten Eintrag, wird
 * die Position wiederhergestellt; neue Seiten starten oben.
 */

export interface HistoryEntryState {
  /** Eindeutiger Schlüssel des Verlaufseintrags. */
  scrollKey: string
  /** Hash des Eintrags, von dem aus diese Seite geöffnet wurde. */
  prevHash?: string
}

const STORAGE_KEY = 'mm-scroll-positions'
const MAX_ENTRIES = 100

export function readEntryState(state: unknown): HistoryEntryState | undefined {
  if (!state || typeof state !== 'object') return undefined
  const s = state as Partial<HistoryEntryState>
  return typeof s.scrollKey === 'string' ? { scrollKey: s.scrollKey, prevHash: typeof s.prevHash === 'string' ? s.prevHash : undefined } : undefined
}

/** Begrenzte Ablage (älteste Einträge fliegen raus), optional in sessionStorage gespiegelt. */
export class ScrollStore {
  private positions = new Map<string, number>()

  constructor(private storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      const raw = storage?.getItem(STORAGE_KEY)
      if (raw) for (const [k, v] of JSON.parse(raw) as [string, number][]) this.positions.set(k, v)
    } catch {
      // kaputte Daten ignorieren
    }
  }

  get(key: string): number | undefined {
    return this.positions.get(key)
  }

  set(key: string, y: number): void {
    this.positions.delete(key)
    this.positions.set(key, Math.max(0, Math.round(y)))
    while (this.positions.size > MAX_ENTRIES) {
      const oldest = this.positions.keys().next().value
      if (oldest === undefined) break
      this.positions.delete(oldest)
    }
  }

  persist(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify([...this.positions]))
    } catch {
      // Speicher voll / gesperrt → nur im Speicher halten
    }
  }
}

let counter = 0
export function newScrollKey(): string {
  counter += 1
  return `${Date.now().toString(36)}-${counter}`
}

function sessionStorageOrUndefined(): Storage | undefined {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

/**
 * Wartet, bis die Seite hoch genug ist (Daten laden asynchron via useLiveQuery),
 * und scrollt dann auf `y`. Bricht ab, sobald der Nutzer selbst scrollt oder nach `timeoutMs`.
 */
function restoreScroll(y: number, timeoutMs = 1500): () => void {
  let cancelled = false
  const cancel = () => {
    cancelled = true
    window.removeEventListener('wheel', cancel)
    window.removeEventListener('touchstart', cancel)
    window.removeEventListener('keydown', cancel)
  }
  window.addEventListener('wheel', cancel, { passive: true })
  window.addEventListener('touchstart', cancel, { passive: true })
  window.addEventListener('keydown', cancel)
  const start = performance.now()
  const step = () => {
    if (cancelled) return
    const maxY = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo(0, Math.min(y, Math.max(0, maxY)))
    if (maxY >= y || performance.now() - start > timeoutMs) return cancel()
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
  return cancel
}

/**
 * Richtet das Scroll-Gedächtnis ein und liefert den Handler, der bei jedem `hashchange`
 * aufgerufen wird (nach dem Rendern der neuen Route). Gibt eine Aufräumfunktion zurück.
 */
export function installScrollMemory(): { onHashChange: (e: HashChangeEvent) => void; dispose: () => void } {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  const store = new ScrollStore(sessionStorageOrUndefined())

  const ensureKey = (prevHash?: string): HistoryEntryState => {
    const existing = readEntryState(history.state)
    if (existing) return existing
    const fresh: HistoryEntryState = { scrollKey: newScrollKey(), prevHash }
    history.replaceState(fresh, '')
    return fresh
  }

  let current = ensureKey()
  let cancelRestore: (() => void) | undefined

  // Nach einem Neuladen: Position dieses Eintrags wiederherstellen
  const initial = store.get(current.scrollKey)
  if (initial) cancelRestore = restoreScroll(initial)

  let frame = 0
  const onScroll = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      store.set(current.scrollKey, window.scrollY)
    })
  }
  const onPageHide = () => store.persist()

  const onHashChange = (e: HashChangeEvent) => {
    cancelRestore?.()
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    const known = readEntryState(history.state)
    if (known) {
      // Zurück/Vorwärts auf einen bekannten Eintrag → alte Position
      current = known
      const y = store.get(known.scrollKey) ?? 0
      cancelRestore = restoreScroll(y)
    } else {
      // Neue Seite → oben anfangen
      current = ensureKey(new URL(e.oldURL).hash)
      window.scrollTo(0, 0)
    }
    store.persist()
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pagehide', onPageHide)
  return {
    onHashChange,
    dispose: () => {
      cancelRestore?.()
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', onPageHide)
      store.persist()
    },
  }
}
