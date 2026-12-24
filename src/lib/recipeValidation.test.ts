import { describe, expect, it } from 'vitest'
import { createInitialRecipes } from '../seed/initialData'
import { createTafelRecipes } from '../seed/tafel'
import { findDependencyCycle, nominalDuration, normalizeRecipe, parseRecipeImport, validateRecipe } from './recipeValidation'

const [spaetzle] = createInitialRecipes()

describe('validateRecipe', () => {
  it('akzeptiert die Seed-Rezepte', () => {
    for (const r of createInitialRecipes()) expect(validateRecipe(r)).toEqual([])
  })

  it('meldet fehlende Namen, unbekannte Abhängigkeiten und Zyklen', () => {
    const r = normalizeRecipe({
      name: '',
      steps: [
        { id: 'a', title: 'A', durationMinutes: 1, dependsOn: ['b'] },
        { id: 'b', title: 'B', durationMinutes: 1, dependsOn: ['a', 'x'] },
      ],
    })
    const errors = validateRecipe(r)
    expect(errors.some((e) => e.includes('Namen'))).toBe(true)
    expect(errors.some((e) => e.includes('unbekanntem Schritt „x“'))).toBe(true)
    expect(errors.some((e) => e.includes('Zirkuläre'))).toBe(true)
  })
})

describe('findDependencyCycle', () => {
  it('findet keinen Zyklus in Seed-Rezepten', () => {
    for (const r of createInitialRecipes()) expect(findDependencyCycle(r.steps)).toBeNull()
  })
})

describe('parseRecipeImport', () => {
  it('liest ein einzelnes Rezept', () => {
    const res = parseRecipeImport(JSON.stringify(spaetzle))
    expect(res.errors).toEqual([])
    expect(res.recipes[0]).toEqual(spaetzle)
  })

  it('liest Arrays und Snapshots', () => {
    const all = createInitialRecipes()
    expect(parseRecipeImport(JSON.stringify(all)).recipes).toHaveLength(4)
    expect(parseRecipeImport(JSON.stringify({ app: 'mealmatrix', recipes: all })).recipes).toHaveLength(4)
  })

  it('meldet kaputtes JSON und ungültige Rezepte', () => {
    expect(parseRecipeImport('{nope').errors[0]).toMatch(/kein gültiges JSON/)
    const res = parseRecipeImport(JSON.stringify([{ name: 'Ok', servings: 2 }, { name: '' }]))
    expect(res.recipes).toHaveLength(1)
    expect(res.errors).toHaveLength(1)
  })
})

describe('nominalDuration', () => {
  it('ignoriert Add-on-Schritte', () => {
    expect(nominalDuration(spaetzle!)).toBe(41)
  })
})

describe('Rezeptbilder im Import', () => {
  it('übernimmt gültige Bild-URLs und verwirft ungültige', () => {
    expect(['vegan', 'vegetarian', 'fish', 'meat', 'quatsch'].map((baseDiet) => normalizeRecipe({ name: 'A', baseDiet }).baseDiet)).toEqual(['vegan', 'vegetarian', 'fish', 'meat', 'vegetarian'])
    expect(normalizeRecipe({ name: 'A', tips: 'Am Vortag kochen.' }).tips).toBe('Am Vortag kochen.')
    expect(normalizeRecipe({ name: 'A', imageUrl: 'https://x.y/a.jpg' }).imageUrl).toBe('https://x.y/a.jpg')
    expect(normalizeRecipe({ name: 'A', imageUrl: 'javascript:alert(1)' }).imageUrl).toBeUndefined()
  })

  it('liest eine Bilder-Zuordnung für vorhandene Rezepte', () => {
    const res = parseRecipeImport(JSON.stringify({ app: 'mealmatrix', recipes: [], images: { 'recipe-x': 'https://x.y/a.jpg', bad: 'ftp://nope' } }))
    expect(res.errors).toEqual([])
    expect(res.images).toEqual({ 'recipe-x': 'https://x.y/a.jpg' })
  })

  it('meldet eine ungültige Bild-URL im Editor', () => {
    const r = { ...normalizeRecipe({ name: 'A', servings: 2 }), imageUrl: 'kein link' }
    expect(validateRecipe(r).some((e) => e.includes('Bild-URL'))).toBe(true)
  })
})

describe('Tafel-Validierung', () => {
  it('Beispiel-Tafel und ihre Bausteine sind gültig', () => {
    for (const r of createTafelRecipes()) expect(validateRecipe(r), r.name).toEqual([])
  })

  it('liest Bausteine ein und verbietet Selbstbezug', () => {
    const { recipes, errors } = parseRecipeImport(
      JSON.stringify([
        { id: 't', name: 'Fondue', kind: 'platter', components: [{ recipeId: 'brot', portionsPerServing: 0.5 }, { foo: 1 }] },
        { id: 'x', name: 'Kaputt', kind: 'platter', components: [{ recipeId: 'x', portionsPerServing: 1 }] },
      ]),
    )
    expect(recipes[0]).toMatchObject({ kind: 'platter', components: [{ recipeId: 'brot', portionsPerServing: 0.5 }] })
    expect(errors.join()).toContain('nicht sich selbst')
  })
})
