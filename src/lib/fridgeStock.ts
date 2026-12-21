import type { PrepItem, StockBatch } from '../types'
import { stockNameTags, type Catalog } from './combo'
import type { ShelfInfo } from './prepStatus'
import { compareByUrgency, getBatchShelfInfo, isBatchActive } from './stock'

/** Ein Lebensmittel aus dem Vorrat, wie es der Kühlschrank-Radar zeigt. */
export interface RadarStockItem {
  item: PrepItem
  /** Haltbarkeit der dringendsten Einlagerung. */
  shelf: ShelfInfo
  /** Summe der aktiven Einlagerungen. */
  quantity: number
  /** Passende Radar-Stichworte (leer = passt zu keinem Baustein). */
  tags: string[]
}

/**
 * Vorrat für den Kühlschrank-Radar: je Lebensmittel die dringendste aktive
 * Einlagerung, abgelaufene und bald ablaufende zuerst.
 */
export function radarStock(
  batches: readonly StockBatch[],
  items: ReadonlyMap<string, PrepItem>,
  catalog: Catalog,
  today: Date = new Date(),
): RadarStockItem[] {
  const byItem = new Map<string, RadarStockItem>()
  for (const batch of batches) {
    const item = items.get(batch.itemId)
    if (!item || item.deletedAt || !isBatchActive(batch)) continue
    const shelf = getBatchShelfInfo(batch, today)
    const current = byItem.get(item.id)
    if (!current) {
      byItem.set(item.id, { item, shelf, quantity: batch.quantity, tags: stockNameTags(item.name, catalog) })
      continue
    }
    current.quantity += batch.quantity
    if (compareByUrgency({ shelf }, current) < 0) current.shelf = shelf
  }
  return [...byItem.values()].sort((a, b) => compareByUrgency(a, b) || a.item.name.localeCompare(b.item.name, 'de'))
}

/** Stichworte aller Lebensmittel, die bald ablaufen oder abgelaufen sind. */
export function urgentRadarTags(stock: readonly RadarStockItem[]): string[] {
  return [...new Set(stock.filter((s) => s.shelf.status !== 'fresh').flatMap((s) => s.tags))]
}
