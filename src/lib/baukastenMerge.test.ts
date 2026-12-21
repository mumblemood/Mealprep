import { describe, expect, it } from 'vitest'
import type { Ingredient, Recipe } from '../types'
import { absorbBaukastenRecipe, ingredientKey } from './baukastenMerge'

const ing = (name: string, base?: string): Ingredient => ({ id: name, name, amount: 1, unit: 'Stk', category: 'Sonstiges', ...(base ? { coveredByPrepBaseId: base } : {}) })
const recipe = (id: string, extra: Partial<Recipe>): Recipe => ({
  id, name: id, description: '', baseDiet: 'vegetarian', servings: 2, tags: [], ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '2026-01-01T00:00:00.000Z', ...extra,
})

describe('absorbBaukastenRecipe', () => {
  it('übernimmt Baukasten-Basen und markiert gleichnamige Zutaten', () => {
    const builtin = recipe('recipe-bk-x', {
      usablePrepBases: [{ prepItemId: 'reis', unitsPerServing: 1 }, { prepItemId: 'teriyaki', unitsPerServing: 1 }],
      ingredients: [ing('Jasminreis', 'reis'), ing('Sojasauce', 'teriyaki'), ing('Tofu natur')],
    })
    const original = recipe('cw-x', {
      name: 'Teriyaki-Hähnchen',
      tags: ['Japanisch', 'Cookwell'],
      usablePrepBases: [{ prepItemId: 'reis', unitsPerServing: 2 }],
      ingredients: [ing('Jasminreis, ungekocht'), ing('Sojasauce'), ing('Gurke')],
    })
    const merged = absorbBaukastenRecipe(original, builtin)
    expect(merged.name).toBe('Teriyaki-Hähnchen')
    expect(merged.usablePrepBases).toEqual([{ prepItemId: 'reis', unitsPerServing: 2 }, { prepItemId: 'teriyaki', unitsPerServing: 1 }])
    expect(merged.ingredients.map((i) => i.coveredByPrepBaseId)).toEqual(['reis', 'teriyaki', undefined])
    expect(merged.tags).toEqual(['Japanisch', 'Cookwell', 'Baukasten'])
  })

  it('Zutatenschlüssel ohne Zusätze', () => {
    expect(ingredientKey('Jasminreis (gekocht), kalt')).toBe(ingredientKey('jasminreis'))
  })
})
