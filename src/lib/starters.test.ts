import { describe, expect, it } from 'vitest'
import { canAddStarter, classifyCourse, groupStarters, isStarterCandidate, starterMealFor } from './starters'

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
