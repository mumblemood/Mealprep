import { describe, expect, it } from 'vitest'
import { draftDiet, normalizeDiet, recipeFitsDiet } from './diet'

const veggie = { baseDiet: 'vegetarian' as const, tags: ['Pasta'] }
const vegan = { baseDiet: 'vegan' as const, tags: ['Vegetarisch'] }
const meatOriginal = { baseDiet: 'vegetarian' as const, tags: ['Original mit Fleisch'] }
const veganMeatOriginal = { baseDiet: 'vegan' as const, tags: ['Original mit Fleisch'] }

describe('Ernährungs-Vorfilter', () => {
  it('vegetarisch: ohne umgebaute Fleischgerichte, vegane zählen mit', () => {
    expect([veggie, vegan, meatOriginal, veganMeatOriginal].map((r) => recipeFitsDiet(r, 'vegetarian'))).toEqual([true, true, false, false])
  })

  it('vegan ist eine Teilmenge von vegetarisch, „alles“ lässt alles durch', () => {
    expect([veggie, vegan, meatOriginal, veganMeatOriginal].map((r) => recipeFitsDiet(r, 'vegan'))).toEqual([false, true, false, false])
    expect([veggie, vegan, meatOriginal, veganMeatOriginal].every((r) => recipeFitsDiet(r, 'all'))).toBe(true)
  })

  it('blendet Rezepte mit Fleisch oder Fisch in der Basis aus, auch ohne passenden Tag', () => {
    const meat = { baseDiet: 'meat' as const, tags: ['Vegetarisch'] }
    const fish = { baseDiet: 'fish' as const, tags: [] }
    for (const r of [meat, fish]) expect((['all', 'vegetarian', 'vegan'] as const).map((d) => recipeFitsDiet(r, d))).toEqual([true, false, false])
  })

  it('liest unbekannte Werte als „alles“', () => {
    expect(normalizeDiet('vegan')).toBe('vegan')
    expect(normalizeDiet('fleisch')).toBe('all')
    expect(normalizeDiet(undefined)).toBe('all')
  })

  it('Bauküche: eigene Auswahl gilt, bis sich der Vorfilter ändert', () => {
    expect(draftDiet({ diet: 'vegan' }, 'all')).toBe('vegan')
    expect(draftDiet({}, 'vegetarian')).toBe('vegetarian')
    expect(draftDiet({ diet: 'all', baseDiet: 'vegetarian' }, 'vegetarian')).toBe('all')
    expect(draftDiet({ diet: 'vegetarian', baseDiet: 'vegetarian' }, 'all')).toBe('all')
    expect(draftDiet({ diet: 'vegan' }, undefined)).toBe('vegan')
  })
})
