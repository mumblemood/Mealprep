import type { Ingredient, Recipe } from '../types'
import { normalizeSearch } from './recipeSearch'

/**
 * Ein eingebautes Baukasten-Rezept geht in seinem importierten Original auf:
 * Das Original übernimmt die Baukasten-Basen (vorgekochte Bausteine aus dem
 * Vorrat) und markiert gleichnamige Zutaten als „steckt in der Basis“, damit
 * Einkaufsliste und Planer die Abkürzung kennen. Name, Zutaten und Schritte
 * des Originals bleiben, wie sie sind.
 */
export function absorbBaukastenRecipe(original: Recipe, builtin: Recipe): Recipe {
  const bases = [...original.usablePrepBases]
  for (const b of builtin.usablePrepBases) if (!bases.some((x) => x.prepItemId === b.prepItemId)) bases.push(b)

  const covered = new Map<string, string>()
  for (const i of builtin.ingredients) if (i.coveredByPrepBaseId) covered.set(ingredientKey(i.name), i.coveredByPrepBaseId)
  const ingredients = original.ingredients.map((i): Ingredient => {
    if (i.coveredByPrepBaseId) return i
    const base = covered.get(ingredientKey(i.name))
    return base ? { ...i, coveredByPrepBaseId: base } : i
  })

  const tags = original.tags.includes('Baukasten') ? original.tags : [...original.tags, 'Baukasten']
  return { ...original, usablePrepBases: bases, ingredients, tags }
}

/** Vergleichsschlüssel für Zutaten: erstes Wort ohne Zusätze („Jasminreis, gekocht“ → „jasminreis“). */
export function ingredientKey(name: string): string {
  return normalizeSearch(name.replace(/\(.*?\)/g, ' ').split(',')[0] ?? '').trim()
}
