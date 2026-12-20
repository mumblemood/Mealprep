import type { Ingredient, Lane, RecipeStep, ShoppingCategory } from '../types'

/** Kurzschreibweisen für Seed-Rezepte. */
export function ing(
  id: string,
  name: string,
  amount: number,
  unit: string,
  category: ShoppingCategory,
  coveredByPrepBaseId?: string,
): Ingredient {
  return coveredByPrepBaseId
    ? { id, name, amount, unit, category, coveredByPrepBaseId }
    : { id, name, amount, unit, category }
}

export function step(
  id: string,
  lane: Lane,
  startMinute: number,
  durationMinutes: number,
  title: string,
  description: string,
  dependsOn: string[] = [],
  extra: Pick<RecipeStep, 'skippableWithPrepBaseId' | 'isAddonStep' | 'addonId'> = {},
): RecipeStep {
  return { id, lane, startMinute, durationMinutes, title, description, dependsOn, ...extra }
}
