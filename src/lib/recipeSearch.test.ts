import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { lastPlannedDates, normalizeSearch, recentlyPlanned, recipeMatchScore, searchRecipes } from './recipeSearch'

function recipe(id: string, name: string, extra: Partial<Recipe> = {}): Recipe {
  return {
    id,
    name,
    description: '',
    baseDiet: 'vegetarian',
    servings: 2,
    tags: [],
    ingredients: [],
    optionalAddons: [],
    usablePrepBases: [],
    steps: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  }
}

const ing = (name: string) => ({ id: name, name, amount: 1, unit: 'g', category: 'Gemüse' as const })

const spaetzle = recipe('s', 'Spätzle mit Muskatkürbis', { tags: ['Herbst'] })
const curry = recipe('c', 'Kokos-Gemüse-Curry', { ingredients: [ing('Kürbis'), ing('Reis')] })
const bowl = recipe('b', 'Falafel-Bowl', { description: 'Knusprig aus dem Airfryer' })
const all = [spaetzle, curry, bowl]

describe('Rezeptsuche', () => {
  it('normalisiert Umlaute, ß und Akzente', () => {
    expect(normalizeSearch('  Süße  Crème ')).toBe('susse creme')
  })

  it('findet ohne Umlaute und über Wortteile', () => {
    expect(recipeMatchScore(spaetzle, 'spatzle')).toBeGreaterThan(0)
    expect(recipeMatchScore(spaetzle, 'kurbis')).toBeGreaterThan(0)
  })

  it('sucht auch in Tags, Zutaten und Beschreibung', () => {
    expect(searchRecipes(all, 'herbst').map((r) => r.id)).toEqual(['s'])
    expect(searchRecipes(all, 'reis').map((r) => r.id)).toEqual(['c'])
    expect(searchRecipes(all, 'airfryer').map((r) => r.id)).toEqual(['b'])
  })

  it('verlangt, dass alle Suchwörter vorkommen', () => {
    expect(searchRecipes(all, 'kürbis reis').map((r) => r.id)).toEqual(['c'])
    expect(searchRecipes(all, 'kürbis feta')).toEqual([])
  })

  it('bevorzugt Treffer im Namen vor Zutaten', () => {
    expect(searchRecipes(all, 'kürbis').map((r) => r.id)).toEqual(['s', 'c'])
  })

  it('sortiert ohne Suche nach zuletzt geplant, dann alphabetisch', () => {
    const last = lastPlannedDates([
      { recipeId: 'c', date: '2026-12-01' },
      { recipeId: 'c', date: '2026-12-10' },
      { recipeId: 's', date: '2026-12-05' },
    ])
    expect(last.get('c')).toBe('2026-12-10')
    expect(searchRecipes(all, '', last).map((r) => r.id)).toEqual(['c', 's', 'b'])
    expect(recentlyPlanned(all, last).map((r) => r.id)).toEqual(['c', 's'])
  })
})
