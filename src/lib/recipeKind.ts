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

/** Namen, die eine Kochbasis verraten: wird mitgekocht, nicht allein gegessen. */
const BASE_NAME = /(würfel|paste|gewürz|gewürzmischung|pulver|brühe|fond|tare|marinade|nudelpfannen-?sauce)(?![a-zäöüß])/
/** Bausteine, die man auch mitkochen kann (Pesto, Tomatensauce, Würzbutter …). */
const ALSO_BASE_NAME =
  /(pesto(?!-)|chimichurri|tomatensauce|butter(?!-)|confit|teriyaki-sauce|glasur|za.?atar-mischung|honig-knoblauch|knoblauch-öl|karamellisierte zwiebeln|geröstete paprika|(getrocknete|ofengetrocknete) (kirsch)?tomaten in öl)(?![a-zäöüß])/

const plainName = (name: string) => name.replace(/\(.*?\)/g, ' ').toLowerCase()

/** Kochbasis, auch-Kochbasis oder reiner Baustein – nur für Rezepte, die schon als Baustein gelten. */
export function guessBaseRole(recipe: Pick<Recipe, 'name'>): 'base' | 'both' | 'plate' {
  const name = plainName(recipe.name)
  if (BASE_NAME.test(name)) return 'base'
  if (ALSO_BASE_NAME.test(name) && !name.includes('karamell-butter')) return 'both'
  return 'plate'
}

/** Baustein nach dem Namen in Baustein oder Kochbasis aufteilen; andere Typen bleiben. */
export function withBaseRole<R extends Pick<Recipe, 'name' | 'kind' | 'alsoBase'>>(recipe: R): R {
  if (recipe.kind !== 'component' || recipe.alsoBase !== undefined) return recipe
  const role = guessBaseRole(recipe)
  return role === 'base' ? { ...recipe, kind: 'base' } : role === 'both' ? { ...recipe, alsoBase: true } : recipe
}

/** Kann man damit kochen – als reine Kochbasis oder als Baustein, der beides ist? */
export const isCookingBase = (recipe: Pick<Recipe, 'kind' | 'alsoBase'>): boolean =>
  recipe.kind === 'base' || (recipe.kind === 'component' && recipe.alsoBase === true)

/** Gehört das Rezept in eine Liste dieser Typen? Bausteine mit `alsoBase` stehen auch bei den Kochbasen. */
export function matchesKinds(recipe: Pick<Recipe, 'kind' | 'alsoBase'>, kinds: readonly RecipeKind[]): boolean {
  return kinds.includes(recipeKind(recipe)) || (kinds.includes('base') && isCookingBase(recipe))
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
