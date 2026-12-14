/** Eindeutige ID (UUID oder sprechende Seed-ID wie `prep-curry-wuerfel`). */
export type ID = string

/** ISO-8601 Datum ohne Zeit, z. B. `2026-12-14`. */
export type ISODate = string

/** ISO-8601 Zeitstempel, z. B. `2026-12-14T08:58:50.000Z`. */
export type ISODateTime = string

/** Felder, die jede synchronisierbare Entität trägt. */
export interface SyncMeta {
  /** Letzte Änderung – Grundlage für Last-Write-Wins beim Sync. */
  updatedAt: ISODateTime
  /** Soft-Delete-Marker, damit Löschungen auf andere Geräte übertragen werden können. */
  deletedAt?: ISODateTime
}

/** Supermarkt-Kategorien für die Einkaufsliste. */
export const SHOPPING_CATEGORIES = [
  'Gemüse',
  'Kühlregal',
  'Trockenvorrat',
  'Gewürze',
  'Sonstiges',
] as const
export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number]
