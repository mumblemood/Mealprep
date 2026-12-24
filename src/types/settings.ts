import type { SyncMeta } from './common'
import type { DietFilter } from './module'
import type { MealSlot } from './plan'

/** ID der einen Haushalts-Zeile in `settings`. */
export const HOUSEHOLD_SETTINGS_ID = 'household'

/** Mengen-Anteile (0–1), wenn eine Vorspeise zur Hauptspeise geplant ist. */
export interface CourseShares {
  main: number
  /** Rezept, das als Vorspeise erkannt ist. */
  starter: number
  /** Normales Gericht, das als Vorspeise dient. */
  dishAsStarter: number
}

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
  /** Mengen-Anteile von Vor- und Hauptspeise; fehlende Werte = Standard. */
  courseShares?: Partial<CourseShares>
}

/**
 * Einstellungen einer einzelnen Person, eigene Zeile in `settings`. Wandern mit
 * dem Namen auf alle Geräte dieser Person; andere Haushaltsmitglieder betrifft
 * das nicht. ID = `person:<personKey>`.
 */
export interface PersonSettings extends SyncMeta {
  id: `person:${string}`
  /** Vorfilter für Rezepte und Bausteine in der ganzen App. */
  diet: DietFilter
}

export type SettingsRow = AppSettings | PersonSettings
