import type { SyncMeta } from './common'
import type { MealSlot } from './plan'

/** ID der einen Haushalts-Zeile in `settings`. */
export const HOUSEHOLD_SETTINGS_ID = 'household'

/** Gemeinsame Einstellungen des Haushalts – werden zwischen allen Geräten synchronisiert. */
export interface AppSettings extends SyncMeta {
  id: typeof HOUSEHOLD_SETTINGS_ID
  /** Standard-Portionen (Haushaltsgröße) für Bauküche, Planer, Rezeptansicht und neue Rezepte. */
  defaultServings: number
  /** Im Planer eingeschaltete Mahlzeiten (alle schaltbar, mindestens eine). Fehlt bei älteren Ständen. */
  mealSlots?: MealSlot[]
  /**
   * Alt (vor „alle schaltbar“): zugeschaltetes Frühstück/Snack zu Mittag und Abend.
   * Wird weiter mitgeschrieben, damit Geräte mit älterer App-Version passend anzeigen.
   */
  extraMealSlots?: MealSlot[]
}
