import type { ID, ISODate, SyncMeta } from './common'

export const PREP_CATEGORIES = [
  'Saucen & Basen',
  'Proteine',
  'Gemüse',
  'Getreide & Beilagen',
  'Sonstiges',
] as const
export type PrepCategory = (typeof PREP_CATEGORIES)[number]

/** Eine vorgekochte und meist eingefrorene Basis im Pre-Prep-Tresor. */
export interface PrepItem extends SyncMeta {
  id: ID
  name: string
  portionsAvailable: number
  /** Anzeigeeinheit, z. B. "Portionen" oder "Würfel". */
  unit: string
  /** Datum, an dem die Basis eingefroren/hergestellt wurde. */
  frozenDate: ISODate
  /** Haltbarkeit in Tagen ab `frozenDate`. */
  shelfLifeDays: number
  category: PrepCategory
  notes?: string
}

/** Haltbarkeits-Ampel. */
export type ShelfStatus = 'fresh' | 'useSoon' | 'expired'
