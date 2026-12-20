import type { ID, ISODateTime, ShoppingCategory, SyncMeta } from './common'

/** Berechneter Eintrag der Einkaufsliste (nicht persistiert). */
export interface ShoppingListItem {
  /** Stabiler Schlüssel aus normalisiertem Namen + Einheit. */
  key: string
  name: string
  amount: number
  unit: string
  category: ShoppingCategory
  /** Rezeptnamen, aus denen der Bedarf stammt. */
  sources: string[]
}

/** Persistierter Abhak-Status eines Einkaufslisten-Eintrags (wird synchronisiert). */
export interface ShoppingCheck extends SyncMeta {
  /** = ShoppingListItem.key */
  id: ID
  checked: boolean
}

/**
 * Eigener Eintrag auf der Einkaufsliste – unabhängig vom Wochenplan (wird synchronisiert).
 * Entweder Freitext („Spülmittel“, „2 Zitronen“) oder ein Foto einer handgeschriebenen Liste.
 */
export interface ShoppingExtra extends SyncMeta {
  id: ID
  /** Freitext; bei Fotos optionale Beschriftung. */
  text: string
  /** Foto als `data:image/jpeg`-URL (verkleinert). */
  photo?: string
  checked: boolean
  createdAt: ISODateTime
}
