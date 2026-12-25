import { describe, expect, it } from 'vitest'
import { applyMealDraft, canAddStarter, classifyCourse, groupStarters, isStarterCandidate, portionShares, starterMealFor } from './starters'

describe('classifyCourse', () => {
  it('nimmt zuerst das ausdrückliche Feld course, dann die Tags', () => {
    expect(classifyCourse({ course: 'starter', tags: ['Hauptgericht'] })).toEqual({ course: 'starter', source: 'explicit', ambiguous: false })
    expect(classifyCourse({ tags: ['Salat'] }).course).toBe('starter')
    expect(classifyCourse({ tags: ['Schmorgericht'] }).course).toBe('main')
    expect(classifyCourse({ tags: ['Amerikanisch'] }).course).toBeNull()
    expect(classifyCourse({ tags: ['Salat', 'Hauptgericht'] })).toMatchObject({ course: 'main', ambiguous: true })
  })
  it('zählt Bausteine nicht als Vorspeise', () => {
    expect(isStarterCandidate({ tags: ['Sauce'], kind: 'component' })).toBe(false)
    expect(isStarterCandidate({ tags: ['Suppe'] })).toBe(true)
  })
})

describe('Vorspeise im Planer', () => {
  it('hängt Vorspeisen an ihre Hauptspeise, auch alte Menü-Einträge', () => {
    const meals = [
      { id: 'main' },
      { id: 'st', starterForMealId: 'main' },
      { id: 'orphan', starterForMealId: 'weg' },
      { id: 'oldMain', menuId: 'm1', menuCourse: 'main' as const },
      { id: 'oldStarter', menuId: 'm1', menuCourse: 'starter' as const },
    ]
    expect(groupStarters(meals).map((g) => [g.meal.id, g.starters.map((s) => s.id)])).toEqual([
      ['main', ['st']],
      ['orphan', []],
      ['oldMain', ['oldStarter']],
    ])
  })

  it('wendet einen Entwurf auf den Plan an: Vorspeise wandert mit, der Rest bleibt', () => {
    const meal = (id: string, extra = {}) => ({
      id, date: '2026-12-22', slot: 'dinner' as const, recipeId: '', servings: 2, addonSelections: [], usePrepBase: false, updatedAt: 'alt', ...extra,
    })
    const plan = [meal('main'), meal('st', { starterForMealId: 'main' }), meal('other')]
    const day = (m: { id: string; date: string; slot: string }) => `${m.id} ${m.date} ${m.slot}`
    const moved = applyMealDraft(plan, { ...plan[0]!, date: '2026-12-24', slot: 'lunch' })
    expect(moved.map(day).sort()).toEqual(['main 2026-12-24 lunch', 'other 2026-12-22 dinner', 'st 2026-12-24 lunch'])
    // Neue Mahlzeit: kommt einfach dazu
    expect(applyMealDraft(plan, meal('neu')).map((m) => m.id)).toEqual(['main', 'st', 'other', 'neu'])
  })

  it('bietet die Vorspeise bei jedem offenen Eintrag an, auch ohne Rezept', () => {
    expect(canAddStarter({})).toBe(true)
    expect(canAddStarter({ cookedAt: '2026-12-21T12:00:00Z' })).toBe(false)
    expect(canAddStarter({ deletedAt: '2026-12-21T12:00:00Z' })).toBe(false)
  })

  it('legt die Vorspeise im selben Slot mit gleichen Portionen an', () => {
    const main = { id: 'main', date: '2026-12-22', slot: 'dinner' as const, servings: 3, onShoppingList: true }
    expect(starterMealFor(main, { id: 'soup', usablePrepBases: [] }, 'new')).toEqual({
      id: 'new',
      date: '2026-12-22',
      slot: 'dinner',
      recipeId: 'soup',
      servings: 3,
      addonSelections: [],
      usePrepBase: false,
      onShoppingList: true,
      starterForMealId: 'main',
    })
  })

  it('legt eine freie Vorspeise ohne Rezept an', () => {
    const main = { id: 'main', date: '2026-12-22', slot: 'dinner' as const, servings: 2 }
    expect(starterMealFor(main, { custom: ' Oliven ' }, 'n')).toMatchObject({ recipeId: '', custom: { name: 'Oliven', ingredients: [] }, usePrepBase: false, starterForMealId: 'main' })
  })
})

describe('portionShares', () => {
  const recipes = new Map([
    ['soup', { course: 'starter' as const, tags: [] }],
    ['stew', { course: 'main' as const, tags: [] }],
    ['pasta', { tags: ['Pasta'] }],
  ])
  const m = (id: string, recipeId: string, extra = {}) => ({ id, recipeId, date: '2026-12-22', slot: 'dinner' as const, ...extra })
  const shares = (...meals: Parameters<typeof portionShares>[0][number][]) => Object.fromEntries(portionShares(meals, recipes))

  it('verkleinert Vor- und Hauptspeise auf drei Viertel', () => {
    expect(shares(m('a', 'stew'), m('b', 'soup', { starterForMealId: 'a' }))).toEqual({ a: 0.75, b: 0.75 })
  })
  it('nimmt von einem normalen Gericht als Vorspeise nur ein Viertel', () => {
    expect(shares(m('a', 'stew'), m('b', 'pasta', { starterForMealId: 'a' }))).toEqual({ a: 0.75, b: 0.25 })
  })
  it('lässt Gerichte ohne Vorspeise und verwaiste Vorspeisen bei voller Menge', () => {
    expect(shares(m('a', 'stew'), m('b', 'soup', { starterForMealId: 'weg' }), m('c', 'pasta'))).toEqual({})
  })
  it('zählt gelöschte und in andere Slots verschobene Vorspeisen nicht', () => {
    expect(shares(m('a', 'stew'), m('b', 'soup', { starterForMealId: 'a', deletedAt: 'x' }))).toEqual({})
    expect(shares(m('a', 'stew'), m('b', 'soup', { starterForMealId: 'a', slot: 'lunch' }))).toEqual({})
  })
  it('nutzt die eingestellten Anteile des Haushalts; volle Menge zählt nicht als angepasst', () => {
    const own = { main: 0.5, starter: 1, dishAsStarter: 0.25 }
    const meals = [m('a', 'stew'), m('b', 'soup', { starterForMealId: 'a' })]
    expect(Object.fromEntries(portionShares(meals, recipes, own))).toEqual({ a: 0.5 })
  })
  it('ändert von Hand eingetragene Mengen freier Gerichte nicht', () => {
    const custom = { name: 'Oliven', ingredients: [] }
    expect(shares(m('a', 'stew'), m('b', '', { custom, starterForMealId: 'a' }))).toEqual({ a: 0.75 })
    expect(shares(m('a', '', { custom }), m('b', 'soup', { starterForMealId: 'a' }))).toEqual({ b: 0.75 })
  })
})
