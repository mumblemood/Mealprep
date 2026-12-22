import { describe, expect, it } from 'vitest'
import type { PlannedMeal } from '../types'
import { createInitialPrepItems, createInitialRecipes, SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'
import { allocatePrep } from './planning'
import { buildShoppingList, displayQuantity, itemKey } from './shoppingList'
import { createTafelRecipes, TAFEL_RECIPE_IDS } from '../seed/tafel'
import { BUILDING_BLOCKS } from '../seed/modules'
import { BAUKASTEN_PREP_IDS, createBaukastenPrepItems } from '../seed/baukasten'

const recipes = new Map(createInitialRecipes().map((r) => [r.id, r]))
const prepItems = new Map(createInitialPrepItems().map((p) => [p.id, p]))
const today = '2026-12-14'

function meal(partial: Partial<PlannedMeal> & Pick<PlannedMeal, 'id' | 'recipeId'>): PlannedMeal {
  return { date: today, slot: 'dinner', servings: 2, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '', ...partial }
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

  it('verkleinert die Mengen von Vor- und Hauptspeise inkl. Add-ons', () => {
    const soup = { ...recipes.get(SEED_RECIPE_IDS.soja)!, id: 'soup', course: 'starter' as const, servings: 2, ingredients: [{ id: 'l', name: 'Linsen', amount: 100, unit: 'g', category: 'Trockenvorrat' as const }] }
    const meals = [
      meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, servings: 4, addonSelections: [{ addonId: 'sp-addon-speck', servings: 2 }] }),
      meal({ id: 'm2', recipeId: 'soup', servings: 4, starterForMealId: 'm1', onShoppingList: false }),
    ]
    const input = { recipes: new Map([...recipes, ['soup', soup]]), prepItems, from: today, to: today, today }
    const only = buildShoppingList({ ...input, meals })
    expect(find(only, 'Sahne')?.amount).toBe(150)
    expect(find(only, 'Speckwürfel')?.amount).toBe(75)
    const both = buildShoppingList({ ...input, meals: meals.map((m) => ({ ...m, onShoppingList: true })) })
    expect(find(both, 'Linsen')?.amount).toBe(150)
  })

  it('rechnet mit den eingestellten Anteilen des Haushalts', () => {
    const meals = [
      meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true }),
      meal({ id: 'm2', recipeId: SEED_RECIPE_IDS.soja, starterForMealId: 'm1' }),
    ]
    const courseShares = { main: 0.5, starter: 1, dishAsStarter: 1 }
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today, courseShares })
    expect(find(res, 'Sahne')?.amount).toBe(50)
    expect(allocatePrep(meals, recipes, prepItems, today, courseShares).get('m1')?.[0]?.need).toBe(1)
  })

  it('reserviert aus dem Vorrat nur die verkleinerte Menge', () => {
    const meals = [
      meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true }),
      meal({ id: 'm2', recipeId: SEED_RECIPE_IDS.soja, starterForMealId: 'm1' }),
    ]
    expect(allocatePrep(meals, recipes, prepItems, today).get('m1')?.[0]?.need).toBe(1.5)
  })

  it('zieht durch vorhandene Basen abgedeckte Zutaten ab', () => {
    const meals = [meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.spaetzle, usePrepBase: true })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today })
    expect(find(res, 'Muskatkürbis')).toBeUndefined()
    expect(find(res, 'Sahne')?.amount).toBe(100)
    expect(res.coveredByPrep.map((c) => c.name)).toContain('Muskatkürbis')
  })

  it('kauft trotzdem ein, wenn der Bestand nicht reicht', () => {
    // Kürbiscreme: 2 Portionen im Vorrat, zwei Mahlzeiten à 2 → nur die erste ist abgedeckt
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

describe('Übernahme per Knopf', () => {
  it('ignoriert Mahlzeiten, die nicht auf die Einkaufsliste übernommen wurden', () => {
    const meals = [meal({ id: 'm1', recipeId: SEED_RECIPE_IDS.curry, onShoppingList: false }), meal({ id: 'm2', recipeId: SEED_RECIPE_IDS.curry, onShoppingList: undefined })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today })
    expect(res.items).toHaveLength(0)
    expect(res.mealCount).toBe(0)
  })
})

describe('Gericht ohne Rezept', () => {
  it('übernimmt die Zutaten unverändert', () => {
    const custom = { name: 'Reste-Pfanne', ingredients: [{ id: 'i1', name: 'Eier', amount: 4, unit: 'Stk', category: 'Kühlregal' as const }] }
    const res = buildShoppingList({ meals: [meal({ id: 'f1', recipeId: '', custom, servings: 3 })], recipes, prepItems, from: today, to: today, today })
    expect(find(res, 'Eier')).toMatchObject({ amount: 4, unit: 'Stk', sources: ['Reste-Pfanne'] })
  })
})

describe('Baukasten-Teller im Plan', () => {
  const combo = { name: 'Reis-Bowl', picks: { base: 'b-jasminreis', protein: 'p-tofu', veg: 'v-gurke', sauce: 's-erdnuss' }, spice: 0 as const, focus: 'balanced' as const }

  it('rechnet die Bausteine auf die geplanten Portionen hoch', () => {
    const meals = [meal({ id: 'c1', recipeId: '', combo, servings: 3 })]
    const res = buildShoppingList({ meals, recipes, prepItems, from: today, to: today, today, catalog: BUILDING_BLOCKS })
    expect(res.mealCount).toBe(1)
    expect(find(res, 'Jasminreis')?.amount).toBe(225)
    expect(find(res, 'Jasminreis')?.sources).toEqual(['Reis-Bowl'])
  })

  it('lässt vorgekochte Bausteine aus dem Vorrat weg', () => {
    const reis = createBaukastenPrepItems().find((p) => p.id === BAUKASTEN_PREP_IDS.jasminreis)!
    const stock = new Map([...prepItems, [reis.id, { ...reis, portionsAvailable: 4 }]])
    const meals = [meal({ id: 'c1', recipeId: '', combo, servings: 3 }), meal({ id: 'c2', recipeId: '', combo, servings: 3, slot: 'lunch' })]
    const res = buildShoppingList({ meals, recipes, prepItems: stock, from: today, to: today, today, catalog: BUILDING_BLOCKS })
    // 4 Portionen reichen nur für einen der beiden Teller
    expect(find(res, 'Jasminreis')?.amount).toBe(225)
    expect(res.coveredByPrep).toHaveLength(1)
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
