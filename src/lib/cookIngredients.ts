import type { AddonSelection, Ingredient, Recipe } from '../types'

export interface CookIngredient {
  /** Eindeutig je Rezept – Schlüssel für das Häkchen. */
  key: string
  name: string
  /** Menge für die gekochten Portionen (0 = nach Bedarf). */
  amount: number
  unit: string
  /** Vorbereitete Basis aus dem Vorrat statt der einzelnen Zutaten. */
  fromStock?: boolean
}

export interface CookIngredientGroup {
  title?: string
  items: CookIngredient[]
}

export interface CookIngredientOptions {
  /** Gekochte Portionen (bei Vor- und Hauptspeise schon mit Mengen-Anteil). */
  servings: number
  activePrepBaseIds: ReadonlySet<string>
  showAddons: boolean
  /** Name und Einheit der Vorratseinträge, für aktive Basen. */
  prepItems: ReadonlyMap<string, { name: string; unit: string }>
  /** Gebuchte Add-ons der geplanten Mahlzeit (Portionen ohne Mengen-Anteil). */
  addonSelections?: readonly AddonSelection[]
  /** Mengen-Anteil der geplanten Mahlzeit, gilt für `addonSelections`. */
  share?: number
  /** Namen der Baustein-Rezepte einer Tafel. */
  partNames?: ReadonlyMap<string, string>
}

/**
 * Zutaten für den Koch-Modus: auf die gekochten Portionen umgerechnet. Aktive
 * Basen ersetzen die Zutaten, die sie abdecken; eingeblendete Add-ons und die
 * Bausteine einer Tafel stehen in eigenen Gruppen.
 */
export function cookIngredients(recipe: Recipe, options: CookIngredientOptions): CookIngredientGroup[] {
  const { servings, activePrepBaseIds, showAddons, prepItems, addonSelections = [], share = 1, partNames } = options
  const factor = servings / (recipe.servings || 1)
  const covered = (i: Ingredient) => !!i.coveredByPrepBaseId && activePrepBaseIds.has(i.coveredByPrepBaseId)
  const scaled = (list: readonly Ingredient[], by: number, prefix: string): CookIngredient[] =>
    // Position im Schlüssel, weil importierte Rezepte IDs doppelt vergeben können
    list.flatMap((i, n) => (i.name.trim() && !covered(i) ? [{ key: `${prefix}:${n}:${i.id}`, name: i.name, amount: i.amount * by, unit: i.unit }] : []))

  const parts = (recipe.components ?? []).flatMap((c): CookIngredient[] => {
    const name = partNames?.get(c.recipeId)
    return name ? [{ key: `part:${c.recipeId}`, name, amount: c.portionsPerServing * servings, unit: 'Port.' }] : []
  })
  const bases = recipe.usablePrepBases
    .filter((b) => activePrepBaseIds.has(b.prepItemId))
    .map((b): CookIngredient => {
      const item = prepItems.get(b.prepItemId)
      return { key: `base:${b.prepItemId}`, name: item?.name ?? 'Vorbereitete Basis', amount: b.unitsPerServing * servings, unit: item?.unit ?? 'Portionen', fromStock: true }
    })
  const groups: CookIngredientGroup[] = [
    { title: 'Bausteine', items: parts },
    { ...(parts.length ? { title: 'Dazu auf den Tisch' } : {}), items: [...bases, ...scaled(recipe.ingredients, factor, 'own')] },
  ]
  if (showAddons) {
    const booked = new Map(addonSelections.filter((s) => s.servings > 0).map((s) => [s.addonId, s.servings * share]))
    for (const a of recipe.optionalAddons) {
      // Ohne Buchung im Plan gilt das Add-on für alle Portionen
      const portions = booked.size ? booked.get(a.id) : servings
      if (portions) groups.push({ title: `Add-on: ${a.name}`, items: scaled(a.ingredients, portions, `addon:${a.id}`) })
    }
  }
  return groups.filter((g) => g.items.length > 0)
}
