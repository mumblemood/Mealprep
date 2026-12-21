import type { ISODateTime } from './common'
import type { PlannedMeal } from './plan'
import type { CustomBlock, SavedCombo } from './module'
import type { PrepItem, StockBatch, StockMovement } from './prep'
import type { Recipe } from './recipe'
import type { HouseholdMember, RecipeFavorite } from './person'
import type { Spice } from './spice'
import type { Menu } from './menu'
import type { PantryItem } from './pantry'
import type { ShoppingCheck, ShoppingExtra } from './shopping'
import type { AppSettings } from './settings'

/** Alle synchronisierbaren Tabellen. */
export interface SyncTables {
  prepItems: PrepItem[]
  recipes: Recipe[]
  plannedMeals: PlannedMeal[]
  shoppingChecks: ShoppingCheck[]
  stockBatches: StockBatch[]
  savedCombos: SavedCombo[]
  shoppingExtras: ShoppingExtra[]
  settings: AppSettings[]
  stockMovements: StockMovement[]
  favorites: RecipeFavorite[]
  members: HouseholdMember[]
  spices: Spice[]
  customBlocks: CustomBlock[]
  menus: Menu[]
  pantry: PantryItem[]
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
  state: 'idle' | 'syncing' | 'error' | 'offline'
  lastSyncedAt?: ISODateTime
  error?: string
}

/** Ergebnis eines Pulls: Datensätze + Server-Cursor für den nächsten inkrementellen Abruf. */
export interface PullResult {
  tables: SyncTables
  cursor?: string
}

/** Laufzeit-Konfiguration (Einstellungsseite, überschreibt die Env-Variablen). */
export interface SyncConfig {
  enabled: boolean
  supabaseUrl: string
  supabaseAnonKey: string
  /** Geheimer Schlüssel des Sync-Raums; alle Geräte mit derselben ID teilen ihre Daten. */
  spaceId: string
}

/**
 * Abstrakte Sync-Schicht. Dexie bleibt immer die primäre Quelle;
 * ein Adapter gleicht Änderungen mit einem entfernten Speicher ab.
 */
export interface SyncAdapter {
  readonly mode: SyncMode
  /** true, wenn der Adapter einsatzbereit ist (z. B. Env-Variablen gesetzt). */
  isAvailable(): boolean
  /** Lädt geänderte Datensätze hoch (Server entscheidet per Last-Write-Wins). */
  push(changes: SyncTables): Promise<void>
  /** Holt entfernte Änderungen seit dem Cursor des letzten Pulls. */
  pull(cursor?: string): Promise<PullResult>
}

/** Key-Value-Einträge für App-Einstellungen & interne Marker. */
export interface MetaEntry {
  key: string
  value: unknown
}
