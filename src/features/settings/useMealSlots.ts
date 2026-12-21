import { useLiveQuery } from 'dexie-react-hooks'
import { getExtraMealSlots } from '../../db/preferences'
import { enabledSlots } from '../../lib/mealSlots'
import type { MealSlot } from '../../types'

/** Zugeschaltete Mahlzeiten des Haushalts (reaktiv). Leer, solange noch geladen wird. */
export function useExtraMealSlots(): MealSlot[] {
  return useLiveQuery(() => getExtraMealSlots().catch(() => []), [], [])
}

/** Alle im Planer angebotenen Mahlzeiten in Tagesreihenfolge. */
export function useEnabledMealSlots(): MealSlot[] {
  return enabledSlots(useExtraMealSlots())
}
