import type { PrepItem, Recipe } from '../types'
import { nowISO } from '../lib/dates'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Nur nicht gelöschte Einträge (Soft-Delete für den Sync). */
export const isActive = (row: { deletedAt?: string }) => !row.deletedAt

// ---------- Pre-Prep-Tresor ----------

export async function listPrepItems(db: MealMatrixDB = defaultDb): Promise<PrepItem[]> {
  const rows = await db.prepItems.orderBy('name').toArray()
  return rows.filter(isActive)
}

export async function savePrepItem(item: Omit<PrepItem, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.prepItems.put({ ...item, updatedAt: nowISO() })
}

/** Ändert den Bestand um `delta`, nie unter 0. */
export async function adjustPrepPortions(id: string, delta: number, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, async () => {
    const item = await db.prepItems.get(id)
    if (!item) return
    const portionsAvailable = Math.max(0, Math.round((item.portionsAvailable + delta) * 100) / 100)
    await db.prepItems.update(id, { portionsAvailable, updatedAt: nowISO() })
  })
}

export async function deletePrepItem(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.prepItems.update(id, { deletedAt: now, updatedAt: now })
}

// ---------- Rezepte ----------

export async function listRecipes(db: MealMatrixDB = defaultDb): Promise<Recipe[]> {
  const rows = await db.recipes.orderBy('name').toArray()
  return rows.filter(isActive)
}

export async function saveRecipe(recipe: Omit<Recipe, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  const { deletedAt: _ignored, ...rest } = recipe as Recipe
  await db.recipes.put({ ...rest, updatedAt: nowISO() })
}

export async function deleteRecipe(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.recipes.update(id, { deletedAt: now, updatedAt: now })
}

/** Importiert Rezepte; bestehende IDs werden überschrieben. */
export async function importRecipes(recipes: Recipe[], db: MealMatrixDB = defaultDb): Promise<number> {
  const now = nowISO()
  await db.recipes.bulkPut(recipes.map(({ deletedAt: _d, ...r }) => ({ ...r, updatedAt: now })))
  return recipes.length
}
