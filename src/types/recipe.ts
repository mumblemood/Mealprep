import type { ID, ShoppingCategory, SyncMeta } from './common'

export type BaseDiet = 'vegetarian' | 'vegan'

/**
 * Gericht = vollständige Mahlzeit (Standard). Baustein = Komponente nach dem
 * Baukasten-Prinzip (Sauce, Grundrezept, Beilage, Brot …), die in Gerichten steckt.
 */
export type RecipeKind = 'dish' | 'component'

export const RECIPE_KIND_LABELS: Record<RecipeKind, string> = {
  dish: 'Gericht',
  component: 'Baustein',
}

/** Parallele Bahnen im Swimlane-Kochmodus. */
export const LANES = ['prep', 'stove', 'oven', 'finish'] as const
export type Lane = (typeof LANES)[number]

export const LANE_LABELS: Record<Lane, string> = {
  prep: 'Vorbereitung',
  stove: 'Herd / Pfanne',
  oven: 'Airfryer / Ofen',
  finish: 'Ruhen / Finish',
}

export interface Ingredient {
  id: ID
  name: string
  /** Menge bezogen auf `Recipe.servings` (bzw. pro Portion bei Add-ons). */
  amount: number
  /** z. B. "g", "ml", "Stk", "EL", "TL", "Bund", "Prise". */
  unit: string
  category: ShoppingCategory
  /**
   * Wenn gesetzt: Diese Zutat steckt bereits in der Baukasten-Basis und muss
   * nicht gekauft werden, sobald die Basis im Plan aktiv & vorhanden ist.
   */
  coveredByPrepBaseId?: ID
}

/** Optionale Erweiterung (meist Fleisch/Käse) – pro Portion gerechnet. */
export interface RecipeAddon {
  id: ID
  name: string
  /** Zutatenmengen pro Add-on-Portion. */
  ingredients: Ingredient[]
}

/** Ein Baukasten-Item, das in diesem Rezept verwendet werden kann. */
export interface RecipePrepBase {
  prepItemId: ID
  /** Verbrauchte Tresor-Einheiten pro Rezept-Portion. */
  unitsPerServing: number
}

export interface RecipeStep {
  id: ID
  lane: Lane
  /** Geplanter Start in Minuten ab Kochbeginn (ohne Baukasten-Abkürzungen). */
  startMinute: number
  durationMinutes: number
  title: string
  description: string
  /** IDs von Schritten, die vorher abgeschlossen sein müssen. */
  dependsOn: ID[]
  /** Entfällt, wenn diese Baukasten-Basis aktiv ist. */
  skippableWithPrepBaseId?: ID
  /** Gehört zu einem optionalen Add-on. */
  isAddonStep?: boolean
  /** Welches Add-on – nur relevant, wenn `isAddonStep`. */
  addonId?: ID
}

export interface Recipe extends SyncMeta {
  id: ID
  name: string
  description: string
  baseDiet: BaseDiet
  /** Portionen, auf die sich `ingredients` beziehen. */
  servings: number
  tags: string[]
  ingredients: Ingredient[]
  optionalAddons: RecipeAddon[]
  usablePrepBases: RecipePrepBase[]
  steps: RecipeStep[]
  /**
   * Rezeptbild: http(s)-URL (z. B. Bild der Quelle) oder eigenes Foto als
   * `data:image/…`-URL. Fehlt es, zeigt die App ein generiertes Platzhalterbild.
   */
  imageUrl?: string
  /** Gericht oder Baustein; fehlt es, gilt das Rezept als Gericht. */
  kind?: RecipeKind
  /** Favorit in der Rezeptbibliothek (Herz). */
  favorite?: boolean
}
