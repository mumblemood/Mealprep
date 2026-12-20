import { useLiveQuery } from 'dexie-react-hooks'
import { FALLBACK_SERVINGS, getDefaultServings } from '../../db/preferences'

/** Standard-Portionen aus den Einstellungen (reaktiv). `undefined`, solange noch geladen wird. */
export function useDefaultServings(): number | undefined {
  return useLiveQuery(() => getDefaultServings(), [])
}

/** Wie `useDefaultServings`, aber mit Rückfallwert, wenn noch nichts geladen ist. */
export function useDefaultServingsOr(fallback = FALLBACK_SERVINGS): number {
  return useDefaultServings() ?? fallback
}
