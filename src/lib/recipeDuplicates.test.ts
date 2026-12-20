import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { findDuplicateRecipes, planRecipeImport, recipeNameKey } from './recipeDuplicates'

const recipe = (id: string, name: string, extra: Partial<Recipe> = {}): Recipe => ({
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
})

describe('recipeNameKey', () => {
  it('ignoriert Schreibweise, Umlaute und Klammerzusätze', () => {
    expect(recipeNameKey('Gemüse-Korma')).toBe(recipeNameKey('gemuse korma (mild)'))
    expect(recipeNameKey('Gemüse-Korma')).not.toBe(recipeNameKey('Gemüse-Curry'))
  })
})

describe('findDuplicateRecipes', () => {
  it('findet gleichnamige aktive Rezepte', () => {
    const groups = findDuplicateRecipes([
      recipe('a', 'Hummus'),
      recipe('b', 'hummus'),
      recipe('c', 'Falafel'),
      recipe('d', 'Falafel', { deletedAt: '2026-01-02T00:00:00.000Z' }),
    ])
    expect(groups.map((g) => g.map((r) => r.id))).toEqual([['a', 'b']])
  })
})

describe('planRecipeImport', () => {
  it('überspringt Dubletten aus Bestand und Datei', () => {
    const plan = planRecipeImport(
      [recipe('seed', 'Gemüse-Korma')],
      [recipe('cw-korma', 'Gemüse Korma'), recipe('x', 'Dal'), recipe('y', 'Dal'), recipe('x', 'Dal')],
    )
    expect(plan.save.map((r) => r.id)).toEqual(['x'])
    expect(plan.skipped).toEqual(['Gemüse Korma', 'Dal', 'Dal'])
  })

  it('aktualisiert gleiche IDs und behält ein in der App gesetztes Bild', () => {
    const plan = planRecipeImport(
      [recipe('cw-a', 'A', { imageUrl: 'data:image/jpeg;base64,EIGEN' })],
      [recipe('cw-a', 'A neu', { imageUrl: 'https://quelle/a.jpg' }), recipe('cw-b', 'B', { imageUrl: 'https://quelle/b.jpg' })],
    )
    expect(plan.save.find((r) => r.id === 'cw-a')).toMatchObject({ name: 'A neu', imageUrl: 'data:image/jpeg;base64,EIGEN' })
    expect(plan.save.find((r) => r.id === 'cw-b')?.imageUrl).toBe('https://quelle/b.jpg')
  })

  it('behält beim erneuten Import den Favoriten-Status', () => {
    const plan = planRecipeImport([recipe('a', 'Dal', { favorite: true })], [recipe('a', 'Dal', { tags: ['Indisch'] })])
    expect(plan.save[0]).toMatchObject({ favorite: true, tags: ['Indisch'] })
  })

  it('Rezepttyp: aus der Datei, sonst vorhanden, sonst geschätzt', () => {
    const existing = [recipe('a', 'Raita', { kind: 'component' }), recipe('b', 'Dal', { kind: 'component' })]
    const plan = planRecipeImport(existing, [recipe('a', 'Raita'), recipe('b', 'Dal', { kind: 'dish' }), recipe('c', 'Salsa', { tags: ['Sauce'] })])
    expect(plan.save.map((r) => r.kind)).toEqual(['component', 'dish', 'component'])
  })

  it('ergänzt Bilder vorhandener Rezepte ohne Bild', () => {
    const plan = planRecipeImport(
      [recipe('seed-1', 'Eins'), recipe('seed-2', 'Zwei', { imageUrl: 'https://eigen/2.jpg' })],
      [],
      { 'seed-1': 'https://quelle/1.jpg', 'seed-2': 'https://quelle/2.jpg', fehlt: 'https://quelle/x.jpg' },
    )
    expect(plan.imagesAdded).toBe(1)
    expect(plan.save).toHaveLength(1)
    expect(plan.save[0]).toMatchObject({ id: 'seed-1', imageUrl: 'https://quelle/1.jpg' })
  })
})
