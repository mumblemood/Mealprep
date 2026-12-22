import { describe, expect, it } from 'vitest'
import type { PlannedMeal, PrepItem, Recipe } from '../types'
import { basePrepItemId, planBaseLinks } from './cookingBases'
import { buildPantryIndex, inPantry, recipeCoverage } from './pantry'
import { isCookingBase, matchesKinds, withBaseRole } from './recipeKind'
import { planRecipeImport } from './recipeDuplicates'
import { buildShoppingList } from './shoppingList'

const recipe = (id: string, name: string, extra: Partial<Recipe> = {}): Recipe => ({
  id, name, description: '', baseDiet: 'vegan', servings: 4, tags: [], ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '2026-12-01T00:00:00.000Z', ...extra,
})
const ing = (name: string, amount = 1, unit = 'Stk') => ({ id: name, name, amount, unit, category: 'Sonstiges' as const })
const cube = recipe('c1', 'Mirepoix-Würfel', { kind: 'base', servings: 12 })
const chili = recipe('d1', 'Chili', { kind: 'dish', ingredients: [ing('Mirepoix-Würfel (Baustein)', 2), ing('Tomaten', 400, 'g')] })

describe('Baustein oder Kochbasis', () => {
  it.each([
    ['Mirepoix-Würfel', 'base', undefined],
    ['Hausgemachte Miso-Paste mit Koji-Reis', 'base', undefined],
    ['Allzweck-Gewürzmischung für Hähnchenflügel', 'base', undefined],
    ['Shio-Tare (Salzbasis)', 'base', undefined],
    ['Basilikum-Pesto', 'component', true],
    ['Kapern-Butter-Sauce (Pfannensauce zum Hähnchen)', 'component', undefined],
    ['Salzkaramell-Butter', 'component', undefined],
    ['Sauerteig-Starter füttern', 'component', undefined],
    ['Fluffiger Reis', 'component', undefined],
  ])('%s → %s', (name, kind, alsoBase) => {
    const r = withBaseRole({ name, kind: 'component' as const } as Pick<Recipe, 'name' | 'kind' | 'alsoBase'>)
    expect([r.kind, r.alsoBase]).toEqual([kind, alsoBase])
  })

  it('lässt Gerichte und eigene Entscheidungen in Ruhe', () => {
    expect(withBaseRole({ name: 'Schweinebauch-Würfel', kind: 'dish' as const }).kind).toBe('dish')
    expect(withBaseRole({ name: 'Currypaste', kind: 'component' as const, alsoBase: false }).kind).toBe('component')
  })

  it('zeigt Bausteine, die beides sind, in beiden Listen', () => {
    const pesto = { kind: 'component' as const, alsoBase: true }
    expect(isCookingBase(pesto)).toBe(true)
    expect(matchesKinds(pesto, ['component'])).toBe(true)
    expect(matchesKinds(pesto, ['base'])).toBe(true)
    expect(matchesKinds({ kind: 'base' }, ['component'])).toBe(false)
  })

  it('eine ältere Importdatei macht aus der Kochbasis keinen Baustein', () => {
    expect(planRecipeImport([cube], [{ ...cube, kind: 'component' }]).save[0]?.kind).toBe('base')
  })
})

describe('planBaseLinks', () => {
  const plan = planBaseLinks([cube, chili], [], '2026-12-22')
  const linked = plan.recipes[0]!

  it('verknüpft das Gericht über einen leeren Vorratseintrag', () => {
    expect(plan.prepItems).toMatchObject([{ id: basePrepItemId('c1'), unit: 'Würfel', portionsAvailable: 0, category: 'Kochbasen', recipeId: 'c1' }])
    expect(linked.usablePrepBases).toEqual([{ prepItemId: basePrepItemId('c1'), unitsPerServing: 0.5 }])
    expect(linked.ingredients[0]).toMatchObject({ name: 'Mirepoix-Würfel', coveredByPrepBaseId: basePrepItemId('c1') })
  })

  it('ist beim zweiten Lauf fertig', () => {
    const items = plan.prepItems.map((p) => ({ ...p, updatedAt: '' }))
    expect(planBaseLinks([cube, linked], items, '2026-12-22')).toEqual({ recipes: [], prepItems: [] })
  })

  it('verknüpft nichts mit gelöschten Vorratseinträgen und keine Bausteine ohne Zusatz', () => {
    const gone = plan.prepItems.map((p) => ({ ...p, updatedAt: '', deletedAt: '2026-12-22' }))
    expect(planBaseLinks([cube, chili], gone, '2026-12-22').recipes).toEqual([])
    const pesto = recipe('p', 'Pesto', { kind: 'component', alsoBase: true })
    expect(planBaseLinks([pesto, recipe('n', 'Nudeln', { ingredients: [ing('Pesto')] })], [], '2026-12-22').recipes).toEqual([])
  })

  it('rechnet „1 Rezept“ in Portionen um', () => {
    const paste = recipe('p1', 'Rendang-Gewürzpaste', { kind: 'base', servings: 5 })
    const p = planBaseLinks([paste, recipe('d2', 'Rendang', { servings: 5, ingredients: [ing('Rendang-Gewürzpaste (Baustein)', 1, 'Rezept')] })], [], '2026-12-22')
    expect(p.prepItems[0]?.unit).toBe('Portionen')
    expect(p.recipes[0]?.usablePrepBases[0]?.unitsPerServing).toBe(1)
  })

  it('Einkaufsliste lässt vorhandene Würfel weg', () => {
    const meal: PlannedMeal = { id: 'm', date: '2026-12-22', slot: 'dinner', recipeId: 'd1', servings: 4, usePrepBase: true, addonSelections: [], onShoppingList: true, updatedAt: '' }
    const list = (portionsAvailable: number) =>
      buildShoppingList({
        meals: [meal], recipes: new Map([[linked.id, linked]]), from: meal.date, to: meal.date, today: meal.date,
        prepItems: new Map([[basePrepItemId('c1'), { ...plan.prepItems[0]!, portionsAvailable, updatedAt: '' } as PrepItem]]),
      }).items.map((i) => i.name)
    expect(list(2)).toEqual(['Tomaten'])
    expect(list(1)).toEqual(['Mirepoix-Würfel', 'Tomaten'])
  })

  it('andere Würfel im Vorrat zählen nicht für dieses Gericht', () => {
    const curry = buildPantryIndex({ names: ['Curry-Würfel', 'Kürbis', 'Miso'] })
    expect(inPantry('Mirepoix-Würfel (Baustein)', curry)).toBe(false)
    expect(inPantry('Geröstete Kürbis-Würfel', curry)).toBe(false)
    expect(inPantry('Eiswürfel', curry)).toBe(false)
    expect(inPantry('Aromatische Curry-Würfel', curry)).toBe(true)
    expect(inPantry('Helle Miso-Paste', curry)).toBe(true)
    expect(inPantry('Rendang-Gewürzpaste', buildPantryIndex({ names: ['Korma-Gewürzpaste'] }))).toBe(false)
    expect(recipeCoverage(linked, curry)?.have).toBe(0)
    expect(recipeCoverage(linked, buildPantryIndex({ names: [], stockedPrepIds: [basePrepItemId('c1')] }))?.have).toBe(1)
  })
})
