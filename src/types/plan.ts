import type { ID, ISODate, ISODateTime, SyncMeta } from './common'
import type { ComboPicks, Focus, SpiceLevel } from './module'
import type { Ingredient } from './recipe'
import type { Course } from './menu'

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner'

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittag',
  snack: 'Snack',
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
  /** Leer (`''`), wenn ein Baukasten-Teller (`combo`) eingeplant ist. */
  recipeId: ID
  /**
   * Baukasten-Teller direkt aus der Bauküche eingeplant – ohne ihn als Rezept
   * oder im Rezeptbuch zu speichern. Die Portionen stehen in `servings`.
   */
  combo?: PlannedCombo
  /** Freies Gericht direkt im Plan – ohne gespeichertes Rezept. */
  custom?: PlannedCustomMeal
  /**
   * Vorspeise zu dieser Mahlzeit (ID der Hauptspeise im selben Slot). Die
   * Vorspeise ist eine eigene Mahlzeit; der Planer zeigt sie eingerückt darunter.
   */
  starterForMealId?: ID
  /** Alt (Menüs vor 2026-12-21): Verknüpfung über ein Menü, wird weiter gelesen. */
  menuId?: ID
  /** Alt: Gang innerhalb des Menüs. */
  menuCourse?: Course
  servings: number
  addonSelections: AddonSelection[]
  /** "Vorhandene Baukasten-Basis verwenden" ist aktiv. */
  usePrepBase: boolean
  /** Per Knopf auf die Einkaufsliste übernommen – nur dann zählen die Zutaten dort. */
  onShoppingList?: boolean
  /** Gesetzt, sobald die Mahlzeit gekocht wurde (Basen sind dann abgebucht). */
  cookedAt?: ISODateTime
  /** Tatsächlich aus dem Vorrat abgebuchte Mengen – für „Rückgängig“. */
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

/** Alle Mahlzeiten in Tagesreihenfolge. */
export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner']

/** Standardmäßig im Planer eingeschaltet. */
export const CORE_MEAL_SLOTS: MealSlot[] = ['lunch', 'dinner']

/** Standardmäßig ausgeschaltet. */
export const OPTIONAL_MEAL_SLOTS: MealSlot[] = ['breakfast', 'snack']

/** Momentaufnahme eines Baukasten-Tellers in der Wochenplanung. */
export interface PlannedCombo {
  name: string
  picks: ComboPicks
  spice: SpiceLevel
  focus: Focus
}

/** Freies Gericht im Plan: Name und optional Zutaten (Mengen für die ganze Mahlzeit). */
export interface PlannedCustomMeal {
  name: string
  ingredients: Ingredient[]
}
