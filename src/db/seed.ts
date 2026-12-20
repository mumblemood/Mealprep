import { createInitialPrepItems, createInitialRecipes } from '../seed/initialData'
import { createBaukastenPrepItems, createBaukastenRecipes } from '../seed/baukasten'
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

export const BAUKASTEN_META_KEY = 'seededBaukasten'

/**
 * Ergänzt einmalig das Baukasten-Paket (Bausteine nach Ethan Chlebowski + Rezepte),
 * auch in bestehenden Datenbanken. Vorhandene Einträge mit gleicher ID – auch
 * gelöschte oder per Sync bereits angekommene – bleiben unangetastet.
 * Die Bausteine starten ohne Bestand.
 * @returns Anzahl neu angelegter Einträge (Bausteine + Rezepte).
 */
export async function seedBaukastenIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.prepItems, db.recipes, db.meta], async () => {
    if (await db.meta.get(BAUKASTEN_META_KEY)) return 0
    const items = createBaukastenPrepItems(today)
    const recipes = createBaukastenRecipes(today)
    const existingItems = await db.prepItems.bulkGet(items.map((i) => i.id))
    const existingRecipes = await db.recipes.bulkGet(recipes.map((r) => r.id))
    const newItems = items.filter((_, n) => !existingItems[n])
    const newRecipes = recipes.filter((_, n) => !existingRecipes[n])
    await db.prepItems.bulkAdd(newItems)
    await db.recipes.bulkAdd(newRecipes)
    await db.meta.put({ key: BAUKASTEN_META_KEY, value: today.toISOString() })
    return newItems.length + newRecipes.length
  })
}
