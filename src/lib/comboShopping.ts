import type { BuildingBlock, ComboPicks, Focus, PrepItem, ShoppingCategory, SpiceLevel } from '../types'
import { focusFactor, normalizeTag, pickedBlocks, type Catalog } from './combo'

/** Eine geplante Kombination für die gebündelte Einkaufsliste. */
export interface ComboEntry {
  picks: ComboPicks
  servings: number
  focus: Focus
  spice: SpiceLevel
}

export interface ComboShoppingItem {
  name: string
  amount: number
  unit: string
  category: ShoppingCategory
  /** Aus welchen Bausteinen die Zutat stammt. */
  blocks: string[]
  /** Gefunden im Vorrat (Name des Vorrats-Eintrags). */
  inStock?: string
}

const round = (x: number) => Math.round(x * 100) / 100

/**
 * Bündelt die Zutaten mehrerer Kombinationen und gleicht sie mit dem Vorrat ab.
 * Bausteine mit vorgekochtem Vorrat (`prepItemId`, genug Portionen) entfallen ganz.
 */
export function comboShoppingList(
  entries: readonly ComboEntry[],
  catalog: Catalog,
  stock: readonly Pick<PrepItem, 'id' | 'name' | 'portionsAvailable' | 'deletedAt'>[] = [],
): { items: ComboShoppingItem[]; fromPrep: { block: BuildingBlock; portions: number }[] } {
  const items = new Map<string, ComboShoppingItem>()
  const prepNeed = new Map<string, { block: BuildingBlock; portions: number }>()
  const activeStock = stock.filter((s) => !s.deletedAt && s.portionsAvailable > 0)
  const stockById = new Map(activeStock.map((s) => [s.id, s]))

  const add = (name: string, amount: number, unit: string, category: ShoppingCategory, block: string) => {
    const key = `${normalizeTag(name)}|${unit}`
    const cur = items.get(key) ?? { name, amount: 0, unit, category, blocks: [] }
    cur.amount = round(cur.amount + amount)
    if (!cur.blocks.includes(block)) cur.blocks.push(block)
    items.set(key, cur)
  }

  // Vorgekochte Bausteine zuerst gegen den Vorrat buchen
  const remaining = new Map(activeStock.map((s) => [s.id, s.portionsAvailable]))
  for (const e of entries) {
    for (const b of pickedBlocks(e.picks, catalog)) {
      const factor = focusFactor(e.focus, b.slot) * e.servings
      const left = b.prepItemId ? remaining.get(b.prepItemId) ?? 0 : 0
      if (b.prepItemId && stockById.has(b.prepItemId) && left >= e.servings) {
        remaining.set(b.prepItemId, left - e.servings)
        const cur = prepNeed.get(b.id) ?? { block: b, portions: 0 }
        cur.portions += e.servings
        prepNeed.set(b.id, cur)
        continue
      }
      for (const ing of b.ingredients) add(ing.name, ing.amount * factor, ing.unit, ing.category, b.name)
    }
    if (e.spice > 0) add('Chiliflocken', 0.25 * e.spice * e.servings, 'TL', 'Gewürze', 'Schärfe')
  }

  const stockNames = activeStock.map((s) => ({ name: s.name, key: normalizeTag(s.name) }))
  const list = [...items.values()].map((it) => {
    const word = normalizeTag(it.name.split(/[ (]/)[0] ?? it.name)
    const hit = word.length > 2 ? stockNames.find((s) => s.key.includes(word)) : undefined
    return hit ? { ...it, inStock: hit.name } : it
  })
  list.sort((a, b) => a.category.localeCompare(b.category, 'de') || a.name.localeCompare(b.name, 'de'))
  return { items: list, fromPrep: [...prepNeed.values()] }
}

const fmtAmount = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/**
 * Einkaufszeilen eines Tellers für „Eigene Artikel“ der Einkaufsliste,
 * z. B. „150 g Jasminreis (Dienstags-Bowl)“. Vorgekochte Bausteine im Vorrat entfallen.
 */
export function comboShoppingLines(
  entry: ComboEntry,
  label: string,
  catalog: Catalog,
  stock: readonly Pick<PrepItem, 'id' | 'name' | 'portionsAvailable' | 'deletedAt'>[] = [],
): string[] {
  return comboShoppingList([entry], catalog, stock).items.map((i) => `${fmtAmount(i.amount)} ${i.unit} ${i.name} (${label})`)
}
