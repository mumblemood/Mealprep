import { describe, expect, it } from 'vitest'
import { guessRecipeKind, recipeKind, shuffleRank } from './recipeKind'

describe('Rezepttyp', () => {
  it('ohne Angabe ist ein Rezept ein Gericht', () => {
    expect(recipeKind({})).toBe('dish')
    expect(recipeKind({ kind: 'component' })).toBe('component')
  })

  it.each([
    [['Sauce', 'Grundrezept'], 'component'],
    [['Beilage', 'Meal-Prep'], 'component'],
    [['Brot', 'Fermentation'], 'component'],
    [['Bowl', 'Grundrezept', 'Sauce'], 'dish'],
    [['Hauptgericht', 'Sauce'], 'dish'],
    [['Meal-Prep'], 'dish'],
    [[], 'dish'],
  ] as const)('%j → %s', (tags, kind) => {
    expect(guessRecipeKind({ tags: [...tags] })).toBe(kind)
  })
})

describe('shuffleRank', () => {
  it('ist je Mischung stabil und mischt je Seed anders', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `r${i}`)
    const order = (seed: number) => [...ids].sort((a, b) => shuffleRank(a, seed) - shuffleRank(b, seed)).join()
    expect(order(1)).toBe(order(1))
    expect(order(1)).not.toBe(order(2))
  })
})
