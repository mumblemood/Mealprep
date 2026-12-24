import { SHOPPING_CATEGORIES, type CourseShares, type Ingredient, type PlannedMeal, type PrepItem, type Recipe, type ShoppingCategory, type ShoppingListItem } from '../types'
import { allocatePrep, coveredBaseIds } from './planning'
import type { Catalog } from './combo'
import { comboShoppingList } from './comboShopping'
import { portionShares } from './starters'

/** Einheiten, die zusammengeführt werden (Basis-Einheit + Faktor). */
const UNIT_ALIASES: Record<string, { unit: string; factor: number }> = {
  g: { unit: 'g', factor: 1 },
  gramm: { unit: 'g', factor: 1 },
  kg: { unit: 'g', factor: 1000 },
  ml: { unit: 'ml', factor: 1 },
  l: { unit: 'ml', factor: 1000 },
  liter: { unit: 'ml', factor: 1000 },
  stk: { unit: 'Stk', factor: 1 },
  'stück': { unit: 'Stk', factor: 1 },
  st: { unit: 'Stk', factor: 1 },
}

export function normalizeUnit(unit: string): { unit: string; factor: number } {
  const key = unit.trim().toLowerCase().replace(/\.$/, '')
  return UNIT_ALIASES[key] ?? { unit: unit.trim(), factor: 1 }
}

export function itemKey(name: string, unit: string): string {
  return `${name.trim().toLowerCase().replace(/\s+/g, ' ')}|${normalizeUnit(unit).unit.toLowerCase()}`
}

/** Für die Anzeige: 1500 g → 1,5 kg, 1200 ml → 1,2 l. */
export function displayQuantity(amount: number, unit: string): { amount: number; unit: string } {
  if (unit === 'g' && amount >= 1000) return { amount: amount / 1000, unit: 'kg' }
  if (unit === 'ml' && amount >= 1000) return { amount: amount / 1000, unit: 'l' }
  return { amount, unit }
}

export interface CoveredByPrep {
  name: string
  prepName: string
  recipeName: string
  mealId: string
}

export interface ShoppingListResult {
  items: ShoppingListItem[]
  byCategory: { category: ShoppingCategory; items: ShoppingListItem[] }[]
  /** Zutaten, die durch Vorrats-Basen abgedeckt sind (nicht kaufen). */
  coveredByPrep: CoveredByPrep[]
  mealCount: number
}

interface BuildInput {
  meals: PlannedMeal[]
  recipes: ReadonlyMap<string, Recipe>
  prepItems: ReadonlyMap<string, PrepItem>
  from: string
  to: string
  today: string
  /** Alle geplanten Mahlzeiten (für korrekte Vorrats-Reservierung über den Zeitraum hinaus). */
  allMeals?: PlannedMeal[]
  /** Baustein-Katalog der Bauküche – nötig für eingeplante Baukasten-Teller. */
  catalog?: Catalog
  /** Mengen-Anteile des Haushalts für Vor- und Hauptspeise. */
  courseShares?: CourseShares
}

/**
 * Smarte Einkaufsliste:
 * 0. berücksichtigt nur Mahlzeiten, die per Knopf übernommen wurden (`onShoppingList`),
 * 1. summiert Zutaten aller Mahlzeiten im Zeitraum (skaliert auf geplante Portionen),
 * 2. addiert gebuchte Add-ons in der gewählten Portionsanzahl und bei Tafeln
 *    die Zutaten ihrer Bausteine (Portionen pro Person × Personen),
 * 3. lässt Zutaten weg, die eine verknüpfte & vorhandene Vorrats-Basis abdeckt,
 * 4. rechnet eingeplante Baukasten-Teller über ihre Bausteine ein (vorgekochte
 *    Bausteine im Vorrat entfallen),
 * 5. verkleinert die Mengen, wenn Vor- und Hauptspeise zusammengehören (`portionShares`),
 * 6. gruppiert nach Supermarkt-Kategorie.
 * Bereits gekochte Mahlzeiten werden ignoriert.
 */
export function buildShoppingList({ meals, recipes, prepItems, from, to, today, allMeals, catalog = [], courseShares }: BuildInput): ShoppingListResult {
  const inRange = meals.filter((m) => m.onShoppingList && !m.deletedAt && !m.cookedAt && m.date >= from && m.date <= to)
  const allocations = allocatePrep(allMeals ?? meals, recipes, prepItems, today, courseShares)
  const shares = portionShares(allMeals ?? meals, recipes, courseShares)
  const merged = new Map<string, ShoppingListItem>()
  const coveredByPrep: CoveredByPrep[] = []

  const add = (ing: Ingredient, amount: number, source: string, mealId: string) => {
    if (!ing.name.trim()) return
    const { unit, factor } = normalizeUnit(ing.unit)
    const key = itemKey(ing.name, ing.unit)
    const existing = merged.get(key)
    if (existing) {
      existing.amount += amount * factor
      if (!existing.sources.includes(source)) existing.sources.push(source)
      if (!existing.mealIds.includes(mealId)) existing.mealIds.push(mealId)
    } else {
      merged.set(key, { key, name: ing.name.trim(), amount: amount * factor, unit, category: ing.category, sources: [source], mealIds: [mealId] })
    }
  }

  // Vorrat, den Baukasten-Teller noch nutzen dürfen (nach Reservierung durch Rezepte)
  const comboStock = new Map([...prepItems.values()].map((p) => [p.id, p]))
  for (const allocs of allocations.values())
    for (const a of allocs) {
      const item = comboStock.get(a.prepItemId)
      if (a.covered && item) comboStock.set(item.id, { ...item, portionsAvailable: Math.max(0, item.portionsAvailable - a.need) })
    }

  for (const meal of inRange) {
    if (meal.custom) {
      for (const ing of meal.custom.ingredients) add(ing, ing.amount, meal.custom.name, meal.id)
      continue
    }
    const share = shares.get(meal.id) ?? 1
    const servings = meal.servings * share
    if (meal.combo) {
      const { items, fromPrep } = comboShoppingList([{ ...meal.combo, servings }], catalog, [...comboStock.values()])
      for (const it of items) add({ id: '', name: it.name, amount: it.amount, unit: it.unit, category: it.category }, it.amount, meal.combo.name, meal.id)
      for (const p of fromPrep) {
        const item = p.block.prepItemId ? comboStock.get(p.block.prepItemId) : undefined
        if (item) comboStock.set(item.id, { ...item, portionsAvailable: item.portionsAvailable - p.portions })
        coveredByPrep.push({ name: p.block.name, prepName: item?.name ?? p.block.name, recipeName: meal.combo.name, mealId: meal.id })
      }
      continue
    }
    const recipe = recipes.get(meal.recipeId)
    if (!recipe) continue
    const factor = servings / (recipe.servings || 1)
    const covered = meal.usePrepBase ? coveredBaseIds(allocations.get(meal.id)) : new Set<string>()
    for (const ing of recipe.ingredients) {
      if (ing.coveredByPrepBaseId && covered.has(ing.coveredByPrepBaseId)) {
        coveredByPrep.push({ name: ing.name, prepName: prepItems.get(ing.coveredByPrepBaseId)?.name ?? 'Basis', recipeName: recipe.name, mealId: meal.id })
        continue
      }
      add(ing, ing.amount * factor, recipe.name, meal.id)
    }
    // Tafel: Bausteine mit ihren Zutaten, skaliert auf die Personenzahl (eine Ebene tief).
    for (const c of recipe.components ?? []) {
      const part = recipes.get(c.recipeId)
      if (!part || part.id === recipe.id) continue
      const partFactor = (c.portionsPerServing * servings) / (part.servings || 1)
      for (const ing of part.ingredients) add(ing, ing.amount * partFactor, `${recipe.name} (${part.name})`, meal.id)
    }
    for (const sel of meal.addonSelections) {
      const addon = recipe.optionalAddons.find((a) => a.id === sel.addonId)
      if (!addon || sel.servings <= 0) continue
      for (const ing of addon.ingredients) add(ing, ing.amount * sel.servings * share, `${recipe.name} (+ ${addon.name})`, meal.id)
    }
  }

  const items = [...merged.values()]
    .map((i) => ({ ...i, amount: Math.round(i.amount * 100) / 100 }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const byCategory = SHOPPING_CATEGORIES.map((category) => ({ category, items: items.filter((i) => i.category === category) })).filter(
    (g) => g.items.length > 0,
  )
  return { items, byCategory, coveredByPrep, mealCount: inRange.length }
}
