import type { Recipe } from '../types'

/** Aktive Rezepte je Baukasten-Baustein (Rückwärts-Index von `usablePrepBases`). */
export function recipesByPrepItem(recipes: readonly Recipe[]): Map<string, Recipe[]> {
  const result = new Map<string, Recipe[]>()
  for (const r of recipes) {
    if (r.deletedAt) continue
    for (const b of r.usablePrepBases) {
      const list = result.get(b.prepItemId) ?? []
      if (!list.includes(r)) list.push(r)
      result.set(b.prepItemId, list)
    }
  }
  for (const list of result.values()) list.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return result
}

export interface SharedBaseRecipes {
  prepItemId: string
  /** Andere Rezepte, die denselben Baustein verwenden. */
  recipes: Recipe[]
}

/**
 * Für ein Rezept: welche anderen Rezepte teilen sich welchen Baustein?
 * Grundlage für „Passt auch zu“ – derselbe Vorrat ergibt mehrere Gerichte.
 */
export function sharedBaseRecipes(recipe: Recipe, recipes: readonly Recipe[]): SharedBaseRecipes[] {
  const index = recipesByPrepItem(recipes)
  return recipe.usablePrepBases
    .map((b) => ({ prepItemId: b.prepItemId, recipes: (index.get(b.prepItemId) ?? []).filter((r) => r.id !== recipe.id) }))
    .filter((e) => e.recipes.length > 0)
}
