import Dexie, { type EntityTable } from 'dexie'
import type { AppSettings, MetaEntry, PlannedMeal, PrepItem, Recipe, SavedCombo, ShoppingCheck, ShoppingExtra, StockBatch } from '../types'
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
  shoppingExtras!: EntityTable<ShoppingExtra, 'id'>
  settings!: EntityTable<AppSettings, 'id'>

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
    // v4: eigene Einträge und Fotos auf der Einkaufsliste; gemeinsame Haushalts-Einstellungen.
    this.version(4).stores({ shoppingExtras: 'id, createdAt, updatedAt', settings: 'id, updatedAt' })
  }
}

export const db = new MealMatrixDB()
