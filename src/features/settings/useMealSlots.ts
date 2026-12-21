import { useLiveQuery } from 'dexie-react-hooks'
import { getMealSlots } from '../../db/preferences'
import { CORE_MEAL_SLOTS, type MealSlot } from '../../types'

/** Eingeschaltete Mahlzeiten des Haushalts in Tagesreihenfolge (reaktiv). Mittag/Abend, solange noch geladen wird. */
export function useMealSlots(): MealSlot[] {
  return useLiveQuery(() => getMealSlots().catch(() => CORE_MEAL_SLOTS), [], CORE_MEAL_SLOTS)
}
