import { useLiveQuery } from 'dexie-react-hooks'
import { FALLBACK_SERVINGS, getDefaultServings } from '../../db/preferences'

/** Standard-Portionen des Haushalts (reaktiv). `undefined`, solange noch geladen wird. */
export function useDefaultServings(): number | undefined {
  // Fehler (z. B. geschlossene Datenbank beim Abmelden/Neuladen) → Rückfallwert statt Absturz
  return useLiveQuery(() => getDefaultServings().catch(() => FALLBACK_SERVINGS), [])
}

/** Wie `useDefaultServings`, aber mit Rückfallwert, wenn noch nichts geladen ist. */
export function useDefaultServingsOr(fallback = FALLBACK_SERVINGS): number {
  return useDefaultServings() ?? fallback
}
