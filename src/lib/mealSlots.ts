import { CORE_MEAL_SLOTS, MEAL_SLOTS, OPTIONAL_MEAL_SLOTS, type MealSlot } from '../types'

/** Bereinigt den gespeicherten Wert: nur zuschaltbare Mahlzeiten, ohne Dubletten, in Tagesreihenfolge. */
export function normalizeExtraSlots(value: unknown): MealSlot[] {
  if (!Array.isArray(value)) return []
  return OPTIONAL_MEAL_SLOTS.filter((s) => value.includes(s))
}

/** Mahlzeiten, die im Planer erscheinen: feste + zugeschaltete, in Tagesreihenfolge. */
export function enabledSlots(extra: readonly MealSlot[]): MealSlot[] {
  return MEAL_SLOTS.filter((s) => CORE_MEAL_SLOTS.includes(s) || extra.includes(s))
}

/**
 * Mahlzeiten eines Tages im Planer: alle eingeschalteten und zusätzlich jede,
 * in der schon etwas geplant ist (z. B. von einem anderen Gerät mit Frühstück).
 */
export function slotsForDay(extra: readonly MealSlot[], plannedSlots: readonly MealSlot[]): MealSlot[] {
  const on = enabledSlots(extra)
  return MEAL_SLOTS.filter((s) => on.includes(s) || plannedSlots.includes(s))
}

/** Vorauswahl nach Uhrzeit, beschränkt auf die angebotenen Mahlzeiten. */
export function slotForHour(hour: number, offered: readonly MealSlot[]): MealSlot {
  const wish: MealSlot = hour < 10 ? 'breakfast' : hour < 14 ? 'lunch' : hour < 17 ? 'snack' : 'dinner'
  if (offered.includes(wish)) return wish
  // nächste angebotene Mahlzeit danach, sonst Abend
  const later = MEAL_SLOTS.slice(MEAL_SLOTS.indexOf(wish)).find((s) => offered.includes(s))
  return later ?? 'dinner'
}
