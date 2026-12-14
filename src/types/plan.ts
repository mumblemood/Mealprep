import type { ID, ISODate, SyncMeta } from './common'

export type MealSlot = 'lunch' | 'dinner'

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  lunch: 'Mittag',
  dinner: 'Abend',
}

export interface AddonSelection {
  addonId: ID
  /** Für wie viele der geplanten Portionen das Add-on dazugebucht wird. */
  servings: number
}

/** Eine eingeplante Mahlzeit im Wochenplan. */
export interface PlannedMeal extends SyncMeta {
  id: ID
  date: ISODate
  slot: MealSlot
  recipeId: ID
  servings: number
  addonSelections: AddonSelection[]
  /** "Vorhandene Pre-Prep-Basis verwenden" ist aktiv. */
  usePrepBase: boolean
}
