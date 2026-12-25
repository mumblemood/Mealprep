import { useState } from 'react'
import { readEntryState } from './scrollMemory'

/** Zustand je Verlaufseintrag; lebt nur im Speicher, bis die App neu geladen wird. */
const kept = new Map<string, unknown>()
const MAX_KEPT = 50

/**
 * Wie `useState`, aber beim Zurückkehren auf denselben Verlaufseintrag ist der Wert wieder da
 * (z. B. aufgeklappte Dubletten). Neu geöffnete Seiten starten mit `initial`.
 */
export function useEntryState<T>(name: string, initial: T): [T, (value: T) => void] {
  // Schlüssel beim Öffnen festhalten: späte Änderungen gehören weiter zu diesem Eintrag
  const [key] = useState(() => {
    const entry = readEntryState(history.state)
    return entry && `${entry.scrollKey}:${name}`
  })
  const [value, setValue] = useState<T>(() => (key !== undefined && kept.has(key) ? (kept.get(key) as T) : initial))
  const set = (next: T) => {
    setValue(next)
    if (key === undefined) return
    kept.delete(key)
    kept.set(key, next)
    const oldest = kept.keys().next().value
    if (kept.size > MAX_KEPT && oldest !== undefined) kept.delete(oldest)
  }
  return [value, set]
}
