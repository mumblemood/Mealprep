import { describe, expect, it } from 'vitest'
import type { Recipe, RecipeStep } from '../types'
import { buildFacets, cuisinePreviews, filterRecipes, rankedCuisines, recipeFacetKeys, suggestFacets, tagKey } from './recipeFilter'

const step = (minutes: number): RecipeStep => ({ id: 's', lane: 'stove', startMinute: 0, durationMinutes: minutes, title: 'Kochen', description: '', dependsOn: [] })

function recipe(id: string, tags: string[], extra: Partial<Recipe> = {}): Recipe {
  return {
    id,
    name: id,
    description: '',
    baseDiet: 'vegetarian',
    servings: 2,
    tags,
    ingredients: [],
    optionalAddons: [],
    usablePrepBases: [],
    steps: [step(30)],
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  }
}

const dal = recipe('Dal', ['Indisch', 'Curry'], { baseDiet: 'vegan', steps: [step(15)] })
const korma = recipe('Korma', ['Indisch', 'Curry'], { usablePrepBases: [{ prepItemId: 'reis', unitsPerServing: 1 }] })
const curry = recipe('Thai-Curry', ['Thai', 'Curry'], { favorite: true, imageUrl: 'https://x/thai.jpg' })
const tacos = recipe('Tacos', ['Mexikanisch', 'Taco', 'Exotisch'], { baseDiet: 'vegan' })
const all = [dal, korma, curry, tacos]
const facets = buildFacets(all)
const ctx = { stock: new Map([['reis', 2]]) }

describe('Facetten', () => {
  it('leitet Diät, Zeit, Favorit und Vorrat ab', () => {
    expect([...recipeFacetKeys(dal, ctx)]).toEqual(expect.arrayContaining(['tag:Indisch', 'diaet:vegan', 'zeit:20', 'zeit:45']))
    expect(recipeFacetKeys({ ...korma, baseDiet: 'meat' }, ctx).has('diaet:meat')).toBe(true)
    expect(recipeFacetKeys({ ...korma, baseDiet: 'fish' }, ctx).has('diaet:fish')).toBe(true)
    expect(recipeFacetKeys(korma, ctx).has('vorrat')).toBe(true)
    expect(recipeFacetKeys(korma, { stock: new Map() }).has('vorrat')).toBe(false)
    // Aus Vorrat ab der Hälfte der Zutaten
    expect(recipeFacetKeys(dal, { stock: new Map(), coverage: new Map([[dal.id, 50]]) }).has('vorrat')).toBe(true)
    expect(recipeFacetKeys(dal, { stock: new Map(), coverage: new Map([[dal.id, 40]]) }).has('vorrat')).toBe(false)
    expect(recipeFacetKeys(curry, ctx).has('fav')).toBe(true)
    expect(recipeFacetKeys(recipe('leer', [], { steps: [] }), ctx).has('zeit:20')).toBe(false)
  })

  it('sortiert nach Vorrat-Anteil', () => {
    const coverage = new Map([[tacos.id, 80], [dal.id, 30]])
    const { recipes } = filterRecipes(all, facets, [], '', { stock: new Map(), coverage }, { sort: 'stock' })
    expect(recipes.map((r) => r.name)).toEqual(['Tacos', 'Dal', 'Korma', 'Thai-Curry'])
  })

  it('sammelt unbekannte Tags unter „Weitere“', () => {
    expect(facets.find((f) => f.key === 'tag:Exotisch')?.group).toBe('weitere')
    expect(facets.find((f) => f.key === 'tag:Indisch')?.group).toBe('kueche')
  })
})

describe('filterRecipes', () => {
  it('ODER innerhalb einer Gruppe, UND zwischen Gruppen', () => {
    const names = (active: string[]) => filterRecipes(all, facets, active, '', ctx).recipes.map((r) => r.name)
    expect(names(['tag:Indisch', 'tag:Thai'])).toEqual(['Dal', 'Korma', 'Thai-Curry'])
    expect(names(['tag:Indisch', 'diaet:vegan'])).toEqual(['Dal'])
    expect(names(['tag:Curry', 'tag:Mexikanisch'])).toEqual([])
  })

  it('zählt Treffer im Kontext der übrigen Auswahl', () => {
    const { counts } = filterRecipes(all, facets, ['diaet:vegan'], '', ctx)
    expect(counts.get('tag:Indisch')).toBe(1)
    expect(counts.get('tag:Thai') ?? 0).toBe(0)
    // eigene Gruppe: Zahl zeigt, was die Facette allein bringt
    expect(counts.get('diaet:vegan')).toBe(2)
    const indisch = filterRecipes(all, facets, ['tag:Indisch'], '', ctx).counts
    expect(indisch.get('tag:Thai')).toBe(1)
    expect(indisch.get('diaet:vegan')).toBe(1)
  })

  it('verbindet Suchtext und Facetten', () => {
    expect(filterRecipes(all, facets, ['tag:Curry'], 'korma', ctx).recipes.map((r) => r.name)).toEqual(['Korma'])
  })
})

describe('Typ und Sortierung', () => {
  const sauce = recipe('Raita', ['Indisch', 'Dip'], { kind: 'component' })
  const withSauce = [...all, sauce]

  it('trennt Gerichte und Bausteine – auch in den Zählern', () => {
    const dishes = filterRecipes(withSauce, facets, [], '', ctx, { kind: 'dish' })
    expect(dishes.recipes.map((r) => r.name)).not.toContain('Raita')
    expect(dishes.counts.get('tag:Indisch')).toBe(2)
    expect(filterRecipes(withSauce, facets, [], '', ctx, { kind: 'component' }).recipes.map((r) => r.name)).toEqual(['Raita'])
  })

  it('sortiert zufällig, aber stabil je Mischung; Suchtreffer gehen vor', () => {
    const names = (seed: number) => filterRecipes(all, facets, [], '', ctx, { sort: 'random', seed }).recipes.map((r) => r.name).join()
    expect(names(7)).toBe(names(7))
    const seeds = new Set(Array.from({ length: 8 }, (_, i) => names(i)))
    expect(seeds.size).toBeGreaterThan(1)
    expect(filterRecipes(all, facets, [], 'korma', ctx, { sort: 'random', seed: 3 }).recipes[0]?.name).toBe('Korma')
  })

  it('„Schnellste zuerst“ nach Dauer', () => {
    expect(filterRecipes(all, facets, [], '', ctx, { sort: 'time' }).recipes[0]?.name).toBe('Dal')
  })
})

describe('Vorschläge und Küchen-Kacheln', () => {
  it('schlägt Tags beim Tippen vor – auch über Aliase', () => {
    const { counts } = filterRecipes(all, facets, [], '', ctx)
    expect(suggestFacets('ind', facets, counts, []).map((f) => f.key)[0]).toBe('tag:Indisch')
    expect(suggestFacets('indian', facets, counts, []).map((f) => f.key)).toContain('tag:Indisch')
    expect(suggestFacets('ind', facets, counts, ['tag:Indisch']).map((f) => f.key)).not.toContain('tag:Indisch')
    expect(suggestFacets('i', facets, counts, [])).toEqual([])
  })

  it('sortiert Küchen nach Menge und wählt ein Vorschaubild', () => {
    const totals = filterRecipes(all, facets, [], '', ctx).counts
    expect(rankedCuisines(facets, totals)[0]?.key).toBe('tag:Indisch')
    expect(cuisinePreviews(all).get(tagKey('Thai'))?.id).toBe('Thai-Curry')
    expect(cuisinePreviews(all).has(tagKey('Indisch'))).toBe(false)
  })
})

describe('Filter nach Quelle / Autor', () => {
  const ethan1 = recipe('cw-a', ['Cookwell'], { description: 'A. Quelle: Ethan Chlebowski, https://app.cookwell.com/recipe/a' })
  const ethan2 = recipe('cw-b', ['Cookwell'], { description: 'B. Quelle: Ethan Chlebowski, https://app.cookwell.com/recipe/b' })
  const bk = recipe('recipe-bk-x', ['Baukasten'], { source: { name: 'Ethan Chlebowski (Cookwell)' } })
  const tim = recipe('bme-menemen', ['Brot mit Ei'], { description: 'Quelle: Brot mit Ei (Tim Armann), https://www.youtube.com/watch?v=x' })
  const none = recipe('ohne', [])
  const list = [ethan1, ethan2, bk, tim, none]
  const fs = buildFacets(list)

  it('baut je Autor eine Facette mit der häufigsten Schreibweise, meiste zuerst', () => {
    const sources = fs.filter((f) => f.group === 'quelle')
    expect(sources.map((f) => f.label)).toEqual(['Ethan Chlebowski', 'Brot mit Ei (Tim Armann)', 'Ohne Quelle'])
    expect(sources[0]?.aliases).toEqual(expect.arrayContaining(['Ethan Chlebowski (Cookwell)', 'Cookwell']))
    expect(fs.some((f) => f.key === tagKey('Cookwell'))).toBe(false)
  })

  it('filtert nach Autor und findet ihn über die Suche', () => {
    const ethan = fs.find((f) => f.label === 'Ethan Chlebowski')!
    const { recipes, counts } = filterRecipes(list, fs, [ethan.key], '', ctx)
    expect(recipes.map((r) => r.id).sort()).toEqual(['cw-a', 'cw-b', 'recipe-bk-x'])
    expect(counts.get('quelle:ohne')).toBe(1)
    expect(suggestFacets('tim', fs, counts, []).map((f) => f.label)).toContain('Brot mit Ei (Tim Armann)')
  })
})
