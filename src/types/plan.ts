import type { ID, ISODate, ISODateTime, SyncMeta } from './common'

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
  /** "Vorhandene Baukasten-Basis verwenden" ist aktiv. */
  usePrepBase: boolean
  /** Gesetzt, sobald die Mahlzeit gekocht wurde (Basen sind dann abgebucht). */
  cookedAt?: ISODateTime
  /** Tatsächlich aus dem Tresor abgebuchte Mengen – für „Rückgängig“. */
  consumedPrep?: PrepConsumption[]
}

export interface PrepConsumption {
  prepItemId: ID
  units: number
  /** Aus welchen Einlagerungen abgebucht wurde (für „Rückgängig“). */
  batches?: BatchConsumption[]
}

export interface BatchConsumption {
  batchId: ID
  units: number
}

export const MEAL_SLOTS: MealSlot[] = ['lunch', 'dinner']
