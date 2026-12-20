import { describe, expect, it } from 'vitest'
import type { PlannedMeal } from '../types'
import { createInitialPrepItems, createInitialRecipes, SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'
import { allocatePrep } from './planning'
import { buildShoppingList, displayQuantity, itemKey } from './shoppingList'
import { createTafelRecipes, TAFEL_RECIPE_IDS } from '../seed/tafel'

const recipes = new Map(createInitialRecipes().map((r) => [r.id, r]))
const prepItems = new Map(createInitialPrepItems().map((p) => [p.id, p]))
const today = '2026-12-14'

function meal(partial: Partial<PlannedMeal> & Pick<PlannedMeal, 'id' | 'recipeId'>): PlannedMeal {
  return { date: today, slot: 'dinner', servings: 2, addonSelections: [], usePrepBase: false, updatedAt: '', ...partial }
}
const find = (res: ReturnType<typeof buildShoppingList>, name: string) => res.items.find((i) => i.name === name)

describe('buildShoppingList', () => {
  it('skaliert auf die geplanten Portionen und summiert gleiche Zutaten', () => {
    const meals = [
      meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.curry, servings: 4 }),
      meal({ id: 'm2', recipeId: SEED_RECIPE_IDS.soja, date: '2026-12-15' }),
    ]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: '2026-12-20', today })
    expect(find(res, 'Basmatireis')?.amount).toBe(300)
    // Zwiebel: Curry 1 × 2 + Soja 1
    expect(find(res, 'Zwiebel')?.amount).toBe(3)
    expect(find(res, 'Zwiebel')?.sources).toHaveLength(2)
  })

  it('rechnet Add-ons nur in der gebuchten Portionszahl', () => {
    const meals = [meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, servings: 3, addonSelections: [{ addonId: 'sp-addon-speck', servings: 1 }] })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today })
    expect(find(res, 'Speckwürfel')?.amount).toBe(50)
  })

  it('zieht durch vorhandene Basen abgedeckte Zutaten ab', () => {
    const meals = [meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today })
    expect(find(res, 'Muskatkürbis')).toBeUndefined()
    expect(find(res, 'Sahne')?.amount).toBe(100)
    expect(res.coveredByPrep.map((c) => c.name)).toContain('Muskatkürbis')
  })

  it('kauft trotzdem ein, wenn der Bestand nicht reicht', () => {
    // Kürbiscreme: 2 Portionen im Tresor, zwei Mahlzeiten à 2 → nur die erste ist abgedeckt
    const meals = [
      meal({ id: 'a', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true, date: '2026-12-15' }),
      meal({ id: 'b', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true, date: '2026-12-16' }),
    ]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: '2026-12-20', today })
    expect(find(res, 'Muskatkürbis')?.amount).toBe(600)
    const alloc = allocatePrep(meals, recipes, prepItems, today)
    expect(alloc.get('a')?.[0]?.covered).toBe(true)
    expect(alloc.get('b')?.[0]).toMatchObject({ covered: false, availableBefore: 0, need: 2 })
  })

  it('gruppiert nach Supermarkt-Kategorien in fester Reihenfolge', () => {
    const meals = [meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.falafel })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today })
    expect(res.byCategory.map((g) => g.category)).toEqual(['Gemüse', 'Kühlregal', 'Trockenvorrat', 'Gewürze'])
  })

  it('ignoriert gekochte Mahlzeiten und solche außerhalb des Zeitraums', () => {
    const meals = [
      meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.falafel, cookedAt: '2026-12-14T12:00:00Z' }),
      meal({ id: 'm2', recipeId: SEED_RECIPE_IDS.falafel, date: '2026-12-30' }),
    ]
    expect(buildShoppingList({ meals, recipes, prepItems, from: today, to: '2026-12-20', today }).items).toHaveLength(0)
  })
})

describe('Tafel', () => {
  it('rechnet Zutaten pro Person und die Bausteine mit', () => {
    const tafel = new Map(createTafelRecipes().map((r) => [r.id, r]))
    const meals = [meal({ id: 'm1', recipeId: TAFEL_RECIPE_IDS.raclette, servings: 6 })]
    const res = buildShoppingList({ meals, recipes: tafel, prepItems, from: today, to: today, today })
    // 200 g Käse pro Person
    expect(find(res, 'Raclettekäse in Scheiben')?.amount).toBe(1200)
    // Pellkartoffeln: 1 Portion pro Person, Rezept ergibt 4 → 6/4 × 1000 g
    expect(find(res, 'Kleine festkochende Kartoffeln')?.amount).toBe(1500)
    expect(find(res, 'Kleine festkochende Kartoffeln')?.sources).toEqual(['Raclette-Abend (Pellkartoffeln)'])
    // Kräuterquark: 0,5 Portionen pro Person → 3/4 × 500 g
    expect(find(res, 'Speisequark (20 %)')?.amount).toBe(375)
  })
})

describe('Einheiten', () => {
  it('führt kg/g zusammen und zeigt große Mengen lesbar an', () => {
    expect(itemKey('Mehl', 'kg')).toBe(itemKey(' mehl ', 'g'))
    expect(displayQuantity(1500, 'g')).toEqual({ amount: 1.5, unit: 'kg' })
  })
})

it('Seed-IDs passen zu den Tests', () => {
  expect(prepItems.has(SEED_PREP_IDS.kuerbis)).toBe(true)
})
