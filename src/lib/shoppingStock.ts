import type { PantryItem, PrepItem, ShoppingCategory, ShoppingCheck, ShoppingListItem, Spice } from '../types'
import { isSameFood, isSameSpice } from './pantry'

/** Namen dessen, was zu Hause ist – für den Abschnitt „Schon da?“ der Einkaufsliste. */
export interface HomeStock {
  /** Angetippte Lebensmittel („Ist da“) und Produkte mit Bestand. */
  foods: readonly string[]
  /** Gewürze im Regal, die weder leer noch fast leer sind. */
  spices: readonly string[]
}

/**
 * Vorgekochte Basen bleiben außen vor: Die rechnet `buildShoppingList` schon
 * genau nach Portionen ab. Fast leere Gewürze sollen auf der Liste bleiben.
 */
export function buildHomeStock(pantry: readonly PantryItem[], prepItems: readonly PrepItem[], spices: readonly Spice[]): HomeStock {
  return {
    foods: [
      ...pantry.filter((p) => !p.deletedAt).map((p) => p.name),
      ...prepItems.filter((p) => !p.deletedAt && p.kind === 'product' && p.portionsAvailable > 0).map((p) => p.name),
    ],
    spices: spices.filter((s) => !s.deletedAt && s.stock === 'full').map((s) => s.name),
  }
}

/** Name des Vorratseintrags, der den Artikel abdeckt – sonst `undefined`. */
export function findAtHome(item: Pick<ShoppingListItem, 'name' | 'category'>, stock: HomeStock): string | undefined {
  // Paprika im Gewürzregal ersetzt keine Paprika aus der Gemüseabteilung
  const spice = item.category === 'Gewürze' ? stock.spices.find((s) => isSameSpice(s, item.name)) : undefined
  return spice ?? stock.foods.find((f) => isSameFood(f, item.name))
}

export interface AtHomeItem {
  item: ShoppingListItem
  /** Name des passenden Eintrags im Vorrat. */
  have: string
}

export interface AtHomeSplit {
  /** Was zu kaufen ist. */
  byCategory: { category: ShoppingCategory; items: ShoppingListItem[] }[]
  /** Vermutlich schon da. */
  atHome: AtHomeItem[]
  /** Trotz Vorrat zu kaufen („Doch kaufen“): Eintrag → Name im Vorrat. */
  boughtAnyway: ReadonlyMap<string, string>
}

/**
 * Trennt von der Liste ab, was schon da ist. Abgehaktes bleibt, wo es ist,
 * damit beim Einkaufen nichts springt. „Doch kaufen“ gilt für die Gerichte, für
 * die es gewählt wurde – für spätere Gerichte wird neu gefragt.
 */
export function splitAtHome(
  groups: readonly { category: ShoppingCategory; items: ShoppingListItem[] }[],
  checks: readonly ShoppingCheck[],
  stock: HomeStock,
): AtHomeSplit {
  const states = new Map(checks.map((c) => [c.id, c]))
  const atHome: AtHomeItem[] = []
  const boughtAnyway = new Map<string, string>()
  const byCategory = groups
    .map((g) => ({
      category: g.category,
      items: g.items.filter((item) => {
        const state = states.get(item.key)
        if (state?.checked) return true
        const have = findAtHome(item, stock)
        if (have === undefined) return true
        if (state?.buyFor?.some((id) => item.mealIds.includes(id))) {
          boughtAnyway.set(item.key, have)
          return true
        }
        atHome.push({ item, have })
        return false
      }),
    }))
    .filter((g) => g.items.length > 0)
  return { byCategory, atHome, boughtAnyway }
}
