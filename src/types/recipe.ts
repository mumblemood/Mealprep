import type { ID, ShoppingCategory, SyncMeta } from './common'
import type { Course, RecipePairing } from './menu'

/** Ernährung der Basis (ohne Add-ons). Fleisch zusammen mit Fisch gilt als Fleisch. */
export const BASE_DIETS = ['vegetarian', 'vegan', 'meat', 'fish'] as const
export type BaseDiet = (typeof BASE_DIETS)[number]

export const BASE_DIET_LABELS: Record<BaseDiet, string> = {
  vegetarian: 'vegetarisch',
  vegan: 'vegan',
  meat: 'mit Fleisch',
  fish: 'mit Fisch',
}

/**
 * Gericht = vollständige Mahlzeit (Standard). Baustein = fertige Komponente, die
 * direkt auf den Teller kommt (Reis, Sauce, Beilage, Brot …). Kochbasis = wird im
 * Topf mitgekocht und nicht allein gegessen (Geschmackswürfel, Currypaste, Brühe …).
 * Tafel = gemeinsames Essen aus mehreren Bausteinen und einzelnen Zutaten
 * (Raclette, Fondue, Tapas, Grillabend), Mengen pro Person.
 */
export type RecipeKind = 'dish' | 'component' | 'base' | 'platter'

export const RECIPE_KIND_LABELS: Record<RecipeKind, string> = {
  dish: 'Gericht',
  component: 'Baustein',
  base: 'Kochbasis',
  platter: 'Tafel',
}

/** Ein Baustein-Rezept, das zu einer Tafel gehört. */
export interface PlatterComponent {
  recipeId: ID
  /** Portionen des Bausteins je Portion (Person) der Tafel. */
  portionsPerServing: number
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
  /** Verbrauchte Vorrats-Einheiten pro Rezept-Portion. */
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

/** Herkunft eines Rezepts (Kochbuch, Website, Video, eigenes Rezept). */
export interface RecipeSource {
  /** Wer/was, z. B. „Life by Mike G“ oder „Ethan Chlebowski (Cookwell)“. */
  name: string
  /** Link zur Originalseite, falls vorhanden. */
  url?: string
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
  /** Gericht, Baustein, Kochbasis oder Tafel; fehlt es, gilt das Rezept als Gericht. */
  kind?: RecipeKind
  /** Nur bei Bausteinen: taugt auch als Kochbasis (z. B. Pesto) und steht in beiden Listen. */
  alsoBase?: boolean
  /** Nur bei Tafeln: Bausteine, die mit auf den Tisch kommen. */
  components?: PlatterComponent[]
  /** Gang im Menü (Vorspeise/Hauptspeise); fehlt er, wird er aus Typ und Tags geschätzt. */
  course?: Course
  /** Optionale Paarungs-Hinweise für Menüs. */
  pairing?: RecipePairing
  /** Tipps & Tricks zum Rezept, ein Tipp pro Zeile. */
  tips?: string
  /** Favorit in der Rezeptbibliothek (Herz). */
  favorite?: boolean
  /**
   * Quelle. Fehlt sie, liest die App eine „Quelle: …“-Angabe am Ende der
   * Beschreibung (so liefern es die Importdateien), siehe `recipeSource`.
   */
  source?: RecipeSource
}
