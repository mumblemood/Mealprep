import { nowISO } from '../lib/dates'
import { deriveItemFields } from '../lib/stock'
import type { MealMatrixDB } from './database'

/**
 * Berechnet `portionsAvailable`/`frozenDate` der Lebensmittel aus ihren Einlagerungen.
 * Muss innerhalb einer Transaktion über `prepItems` und `stockBatches` laufen.
 * @param touch `updatedAt` setzen (lokale Änderung) oder nicht (Abgleich nach Merge).
 */
export async function recomputeStock(db: MealMatrixDB, itemIds: string[], { touch }: { touch: boolean }): Promise<void> {
  for (const id of new Set(itemIds)) {
    const item = await db.prepItems.get(id)
    if (!item) continue
    const batches = await db.stockBatches.where('itemId').equals(id).toArray()
    const changes = deriveItemFields(item, batches)
    if (changes) await db.prepItems.update(id, touch ? { ...changes, updatedAt: nowISO() } : changes)
  }
}
