import type { ISODateTime } from './common'
import type { PlannedMeal } from './plan'
import type { PrepItem } from './prep'
import type { Recipe } from './recipe'
import type { ShoppingCheck } from './shopping'

/** Alle synchronisierbaren Tabellen. */
export interface SyncTables {
  prepItems: PrepItem[]
  recipes: Recipe[]
  plannedMeals: PlannedMeal[]
  shoppingChecks: ShoppingCheck[]
}
export type SyncTableName = keyof SyncTables

/** Format für JSON-Export/-Import und als Austauschformat zwischen Adaptern. */
export interface MealMatrixSnapshot extends SyncTables {
  app: 'mealmatrix'
  schemaVersion: number
  exportedAt: ISODateTime
}

export type SyncMode = 'local' | 'supabase'

export interface SyncStatus {
  mode: SyncMode
  lastSyncedAt?: ISODateTime
  error?: string
}

/**
 * Abstrakte Sync-Schicht. Dexie bleibt immer die primäre Quelle;
 * ein Adapter gleicht Änderungen mit einem entfernten Speicher ab.
 */
export interface SyncAdapter {
  readonly mode: SyncMode
  /** true, wenn der Adapter einsatzbereit ist (z. B. Env-Variablen gesetzt). */
  isAvailable(): boolean
  /** Lädt lokale Änderungen seit `since` hoch. */
  push(changes: SyncTables): Promise<void>
  /** Holt entfernte Änderungen seit `since`. */
  pull(since?: ISODateTime): Promise<SyncTables>
}

/** Key-Value-Einträge für App-Einstellungen & interne Marker. */
export interface MetaEntry {
  key: string
  value: unknown
}
