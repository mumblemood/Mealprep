import type { SyncMeta } from './common'
import type { MealSlot } from './plan'

/** ID der einen Haushalts-Zeile in `settings`. */
export const HOUSEHOLD_SETTINGS_ID = 'household'

/** Gemeinsame Einstellungen des Haushalts – werden zwischen allen Geräten synchronisiert. */
export interface AppSettings extends SyncMeta {
  id: typeof HOUSEHOLD_SETTINGS_ID
  /** Standard-Portionen (Haushaltsgröße) für Bauküche, Planer, Rezeptansicht und neue Rezepte. */
  defaultServings: number
  /** Zusätzlich im Planer gezeigte Mahlzeiten (Frühstück, Snack). Fehlt bei älteren Ständen = keine. */
  extraMealSlots?: MealSlot[]
}
