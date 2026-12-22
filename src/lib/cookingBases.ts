import type { Ingredient, PrepItem, Recipe } from '../types'
import { isCookingBase } from './recipeKind'
import { recipeNameKey } from './recipeDuplicates'

/**
 * Kochbasen (Geschmackswürfel, Pasten …) mit den Gerichten verknüpfen, in denen
 * sie mitgekocht werden. Die Verknüpfung läuft wie bei den Baukasten-Basen über
 * einen Vorratseintrag: So lässt sich die Zutat antippen, fällt bei Bestand von
 * der Einkaufsliste und wird beim Kochen abgebucht.
 */

/** Alte Schreibweise der Importdateien: „Mirepoix-Würfel (Baustein)“. */
const MARKER = /\s*\((baustein|kochbasis)\)\s*$/i

/** Feste ID des Vorratseintrags, damit mehrere Geräte denselben anlegen. */
export const basePrepItemId = (recipeId: string) => `prep-base-${recipeId}`

/** Einheit im Vorrat und Umrechnung von einer Zutaten-Einheit (z. B. „1 Rezept“ = alle Portionen der Basis). */
function stockUnit(ing: Pick<Ingredient, 'unit'>, base: Recipe): { unit: string; factor: number } {
  const unit = ing.unit.trim().toLowerCase()
  if (unit === 'rezept') return { unit: 'Portionen', factor: base.servings || 1 }
  if (unit === 'stk' || unit === 'stück' || unit === '') return { unit: /würfel/i.test(base.name) ? 'Würfel' : 'Stück', factor: 1 }
  return { unit: ing.unit.trim(), factor: 1 }
}

export interface BaseLinkResult {
  /** Gerichte mit neuer Verknüpfung (ohne neues `updatedAt`). */
  recipes: Recipe[]
  /** Neu anzulegende, leere Vorratseinträge (ohne `updatedAt`). */
  prepItems: Omit<PrepItem, 'updatedAt'>[]
}

/**
 * Sucht Zutaten, die eine Kochbasis beim Namen nennen. Reine Kochbasen zählen
 * bei gleichem Namen, Bausteine nur mit dem Zusatz „(Baustein)“/„(Kochbasis)“ –
 * „Pesto“ in einer Zutatenliste ist oft das aus dem Glas.
 * @param only nur diese Rezepte verknüpfen (z. B. gerade importierte).
 */
export function planBaseLinks(recipes: readonly Recipe[], prepItems: readonly PrepItem[], today: string, only?: ReadonlySet<string>): BaseLinkResult {
  const active = recipes.filter((r) => !r.deletedAt)
  const bases = new Map<string, Recipe>()
  for (const r of active) {
    if (r.kind !== 'base' && r.kind !== 'component') continue
    const key = recipeNameKey(r.name)
    if (!bases.has(key) || (isCookingBase(r) && !isCookingBase(bases.get(key)!))) bases.set(key, r)
  }
  const known: Omit<PrepItem, 'updatedAt'>[] = [...prepItems]
  const created: Omit<PrepItem, 'updatedAt'>[] = []
  const changed: Recipe[] = []

  for (const recipe of active) {
    if (only && !only.has(recipe.id)) continue
    const usable = [...recipe.usablePrepBases]
    let touched = false
    const ingredients = recipe.ingredients.map((ing) => {
      if (ing.coveredByPrepBaseId) return ing
      const name = ing.name.replace(MARKER, '')
      const base = bases.get(recipeNameKey(name))
      if (!base || base.id === recipe.id || (base.kind !== 'base' && name === ing.name)) return ing
      const { unit, factor } = stockUnit(ing, base)
      const id = basePrepItemId(base.id)
      let item = known.find((p) => p.id === id) ?? known.find((p) => !p.deletedAt && (p.recipeId === base.id || recipeNameKey(p.name) === recipeNameKey(base.name)))
      // Vom Nutzer gelöscht oder in anderer Einheit gezählt → nicht verknüpfen
      if (item && (item.deletedAt || item.unit !== unit)) return ing
      if (!item) {
        item = { id, name: base.name, portionsAvailable: 0, unit, frozenDate: today, shelfLifeDays: 90, category: 'Kochbasen', kind: 'prep', recipeId: base.id }
        known.push(item)
        created.push(item)
      }
      const itemId = item.id
      const perServing = (ing.amount * factor) / (recipe.servings || 1)
      const at = usable.findIndex((b) => b.prepItemId === itemId)
      if (at < 0) usable.push({ prepItemId: itemId, unitsPerServing: perServing })
      else usable[at] = { prepItemId: itemId, unitsPerServing: usable[at]!.unitsPerServing + perServing }
      touched = true
      return { ...ing, name, coveredByPrepBaseId: itemId }
    })
    if (touched) changed.push({ ...recipe, ingredients, usablePrepBases: usable })
  }
  return { recipes: changed, prepItems: created }
}
