import Dexie, { type EntityTable } from 'dexie'
import type { MetaEntry, PlannedMeal, PrepItem, Recipe, SavedCombo, ShoppingCheck, StockBatch, StockMovement } from '../types'
import { legacyMovementFor } from '../lib/stock'
import { initialBatchFor } from './stockMigration'

export const DB_NAME = 'mealmatrix'

/**
 * Lokale IndexedDB-Datenbank – primärer Datenspeicher (local-first).
 * Schema-Änderungen immer als neue `version(n)` mit Upgrade-Funktion anlegen,
 * niemals bestehende Versionen ändern.
 */
export class MealMatrixDB extends Dexie {
  prepItems!: EntityTable<PrepItem, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  plannedMeals!: EntityTable<PlannedMeal, 'id'>
  shoppingChecks!: EntityTable<ShoppingCheck, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>
  stockBatches!: EntityTable<StockBatch, 'id'>
  savedCombos!: EntityTable<SavedCombo, 'id'>
  stockMovements!: EntityTable<StockMovement, 'id'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      prepItems: 'id, name, category, frozenDate, updatedAt',
      recipes: 'id, name, baseDiet, updatedAt',
      plannedMeals: 'id, date, [date+slot], recipeId, updatedAt',
      shoppingChecks: 'id, updatedAt',
      meta: 'key',
    })
    // v2: Einlagerungen (Chargen). Bestehender Bestand wird zu je einer Einlagerung
    // mit deterministischer ID, damit mehrere Geräte beim Upgrade dieselbe Charge erzeugen.
    this.version(2)
      .stores({ stockBatches: 'id, itemId, location, expiresOn, updatedAt' })
      .upgrade(async (tx) => {
        const items = (await tx.table('prepItems').toArray()) as PrepItem[]
        const batches = items.filter((i) => !i.deletedAt && i.portionsAvailable > 0).map(initialBatchFor)
        await tx.table('stockBatches').bulkPut(batches)
        await tx
          .table('prepItems')
          .toCollection()
          .modify((item: PrepItem) => {
            item.kind ??= 'prep'
          })
      })
    // v3: Bauküche – gespeicherte Baustein-Kombinationen (Rezeptbuch).
    this.version(3).stores({ savedCombos: 'id, name, updatedAt' })
    // v5: Bewegungsbuch für den Haushalts-Sync. Bisherige Entnahmen (Rest < Anfang)
    // werden je Einlagerung zu einer Korrektur mit deterministischer ID.
    // (v4 gehört zu den Haushalts-Einstellungen.)
    this.version(5)
      .stores({ stockMovements: 'id, batchId, itemId, mealId, updatedAt' })
      .upgrade(async (tx) => {
        const batches = (await tx.table('stockBatches').toArray()) as StockBatch[]
        const movements = batches.filter((b) => !b.deletedAt).flatMap((b) => legacyMovementFor(b) ?? [])
        await tx.table('stockMovements').bulkPut(movements)
      })
  }
}

export const db = new MealMatrixDB()
