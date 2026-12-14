import type { ID, ShoppingCategory, SyncMeta } from './common'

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
