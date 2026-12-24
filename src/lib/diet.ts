import { DIET_FILTER_LABELS, type DietFilter, type Recipe } from '../types'
import { MEAT_ORIGINAL_TAG } from './recipeTags'

/**
 * Ernährungs-Vorfilter einer Person (Optionen → Ernährung). Er bestimmt nur, was
 * zur Auswahl vorgeschlagen wird – Wochenplan und Einkaufsliste bleiben vollständig,
 * auch wenn andere im Haushalt etwas Unpassendes einplanen.
 */
export function normalizeDiet(raw: unknown): DietFilter {
  return raw === 'vegetarian' || raw === 'vegan' ? raw : 'all'
}

/**
 * Passt das Rezept zum Vorfilter? Jede Basis ist vegetarisch (`baseDiet`), deshalb
 * zählt das Original: Umgebaute Fleisch- und Fischgerichte fallen heraus.
 * „Vegetarisch“ schließt vegane Rezepte ein.
 */
export function recipeFitsDiet(recipe: Pick<Recipe, 'baseDiet' | 'tags'>, diet: DietFilter): boolean {
  if (diet === 'all') return true
  if (recipe.tags.includes(MEAT_ORIGINAL_TAG)) return false
  return diet === 'vegetarian' || recipe.baseDiet === 'vegan'
}

export const recipesForDiet = <R extends Pick<Recipe, 'baseDiet' | 'tags'>>(recipes: readonly R[], diet: DietFilter): R[] =>
  recipes.filter((r) => recipeFitsDiet(r, diet))

/** „Nur vegetarisch“ / „Nur vegan“ für Chips und Hinweise. */
export const onlyDietLabel = (diet: DietFilter) => (diet === 'all' ? DIET_FILTER_LABELS.all : `Nur ${DIET_FILTER_LABELS[diet].toLowerCase()}`)

/**
 * Wirksamer Schalter der Bauküche: Die Auswahl im Entwurf gilt, bis sich der
 * persönliche Vorfilter ändert – dann gilt wieder der Vorfilter.
 */
export function draftDiet(draft: { diet?: DietFilter; baseDiet?: DietFilter }, mine: DietFilter | undefined): DietFilter {
  if (mine === undefined || (draft.baseDiet ?? 'all') === mine) return draft.diet ?? 'all'
  return mine
}
