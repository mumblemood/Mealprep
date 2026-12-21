import { CORE_MEAL_SLOTS, MEAL_SLOTS, OPTIONAL_MEAL_SLOTS, type MealSlot } from '../types'

const isSlot = (v: unknown): v is MealSlot => MEAL_SLOTS.includes(v as MealSlot)

/** Bereinigt eine Liste: nur gültige Mahlzeiten, ohne Dubletten, in Tagesreihenfolge. */
export function normalizeSlots(value: unknown): MealSlot[] {
  if (!Array.isArray(value)) return []
  const set = new Set(value.filter(isSlot))
  return MEAL_SLOTS.filter((s) => set.has(s))
}

/** Bereinigt die alte Einstellung `extraMealSlots`: nur Frühstück/Snack. */
export function normalizeExtraSlots(value: unknown): MealSlot[] {
  return normalizeSlots(value).filter((s) => OPTIONAL_MEAL_SLOTS.includes(s))
}

/**
 * Eingeschaltete Mahlzeiten des Haushalts. `mealSlots` (alle schaltbar) gewinnt;
 * ältere Stände kennen nur `extraMealSlots` – dann gelten Mittag und Abend plus diese.
 */
export function resolveMealSlots(settings: { mealSlots?: unknown; extraMealSlots?: unknown } | undefined): MealSlot[] {
  const own = normalizeSlots(settings?.mealSlots)
  if (own.length > 0) return own
  return enabledSlots(normalizeExtraSlots(settings?.extraMealSlots))
}

/** Mittag und Abend plus zugeschaltete Zusatz-Mahlzeiten (Stand vor „alle schaltbar“). */
export function enabledSlots(extra: readonly MealSlot[]): MealSlot[] {
  return MEAL_SLOTS.filter((s) => CORE_MEAL_SLOTS.includes(s) || extra.includes(s))
}

/** Schaltet eine Mahlzeit um. Die letzte eingeschaltete bleibt an – sonst wäre der Planer leer. */
export function toggleSlot(current: readonly MealSlot[], slot: MealSlot, on: boolean): MealSlot[] {
  const next = normalizeSlots(on ? [...current, slot] : current.filter((s) => s !== slot))
  return next.length > 0 ? next : normalizeSlots(current)
}

/**
 * Mahlzeiten eines Tages im Planer: alle eingeschalteten und zusätzlich jede,
 * in der schon etwas geplant ist (z. B. von früher oder von einem anderen Gerät).
 */
export function slotsForDay(enabled: readonly MealSlot[], plannedSlots: readonly MealSlot[]): MealSlot[] {
  return MEAL_SLOTS.filter((s) => enabled.includes(s) || plannedSlots.includes(s))
}

/** Vorauswahl nach Uhrzeit, beschränkt auf die angebotenen Mahlzeiten. */
export function slotForHour(hour: number, offered: readonly MealSlot[]): MealSlot {
  const wish: MealSlot = hour < 10 ? 'breakfast' : hour < 14 ? 'lunch' : hour < 17 ? 'snack' : 'dinner'
  if (offered.includes(wish)) return wish
  // nächste angebotene Mahlzeit danach, sonst die letzte davor
  const later = MEAL_SLOTS.slice(MEAL_SLOTS.indexOf(wish)).find((s) => offered.includes(s))
  return later ?? [...offered].reverse()[0] ?? 'dinner'
}
