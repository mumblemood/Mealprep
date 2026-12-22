import type { ID, ISODate, SyncMeta } from './common'

export const PREP_CATEGORIES = [
  'Kochbasen',
  'Saucen & Basen',
  'Proteine',
  'Gemüse',
  'Getreide & Beilagen',
  'Obst',
  'Brot & Backwaren',
  'Milchprodukte & Käse',
  'Tofu & Fleischersatz',
  'Fertiggerichte',
  'Sonstiges',
] as const
export type PrepCategory = (typeof PREP_CATEGORIES)[number]

/** Selbst vorgekochte Basis oder Lebensmittel/Produkt (z. B. aus Foodsharing). */
export type StockKind = 'prep' | 'product'
export const STOCK_KIND_LABELS: Record<StockKind, string> = {
  prep: 'Baukasten',
  product: 'Produkt',
}

export type StorageLocation = 'freezer' | 'fridge' | 'pantry'
export const STORAGE_LOCATIONS: StorageLocation[] = ['freezer', 'fridge', 'pantry']
export const STORAGE_LOCATION_LABELS: Record<StorageLocation, string> = {
  freezer: 'Gefrierschrank',
  fridge: 'Kühlschrank',
  pantry: 'Vorratsschrank',
}

export type StockSource = 'selfmade' | 'foodsharing' | 'bought' | 'other'
export const STOCK_SOURCES: StockSource[] = ['selfmade', 'foodsharing', 'bought', 'other']
export const STOCK_SOURCE_LABELS: Record<StockSource, string> = {
  selfmade: 'Selbst gekocht',
  foodsharing: 'Foodsharing',
  bought: 'Gekauft',
  other: 'Sonstiges',
}

/**
 * Ein Lebensmittel im Vorrat: vorgekochte Basis oder Produkt.
 * Der Bestand steckt in den Einlagerungen (`StockBatch`); `portionsAvailable`
 * und `frozenDate` werden daraus abgeleitet und nur als Kurzinfo mitgeführt
 * (Wochenplaner, Einkaufsliste und Kochmodus lesen sie direkt).
 */
export interface PrepItem extends SyncMeta {
  id: ID
  name: string
  /** Summe aller aktiven Einlagerungen (abgeleitet). */
  portionsAvailable: number
  /** Anzeigeeinheit, z. B. "Portionen" oder "Würfel". */
  unit: string
  /** Datum der ältesten noch vorhandenen Einlagerung (abgeleitet). */
  frozenDate: ISODate
  /** Standard-Haltbarkeit in Tagen für neue Einlagerungen. */
  shelfLifeDays: number
  category: PrepCategory
  /** Fehlt bei Altdaten → `prep`. */
  kind?: StockKind
  notes?: string
  /** Rezept zum Selbermachen; fehlt es, sucht die App ein passendes Baustein-Rezept. */
  recipeId?: ID
}

/** Eine Einlagerung (Charge): Menge, die zu einem Zeitpunkt an einem Ort eingelagert wurde. */
export interface StockBatch extends SyncMeta {
  id: ID
  itemId: ID
  /** Noch vorhandene Menge; 0 = aufgebraucht. */
  quantity: number
  /** Ursprünglich eingelagerte Menge. */
  initialQuantity: number
  storedDate: ISODate
  /** Haltbar bis (aus Haltbarkeit berechnet oder MHD übernommen). */
  expiresOn: ISODate
  location: StorageLocation
  /** Fach/Schublade, z. B. "Schublade 2". */
  compartment?: string
  source: StockSource
  notes?: string
}

/** Grund einer Bestandsbewegung. */
export type StockMovementReason = 'take' | 'cook' | 'undo' | 'correction'

/**
 * Bestandsbewegung einer Einlagerung (Bewegungsbuch). Entnahmen und Korrekturen
 * werden als eigene Einträge gespeichert statt als neue Restmenge – so gehen
 * gleichzeitige Entnahmen mehrerer Haushaltsmitglieder beim Sync nicht verloren.
 * Bestand einer Einlagerung = `initialQuantity` + Summe aller aktiven `delta`.
 */
export interface StockMovement extends SyncMeta {
  id: ID
  batchId: ID
  itemId: ID
  /** Negativ = Entnahme, positiv = Rückbuchung/Korrektur nach oben. */
  delta: number
  reason: StockMovementReason
  /** Gesetzt bei „Gekocht“: Mahlzeit, für die abgebucht wurde. */
  mealId?: ID
}

/** Haltbarkeits-Ampel. */
export type ShelfStatus = 'fresh' | 'useSoon' | 'expired'
