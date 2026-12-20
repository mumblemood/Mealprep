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
    expect(recipeFacetKeys(korma, ctx).has('vorrat')).toBe(true)
    expect(recipeFacetKeys(korma, { stock: new Map() }).has('vorrat')).toBe(false)
    expect(recipeFacetKeys(curry, ctx).has('fav')).toBe(true)
    expect(recipeFacetKeys(recipe('leer', [], { steps: [] }), ctx).has('zeit:20')).toBe(false)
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
