import type { Course, PlannedMeal } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { starterMealFor } from '../lib/starters'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Ergänzt zu einer geplanten Mahlzeit eine Vorspeise im selben Slot (gleiche Portionen). */
export async function addStarterToMeal(mealId: string, starterRecipeId: string, db: MealMatrixDB = defaultDb): Promise<PlannedMeal> {
  return db.transaction('rw', db.recipes, db.plannedMeals, async () => {
    const meal = await db.plannedMeals.get(mealId)
    if (!meal || meal.deletedAt) throw new Error('Mahlzeit nicht gefunden.')
    const starter = await db.recipes.get(starterRecipeId)
    if (!starter || starter.deletedAt) throw new Error('Rezept nicht gefunden.')
    const record: PlannedMeal = { ...starterMealFor(meal, starter, newId()), updatedAt: nowISO() }
    await db.plannedMeals.put(record)
    return record
  })
}

/** Setzt den Gang eines Rezepts (z. B. neu angelegte Vorspeise), damit der Filter sie findet. */
export async function setRecipeCourse(recipeId: string, course: Course | undefined, db: MealMatrixDB = defaultDb): Promise<void> {
  const recipe = await db.recipes.get(recipeId)
  if (!recipe) return
  const { course: _old, ...rest } = recipe
  await db.recipes.put({ ...rest, ...(course ? { course } : {}), updatedAt: nowISO() })
}
