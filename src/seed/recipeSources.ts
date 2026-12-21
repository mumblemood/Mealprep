import type { RecipeSource } from '../types'
import { BAUKASTEN_RECIPE_IDS } from './baukasten'

const ETHAN = 'Ethan Chlebowski (Cookwell)'
const cookwell = (slug: string): RecipeSource => ({ name: ETHAN, url: `https://app.cookwell.com/recipe/${slug}` })

/**
 * Baukasten-Rezept → ID des importierten Cookwell-Originals (`cw-<slug>`).
 * Ist das Original in der Bibliothek, geht das Baukasten-Rezept darin auf
 * (siehe `absorbBaukastenOriginals`).
 */
export const BAUKASTEN_ORIGINAL_IDS: Readonly<Record<string, string>> = {
  [BAUKASTEN_RECIPE_IDS.teriyaki]: 'cw-teriyaki-chicken-and-cucumber-rice-bowl',
  [BAUKASTEN_RECIPE_IDS.gochujang]: 'cw-gochujang-chicken-stir-fry-bowl',
  [BAUKASTEN_RECIPE_IDS.banhMi]: 'cw-banh-mi-rice-bowl',
  [BAUKASTEN_RECIPE_IDS.fajita]: 'cw-chicken-fajita-bowl',
  [BAUKASTEN_RECIPE_IDS.kartoffel]: 'cw-chili-cheese-baked-potato',
  [BAUKASTEN_RECIPE_IDS.korma]: 'cw-vegetable-korma',
}

/** Quellen der Baukasten-Rezepte: das Cookwell-Original, auf dem sie beruhen. */
const BAUKASTEN_SOURCES: Record<string, RecipeSource> = {
  [BAUKASTEN_RECIPE_IDS.teriyaki]: cookwell('teriyaki-chicken-and-cucumber-rice-bowl'),
  [BAUKASTEN_RECIPE_IDS.gochujang]: cookwell('gochujang-chicken-stir-fry-bowl'),
  [BAUKASTEN_RECIPE_IDS.banhMi]: cookwell('banh-mi-rice-bowl'),
  [BAUKASTEN_RECIPE_IDS.fajita]: cookwell('chicken-fajita-bowl'),
  [BAUKASTEN_RECIPE_IDS.kartoffel]: cookwell('chili-cheese-baked-potato'),
  [BAUKASTEN_RECIPE_IDS.korma]: cookwell('vegetable-korma'),
}

/** Eigene Rezepte der App (Beispiele, Bausteine, Tafel). */
export const APP_SOURCE: RecipeSource = { name: 'Bauküche' }

/**
 * Quelle eines eingebauten Rezepts (ID `recipe-…`): Baukasten-Rezepte nach
 * Ethan Chlebowski mit Link aufs Original, alle übrigen sind Rezepte der App.
 */
export function builtinRecipeSource(id: string): RecipeSource | undefined {
  if (BAUKASTEN_SOURCES[id]) return BAUKASTEN_SOURCES[id]
  if (id.startsWith('recipe-bk-')) return { name: ETHAN }
  return id.startsWith('recipe-') ? APP_SOURCE : undefined
}
