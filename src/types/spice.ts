import type { ID, ISODateTime, SyncMeta } from './common'

/** Füllstand eines Gewürzes im Regal. */
export type SpiceStock = 'full' | 'low' | 'empty'

export const SPICE_STOCK_LABELS: Record<SpiceStock, string> = {
  full: 'Da',
  low: 'Fast leer',
  empty: 'Leer',
}

/**
 * Gewürz im Gewürzregal.
 * ID = `spice:<Schlüssel des Namens>`, damit zwei Geräte, die dasselbe Gewürz
 * eintragen, nur einen Eintrag ergeben.
 */
export interface Spice extends SyncMeta {
  id: ID
  name: string
  stock: SpiceStock
  /** Freie Notiz, z. B. „gemahlen“, „Glas im Hängeschrank“. */
  note?: string
  createdAt: ISODateTime
}
