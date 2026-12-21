import type { Recipe, RecipeKind } from '../types'

/** Tags, die ein vollständiges Gericht kennzeichnen. */
const DISH_TAGS = new Set([
  'Hauptgericht', 'Frühstück', 'Bowl', 'Sandwich', 'Burger', 'Wrap', 'Taco', 'Pasta', 'Nudeln', 'Pizza', 'Curry',
  'Suppe', 'Eintopf', 'Auflauf', 'Salat', 'Dessert', 'Getränk', 'Snack', 'Reis',
])
/** Tags, die einen Baustein kennzeichnen. */
const COMPONENT_TAGS = new Set(['Grundrezept', 'Sauce', 'Dip', 'Beilage', 'Brot', 'Gewürze', 'Fermentation', 'Gebäck'])

export function recipeKind(recipe: Pick<Recipe, 'kind'>): RecipeKind {
  return recipe.kind ?? 'dish'
}

/**
 * Schätzt den Typ aus den Tags: Baustein, wenn ein Baustein-Tag dasteht
 * (Sauce, Grundrezept, Beilage …) und kein Gericht-Tag (Hauptgericht, Bowl …).
 * Im Zweifel Gericht.
 */
export function guessRecipeKind(recipe: Pick<Recipe, 'tags'>): RecipeKind {
  const isComponent = recipe.tags.some((t) => COMPONENT_TAGS.has(t)) && !recipe.tags.some((t) => DISH_TAGS.has(t))
  return isComponent ? 'component' : 'dish'
}

export type SortMode = 'random' | 'az' | 'time' | 'stock'

export const SORT_LABELS: Record<SortMode, string> = {
  random: 'Zufällig',
  az: 'A–Z',
  time: 'Schnellste zuerst',
  stock: 'Meiste aus Vorrat',
}

/** Stabiler Pseudo-Zufallswert je Rezept und Mischung (FNV-1a), damit die Liste beim Filtern nicht springt. */
export function shuffleRank(id: string, seed: number): number {
  let h = (2166136261 ^ seed) >>> 0
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h
}
