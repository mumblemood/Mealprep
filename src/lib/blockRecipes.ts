import type { BuildingBlock, Recipe } from '../types'

type RecipeRef = Pick<Recipe, 'id' | 'name' | 'kind' | 'deletedAt'>

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim()

/**
 * Ordnet Bausteinen der Bauküche ihr Rezept zu (Baustein-ID → Rezept-ID).
 * Vorrang hat das im Katalog hinterlegte Rezept, solange es noch existiert.
 * Sonst zählt ein eigenes Baustein-Rezept mit gleichem Namen (z. B. ein
 * importiertes „Chimichurri“). Bausteine ohne Treffer fehlen in der Map.
 */
export function blockRecipeMap(blocks: readonly BuildingBlock[], recipes: readonly RecipeRef[]): Map<string, string> {
  const active = recipes.filter((r) => !r.deletedAt)
  const ids = new Set(active.map((r) => r.id))
  const byName = new Map<string, string>()
  for (const r of active) {
    if (r.kind !== 'component') continue
    const key = normalize(r.name)
    if (!byName.has(key)) byName.set(key, r.id)
  }
  const result = new Map<string, string>()
  for (const b of blocks) {
    const id = b.recipeId && ids.has(b.recipeId) ? b.recipeId : byName.get(normalize(b.name))
    if (id) result.set(b.id, id)
  }
  return result
}
