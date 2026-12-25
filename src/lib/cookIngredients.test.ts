import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { createInitialRecipes, SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'
import { cookIngredients, type CookIngredientOptions } from './cookIngredients'

const recipe = createInitialRecipes().find((r) => r.id === SEED_RECIPE_IDS.spaetzle)!
const options = (o: Partial<CookIngredientOptions> = {}): CookIngredientOptions => ({
  servings: 2,
  activePrepBaseIds: new Set(),
  showAddons: false,
  prepItems: new Map([[SEED_PREP_IDS.kuerbis, { name: 'Kürbiscreme', unit: 'Portionen' }]]),
  ...o,
})
const find = (groups: ReturnType<typeof cookIngredients>, name: string) => groups.flatMap((g) => g.items).filter((i) => i.name === name)

describe('cookIngredients', () => {
  it('rechnet die Mengen auf die gekochten Portionen um', () => {
    const groups = cookIngredients(recipe, options({ servings: 4 }))
    expect(groups).toHaveLength(1)
    expect(find(groups, 'Frische Spätzle')).toMatchObject([{ amount: 800, unit: 'g' }])
    expect(find(groups, 'Muskatkürbis')).toMatchObject([{ amount: 1200 }])
  })

  it('zeigt statt abgedeckter Zutaten die aktive Basis aus dem Vorrat', () => {
    const groups = cookIngredients(recipe, options({ servings: 3, activePrepBaseIds: new Set([SEED_PREP_IDS.kuerbis]) }))
    expect(find(groups, 'Muskatkürbis')).toEqual([])
    expect(find(groups, 'Kürbiscreme')).toMatchObject([{ amount: 3, unit: 'Portionen', fromStock: true }])
    expect(find(groups, 'Butter')).toHaveLength(1)
  })

  it('zeigt Add-ons nur, wenn sie eingeblendet sind', () => {
    expect(find(cookIngredients(recipe, options()), 'Speckwürfel')).toEqual([])
    const groups = cookIngredients(recipe, options({ showAddons: true }))
    expect(groups[1]).toMatchObject({ title: 'Add-on: Speckwürfel', items: [{ name: 'Speckwürfel', amount: 100 }] })
  })

  it('nimmt für Add-ons die im Plan gebuchten Portionen samt Mengen-Anteil', () => {
    const groups = cookIngredients(
      recipe,
      options({ showAddons: true, share: 0.5, addonSelections: [{ addonId: 'sp-addon-speck', servings: 1 }] }),
    )
    expect(find(groups, 'Speckwürfel')).toMatchObject([{ amount: 25 }])
  })

  it('listet bei einer Tafel die Bausteine mit ihren Portionen', () => {
    const platter: Recipe = { ...recipe, kind: 'platter', components: [{ recipeId: 'dip', portionsPerServing: 0.5 }, { recipeId: 'weg', portionsPerServing: 1 }] }
    const groups = cookIngredients(platter, options({ servings: 4, partNames: new Map([['dip', 'Kräuterquark']]) }))
    expect(groups[0]).toMatchObject({ title: 'Bausteine', items: [{ name: 'Kräuterquark', amount: 2, unit: 'Port.' }] })
    expect(groups[0]!.items).toHaveLength(1)
  })

  it('vergibt eindeutige Schlüssel, auch wenn importierte Zutaten dieselbe ID haben', () => {
    const doubled: Recipe = { ...recipe, ingredients: recipe.ingredients.map((i) => ({ ...i, id: 'x' })) }
    const keys = cookIngredients(doubled, options())[0]!.items.map((i) => i.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})
