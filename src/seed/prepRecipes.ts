import { BAUKASTEN_PREP_IDS, BAUKASTEN_RECIPE_IDS } from './baukasten'
import { BUILDING_BLOCKS } from './modules'

/**
 * Vorgabe-Rezepte für die Baukasten-Einträge im Vorrat: das Rezept des
 * passenden Bauküche-Bausteins, sonst die Prep-Session, die alle Baukasten-
 * Komponenten Schritt für Schritt vorkocht. Am Eintrag änderbar.
 */
export const DEFAULT_PREP_RECIPES: Readonly<Record<string, string>> = (() => {
  const map: Record<string, string> = {}
  for (const id of Object.values(BAUKASTEN_PREP_IDS)) map[id] = BAUKASTEN_RECIPE_IDS.prepSession
  for (const b of BUILDING_BLOCKS) if (b.prepItemId && b.recipeId) map[b.prepItemId] = b.recipeId
  return map
})()
