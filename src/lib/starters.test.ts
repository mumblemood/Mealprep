import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { canAddStarter, classifyCourse, groupStarters, isStarterCandidate, starterMealFor } from './starters'

const recipe = (partial: Partial<Recipe> & Pick<Recipe, 'id'>): Recipe => ({
  name: partial.id,
  description: '',
  baseDiet: 'vegetarian',
  servings: 2,
  tags: [],
  ingredients: [],
  optionalAddons: [],
  usablePrepBases: [],
  steps: [],
  updatedAt: '',
  ...partial,
})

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

  it('bietet die Vorspeise nur bei offenen Rezept-Gerichten an', () => {
    const lasagne = recipe({ id: 'l', tags: ['Hauptgericht'] })
    expect(canAddStarter({}, lasagne)).toBe(true)
    expect(canAddStarter({}, recipe({ id: 'x' }))).toBe(true)
    expect(canAddStarter({ cookedAt: '2026-12-21T12:00:00Z' }, lasagne)).toBe(false)
    expect(canAddStarter({ custom: { name: 'Pizza', ingredients: [] } }, undefined)).toBe(false)
    expect(canAddStarter({}, recipe({ id: 's', tags: ['Salat'] }))).toBe(false)
    expect(canAddStarter({}, recipe({ id: 'c', kind: 'component' }))).toBe(false)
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
})
