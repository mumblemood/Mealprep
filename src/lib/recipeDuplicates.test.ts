import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { recipeOrigin, findDuplicateRecipes, planRecipeImport, preferredDuplicate, recipeNameKey } from './recipeDuplicates'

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

describe('recipeOrigin', () => {
  it('erkennt eingebaut, eigene (UUID) und Importquellen am Präfix', () => {
    expect(recipeOrigin('recipe-bk-x')).toBe('builtin')
    expect(recipeOrigin('3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b')).toBe('own')
    expect(recipeOrigin('bme-menemen')).toBe('bme')
    expect(recipeOrigin('mg-yt-abc-1')).toBe('mg')
  })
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

  it('findet gleiche Quellen-Links bei unterschiedlicher Herkunft', () => {
    const url = 'https://app.cookwell.com/recipe/chicken-fajita-bowl'
    const groups = findDuplicateRecipes([
      recipe('recipe-bk-fajita-bowl', 'Fajita-Bowl mit schwarzen Bohnen', { source: { name: 'Ethan', url } }),
      recipe('cw-chicken-fajita-bowl', 'Hähnchen-Fajita-Bowl', { description: `Bowl. Quelle: Ethan Chlebowski, ${url}` }),
      // mehrere Rezepte einer Seite oder eines Videos sind keine Dubletten – auch quellenübergreifend
      recipe('mg-seite-1', 'Reis', { description: 'Quelle: Life by Mike G, https://lifebymikeg.com/s' }),
      recipe('mg-seite-2', 'Salsa', { description: 'Quelle: Life by Mike G, https://lifebymikeg.com/s' }),
      recipe('me-hummus', 'Hummus', { description: 'Quelle: Middle Eats, https://www.youtube.com/watch?v=aaa' }),
      recipe('mg-yt-bbb-0', 'Grüne Pasta', { description: 'Quelle: Life by Mike G, https://www.youtube.com/watch?v=bbb' }),
      recipe('mg-yt-aaa-1', 'Falafel', { description: 'Quelle: Life by Mike G, https://www.youtube.com/watch?v=aaa' }),
    ])
    expect(groups.map((g) => g.map((r) => r.id))).toEqual([['recipe-bk-fajita-bowl', 'cw-chicken-fajita-bowl']])
  })

  it('verbindet Name- und Link-Treffer zu einer Gruppe', () => {
    const groups = findDuplicateRecipes([
      recipe('a', 'Dal', { source: { name: 'X', url: 'https://x.de/dal' } }),
      recipe('cw-dal', 'Linsen-Dal', { source: { name: 'X', url: 'https://x.de/dal' } }),
      recipe('mg-dal', 'Dal'),
    ])
    expect(groups.map((g) => g.map((r) => r.id).sort())).toEqual([['a', 'cw-dal', 'mg-dal']])
  })
})

describe('preferredDuplicate', () => {
  it('eigenes vor importiertem Original vor eingebautem, dann Favorit und Bild', () => {
    expect(preferredDuplicate([recipe('recipe-a', 'A'), recipe('cw-a', 'A')])?.id).toBe('cw-a')
    expect(preferredDuplicate([recipe('cw-a', 'A'), recipe('a1b2', 'A')])?.id).toBe('a1b2')
    expect(preferredDuplicate([recipe('cw-a', 'A'), recipe('cw-b', 'A', { favorite: true })])?.id).toBe('cw-b')
    expect(preferredDuplicate([recipe('cw-a', 'A'), recipe('cw-b', 'A', { imageUrl: 'https://b.jpg' })])?.id).toBe('cw-b')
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

  it('in der App gelöschte Rezepte bleiben beim erneuten Import gelöscht', () => {
    const plan = planRecipeImport([recipe('cw-a', 'A', { deletedAt: '2026-02-01T00:00:00.000Z' })], [recipe('cw-a', 'A')])
    expect(plan.save).toEqual([])
    expect(plan.keptDeleted).toEqual(['A'])
  })

  it('überspringt Rezepte mit dem Quellen-Link eines eigenen Rezepts, importiert aber Originale eingebauter', () => {
    const url = 'https://app.cookwell.com/recipe/x'
    const plan = planRecipeImport(
      [recipe('recipe-bk-x', 'Veggie-X', { source: { name: 'Ethan', url } }), recipe('a1b2', 'Mein Y', { source: { name: 'E', url: 'https://app.cookwell.com/recipe/y' } })],
      [recipe('cw-x', 'Hähnchen-X', { description: `Quelle: Ethan Chlebowski, ${url}` }), recipe('cw-y', 'Y', { description: 'Quelle: E, https://app.cookwell.com/recipe/y' })],
    )
    expect(plan.save.map((r) => r.id)).toEqual(['cw-x'])
    expect(plan.skipped).toEqual(['Y'])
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
