import type { Course, PlannedMeal, Recipe } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { portionShares, starterMealFor } from '../lib/starters'
import { getCourseShares } from './preferences'
import { db as defaultDb, type MealMatrixDB } from './database'

/**
 * Ergänzt zu einer geplanten Mahlzeit (mit oder ohne Rezept) eine Vorspeise im
 * selben Slot mit gleichen Portionen: als Rezept (`{ recipeId }`) oder frei (`{ custom: name }`).
 */
export async function addStarterToMeal(
  mealId: string,
  starter: { recipeId: string } | { custom: string },
  db: MealMatrixDB = defaultDb,
): Promise<PlannedMeal> {
  return db.transaction('rw', db.recipes, db.plannedMeals, async () => {
    const meal = await db.plannedMeals.get(mealId)
    if (!meal || meal.deletedAt) throw new Error('Mahlzeit nicht gefunden.')
    let source: Parameters<typeof starterMealFor>[1]
    if ('custom' in starter) {
      if (!starter.custom.trim()) throw new Error('Bitte einen Namen für die Vorspeise eingeben.')
      source = { custom: starter.custom }
    } else {
      const recipe = await db.recipes.get(starter.recipeId)
      if (!recipe || recipe.deletedAt) throw new Error('Rezept nicht gefunden.')
      source = recipe
    }
    const record: PlannedMeal = { ...starterMealFor(meal, source, newId()), updatedAt: nowISO() }
    await db.plannedMeals.put(record)
    return record
  })
}

/** Geplante Mahlzeit mit ihrem Mengen-Anteil (kleiner, wenn eine Vorspeise dazugehört). */
export async function getMealWithShare(mealId: string, db: MealMatrixDB = defaultDb): Promise<{ meal: PlannedMeal; share: number } | null> {
  const meal = await db.plannedMeals.get(mealId)
  if (!meal || meal.deletedAt) return null
  const sameDay = await db.plannedMeals.where('date').equals(meal.date).toArray()
  const recipes = (await db.recipes.bulkGet([...new Set(sameDay.map((m) => m.recipeId))])).filter((r): r is Recipe => Boolean(r))
  return { meal, share: portionShares(sameDay, new Map(recipes.map((r) => [r.id, r])), await getCourseShares(db)).get(mealId) ?? 1 }
}

/** Setzt den Gang eines Rezepts (z. B. neu angelegte Vorspeise), damit der Filter sie findet. */
export async function setRecipeCourse(recipeId: string, course: Course | undefined, db: MealMatrixDB = defaultDb): Promise<void> {
  const recipe = await db.recipes.get(recipeId)
  if (!recipe) return
  const { course: _old, ...rest } = recipe
  await db.recipes.put({ ...rest, ...(course ? { course } : {}), updatedAt: nowISO() })
}
