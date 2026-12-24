import { MEAL_SLOTS, type CourseShares, type ISODate, type PlannedMeal, type PrepItem, type Recipe } from '../types'
import { portionShares } from './starters'

export interface PrepAllocation {
  prepItemId: string
  /** Benötigte Vorrats-Einheiten für diese Mahlzeit. */
  need: number
  /** Noch verfügbar, nachdem frühere Mahlzeiten reserviert haben. */
  availableBefore: number
  covered: boolean
}

/** Chronologische Sortierung: Datum, dann Mittag vor Abend. */
export function compareMeals(a: Pick<PlannedMeal, 'date' | 'slot'>, b: Pick<PlannedMeal, 'date' | 'slot'>): number {
  return a.date.localeCompare(b.date) || MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot)
}

/**
 * Verteilt den Vorrats-Bestand chronologisch auf die (noch nicht gekochten)
 * Mahlzeiten mit aktivem „Baukasten-Basis verwenden“. Mahlzeiten vor `today`
 * reservieren nichts und werden nur gegen den Gesamtbestand geprüft.
 * Mit Vorspeise zählt die verkleinerte Menge (`portionShares`).
 * Eine Basis gilt pro Mahlzeit ganz oder gar nicht als abgedeckt.
 */
export function allocatePrep(
  meals: PlannedMeal[],
  recipes: ReadonlyMap<string, Recipe>,
  stock: ReadonlyMap<string, Pick<PrepItem, 'portionsAvailable'>>,
  today: ISODate,
  courseShares?: CourseShares,
): Map<string, PrepAllocation[]> {
  const remaining = new Map([...stock].map(([id, p]) => [id, p.portionsAvailable]))
  const result = new Map<string, PrepAllocation[]>()
  const shares = portionShares(meals, recipes, courseShares)
  const relevant = meals.filter((m) => m.usePrepBase && !m.cookedAt && !m.deletedAt).sort(compareMeals)
  for (const meal of relevant) {
    const recipe = recipes.get(meal.recipeId)
    if (!recipe) continue
    const reserve = meal.date >= today
    const allocations = recipe.usablePrepBases.map((base) => {
      const need = base.unitsPerServing * meal.servings * (shares.get(meal.id) ?? 1)
      const availableBefore = reserve ? (remaining.get(base.prepItemId) ?? 0) : (stock.get(base.prepItemId)?.portionsAvailable ?? 0)
      const covered = need > 0 && availableBefore >= need
      if (covered && reserve) remaining.set(base.prepItemId, availableBefore - need)
      return { prepItemId: base.prepItemId, need, availableBefore, covered }
    })
    result.set(meal.id, allocations)
  }
  return result
}

/** IDs der Basen, die für diese Mahlzeit tatsächlich verwendet werden. */
export function coveredBaseIds(allocations: PrepAllocation[] | undefined): Set<string> {
  return new Set((allocations ?? []).filter((a) => a.covered).map((a) => a.prepItemId))
}

/** Anzeigename einer geplanten Mahlzeit: freies Gericht, Baukasten-Teller oder Rezept (`''`, wenn das Rezept fehlt). */
export function plannedMealName(meal: Pick<PlannedMeal, 'custom' | 'combo' | 'recipeId'>, recipes: ReadonlyMap<string, Pick<Recipe, 'name'>>): string {
  return meal.custom?.name ?? meal.combo?.name ?? recipes.get(meal.recipeId)?.name ?? ''
}
