import { batchQuantity, deriveItemFields, legacyMovementFor } from '../lib/stock'
import type { MealMatrixDB } from './database'

/**
 * Abgeleitete Bestände neu berechnen – immer ohne neues `updatedAt`:
 * 1. Menge jeder betroffenen Einlagerung aus Anfangsmenge + Bewegungen,
 * 2. `portionsAvailable`/`frozenDate` der Lebensmittel aus ihren Einlagerungen.
 * Jedes Gerät berechnet aus denselben Bewegungen dasselbe Ergebnis, deshalb
 * werden diese Felder nie als eigene Änderung synchronisiert.
 * Muss innerhalb einer Transaktion über `prepItems`, `stockBatches` und `stockMovements` laufen.
 */
export async function recomputeStock(db: MealMatrixDB, itemIds: string[]): Promise<void> {
  for (const id of new Set(itemIds)) {
    const batches = await db.stockBatches.where('itemId').equals(id).toArray()
    const movements = await db.stockMovements.where('itemId').equals(id).toArray()
    for (const batch of batches) {
      const quantity = batchQuantity(batch, movements)
      if (quantity !== batch.quantity) {
        await db.stockBatches.update(batch.id, { quantity })
        batch.quantity = quantity
      }
    }
    const item = await db.prepItems.get(id)
    if (!item) continue
    const changes = deriveItemFields(item, batches)
    if (changes) await db.prepItems.update(id, changes)
  }
}

/**
 * Übernimmt Einlagerungen ohne Bewegungen (Altdaten, alte Sicherungen, Geräte
 * mit älterer App-Version), deren Restmenge von der Anfangsmenge abweicht.
 */
export async function adoptLegacyBatches(db: MealMatrixDB, batchIds: string[]): Promise<void> {
  for (const id of new Set(batchIds)) {
    const batch = await db.stockBatches.get(id)
    if (!batch || batch.deletedAt) continue
    if ((await db.stockMovements.where('batchId').equals(id).count()) > 0) continue
    const movement = legacyMovementFor(batch)
    if (movement) await db.stockMovements.put(movement)
  }
}
