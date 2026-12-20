import { createInitialPrepItems, createInitialRecipes } from '../seed/initialData'
import type { MealMatrixDB } from './database'
import { initialBatchFor } from './stockMigration'

export const SEED_META_KEY = 'seededAt'

/**
 * Lädt die Seed-Daten genau einmal (beim ersten Start).
 * Gelöschte Seed-Einträge kommen dadurch nicht ungefragt zurück.
 * @returns true, wenn geseedet wurde.
 */
export async function seedIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<boolean> {
  return db.transaction('rw', [db.prepItems, db.stockBatches, db.recipes, db.meta], async () => {
    const marker = await db.meta.get(SEED_META_KEY)
    if (marker) return false
    const items = createInitialPrepItems(today)
    await db.prepItems.bulkPut(items)
    await db.stockBatches.bulkPut(items.filter((i) => i.portionsAvailable > 0).map(initialBatchFor))
    await db.recipes.bulkPut(createInitialRecipes(today))
    await db.meta.put({ key: SEED_META_KEY, value: today.toISOString() })
    return true
  })
}
