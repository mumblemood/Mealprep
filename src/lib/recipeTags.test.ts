import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { CUISINES, TAG_GROUPS, canonicalTag, detectCuisines, normalizeTags, tidyRecipeTags, withDietTags } from './recipeTags'

const ing = (name: string) => ({ id: name, name, amount: 1, unit: 'g', category: 'Gemüse' as const })
const r = (name: string, extra: Partial<Pick<Recipe, 'description' | 'ingredients' | 'tags'>> = {}) => ({
  name,
  description: '',
  ingredients: [],
  tags: [],
  ...extra,
})

describe('Tag-Ordnung', () => {
  it('führt Schreibweisen zusammen', () => {
    expect(canonicalTag('Tacos')).toBe('Taco')
    expect(canonicalTag('indian')).toBe('Indisch')
    expect(canonicalTag('Proteinreich')).toBe('High-Protein')
    expect(canonicalTag('Thailändisch')).toBe('Thai')
    expect(canonicalTag('Quick Meals')).toBe('Schnell')
    expect(canonicalTag('Mein eigener Tag')).toBe('Mein eigener Tag')
  })

  it('entfernt Dubletten, Diät-Tags und „Asiatisch“ neben konkreter Küche', () => {
    expect(normalizeTags(['Tacos', 'Taco', ' Vegan ', 'Asiatisch', 'Wok-Gericht', 'Thailändisch'])).toEqual(['Taco', 'Wok', 'Thai'])
    expect(normalizeTags(['Asiatisch', 'Wok'])).toEqual(['Asiatisch', 'Wok'])
  })

  it('jeder Tag und Alias gehört zu genau einer Gruppe', () => {
    const seen = new Map<string, string>()
    for (const g of TAG_GROUPS)
      for (const d of g.tags)
        for (const name of [d.tag, ...(d.aliases ?? [])]) {
          const key = name.toLowerCase()
          expect(seen.get(key), `${name} doppelt`).toBeUndefined()
          seen.set(key, g.id)
        }
    expect(CUISINES.every((c) => c.emoji && c.tint)).toBe(true)
  })
})

describe('Tag „Vegetarisch“', () => {
  it('bleibt beim Aufräumen erhalten, Aliase werden zusammengeführt', () => {
    expect(normalizeTags(['Veggie', 'vegetarisch', 'Schnell'])).toEqual(['Vegetarisch', 'Schnell'])
  })

  it('verträgt sich nicht mit „Original mit Fleisch“', () => {
    expect(normalizeTags(['Vegetarisch', 'Original mit Fleisch'])).toEqual(['Original mit Fleisch'])
  })

  it('wird ergänzt, wenn das Original kein Fleisch enthielt', () => {
    expect(withDietTags(['Indisch', 'Curry'], 'vegan')).toEqual(['Indisch', 'Curry', 'Vegetarisch'])
    expect(withDietTags(['Burger', 'Original mit Fleisch'], 'vegetarian')).toEqual(['Burger', 'Original mit Fleisch'])
    expect(withDietTags(['Vegetarisch'], 'vegetarian')).toEqual(['Vegetarisch'])
  })

  it('entfällt bei Fleisch oder Fisch in der Basis, ebenso „Original mit Fleisch“', () => {
    expect(withDietTags(['Curry', 'Veggie'], 'meat')).toEqual(['Curry'])
    expect(withDietTags(['Curry', 'Original mit Fleisch'], 'fish')).toEqual(['Curry'])
  })
})

describe('Küchen-Erkennung', () => {
  it.each([
    ['Hähnchen-Biryani', 'Indisch'],
    ['Spätzle mit Muskatkürbis & Hirtenkäse', 'Deutsch'],
    ['Bohnen-Tacos mit Pico de Gallo', 'Mexikanisch'],
    ['Gochujang-Bowl mit knusprigem Sojahack', 'Koreanisch'],
    ['Banh-Mi-Reisbowl mit mariniertem Tofu', 'Vietnamesisch'],
    ['Pasta alla Carbonara', 'Italienisch'],
    ['Knusprige Airfryer-Falafel-Bowls', 'Orientalisch'],
    ['Huevos Rancheros', 'Mexikanisch'],
  ])('%s → %s', (name, cuisine) => {
    expect(detectCuisines(r(name))[0]).toBe(cuisine)
  })

  it('nimmt Zutaten dazu und lässt Allgemeines ohne Küche', () => {
    expect(detectCuisines(r('Schnelle Pfanne', { ingredients: [ing('Gochujang')] }))).toEqual(['Koreanisch'])
    expect(detectCuisines(r('Fluffiger Reis'))).toEqual([])
  })

  it('ergänzt nur, wenn noch keine Küche da ist', () => {
    expect(tidyRecipeTags(r('Butter Chicken', { tags: ['Curry'] }))).toEqual(['Indisch', 'Curry'])
    expect(tidyRecipeTags(r('Butter Chicken', { tags: ['Mexican'] }))).toEqual(['Mexikanisch'])
  })
})
