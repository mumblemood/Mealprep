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
  /** Geplante Mahlzeiten, aus denen der Bedarf stammt (für den Sprung in den Plan). */
  mealIds: string[]
  /** Berechnete Werte vor einer Bearbeitung von Hand – gesetzt, wenn der Eintrag angepasst wurde. */
  original?: { name: string; amount: number; unit: string }
}

/**
 * Persistierter Zustand eines berechneten Einkaufslisten-Eintrags (wird synchronisiert):
 * Abhak-Status und optionale Bearbeitungen von Hand.
 */
export interface ShoppingCheck extends SyncMeta {
  /** = ShoppingListItem.key */
  id: ID
  checked: boolean
  /** Von Hand geänderter Name (überschreibt den berechneten). */
  name?: string
  /** Von Hand geänderte Menge (überschreibt die berechnete, zusammen mit `unit`). */
  amount?: number
  unit?: string
  /** Von Hand von der Liste genommen (z. B. schon zu Hause). */
  removed?: boolean
  /** „Doch kaufen“ trotz Vorrat: gilt für diese geplanten Mahlzeiten. */
  buyFor?: ID[]
}

/**
 * Eigener Eintrag auf der Einkaufsliste – unabhängig vom Wochenplan (wird synchronisiert).
 * Entweder Freitext („Spülmittel“, „2 Zitronen“) oder ein Foto einer handgeschriebenen Liste.
 */
export interface ShoppingExtra extends SyncMeta {
  id: ID
  /** Freitext; bei Fotos optionale Beschriftung. */
  text: string
  /** Optionale Menge, z. B. 2 (Zitronen) oder 500 (g Hack). */
  amount?: number
  /** Einheit zur Menge, z. B. „g“, „Stk“, „Pck“; leer = Stück ohne Einheit. */
  unit?: string
  /** Foto als `data:image/jpeg`-URL (verkleinert). */
  photo?: string
  checked: boolean
  createdAt: ISODateTime
}
