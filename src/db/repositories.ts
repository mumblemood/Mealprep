import type { PlannedMeal, PrepConsumption, PrepItem, Recipe, ShoppingCheck } from '../types'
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

// ---------- Wochenplan ----------

export async function listMealsInRange(from: string, to: string, db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  const rows = await db.plannedMeals.where('date').between(from, to, true, true).toArray()
  return rows.filter(isActive)
}

export async function listAllMeals(db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  return (await db.plannedMeals.toArray()).filter(isActive)
}

export async function savePlannedMeal(meal: Omit<PlannedMeal, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.plannedMeals.put({ ...meal, updatedAt: nowISO() })
}

export async function deletePlannedMeal(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.plannedMeals.update(id, { deletedAt: now, updatedAt: now })
}

/**
 * Markiert eine Mahlzeit als gekocht und bucht – falls aktiviert und vorhanden –
 * die Pre-Prep-Basen aus dem Tresor ab.
 */
export async function markMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<PrepConsumption[]> {
  return db.transaction('rw', db.plannedMeals, db.recipes, db.prepItems, async () => {
    const meal = await db.plannedMeals.get(id)
    if (!meal || meal.cookedAt) return []
    const recipe = await db.recipes.get(meal.recipeId)
    const now = nowISO()
    const consumed: PrepConsumption[] = []
    if (meal.usePrepBase && recipe) {
      for (const base of recipe.usablePrepBases) {
        const item = await db.prepItems.get(base.prepItemId)
        const need = base.unitsPerServing * meal.servings
        if (!item || item.deletedAt || item.portionsAvailable < need) continue
        await db.prepItems.update(item.id, { portionsAvailable: item.portionsAvailable - need, updatedAt: now })
        consumed.push({ prepItemId: item.id, units: need })
      }
    }
    await db.plannedMeals.update(id, { cookedAt: now, consumedPrep: consumed, updatedAt: now })
    return consumed
  })
}

/** Macht „gekocht“ rückgängig und bucht die Basen zurück in den Tresor. */
export async function unmarkMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.plannedMeals, db.prepItems, async () => {
    const meal = await db.plannedMeals.get(id)
    if (!meal?.cookedAt) return
    const now = nowISO()
    for (const c of meal.consumedPrep ?? []) {
      const item = await db.prepItems.get(c.prepItemId)
      if (item) await db.prepItems.update(item.id, { portionsAvailable: item.portionsAvailable + c.units, updatedAt: now })
    }
    const { cookedAt: _c, consumedPrep: _p, ...rest } = meal
    await db.plannedMeals.put({ ...rest, updatedAt: now })
  })
}

// ---------- Einkaufsliste ----------

export async function setShoppingChecked(key: string, checked: boolean, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  const check: ShoppingCheck = { id: key, checked, updatedAt: nowISO() }
  await db.shoppingChecks.put(check)
  return check
}

export async function clearShoppingChecks(keys: string[], db: MealMatrixDB = defaultDb): Promise<ShoppingCheck[]> {
  const now = nowISO()
  const checks = keys.map((id) => ({ id, checked: false, updatedAt: now }))
  await db.shoppingChecks.bulkPut(checks)
  return checks
}
