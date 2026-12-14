import { createInitialPrepItems, createInitialRecipes } from '../seed/initialData'
import type { MealMatrixDB } from './database'

export const SEED_META_KEY = 'seededAt'

/**
 * Lädt die Seed-Daten genau einmal (beim ersten Start).
 * Gelöschte Seed-Einträge kommen dadurch nicht ungefragt zurück.
 * @returns true, wenn geseedet wurde.
 */
export async function seedIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<boolean> {
  return db.transaction('rw', db.prepItems, db.recipes, db.meta, async () => {
    const marker = await db.meta.get(SEED_META_KEY)
    if (marker) return false
    await db.prepItems.bulkPut(createInitialPrepItems(today))
    await db.recipes.bulkPut(createInitialRecipes(today))
    await db.meta.put({ key: SEED_META_KEY, value: today.toISOString() })
    return true
  })
}
