import { describe, expect, it } from 'vitest'
import type { BuildingBlock, Ingredient } from '../types'
import { blockInPantry, catalogFromStock, buildPantryIndex, byCoverage, comboCoverage, headWord, inPantry, pantryMatchKey, isStaple, pantryId, recipeCoverage } from './pantry'

const ing = (name: string, category: Ingredient['category'] = 'Gemüse', extra: Partial<Ingredient> = {}): Ingredient => ({ id: name, name, amount: 1, unit: 'Stk', category, ...extra })

describe('Vorrat-Abgleich', () => {
  const index = buildPantryIndex({ names: ['Tomaten', 'Rote Linsen', 'Bio-Rispentomaten 500 g', 'Eier', 'Hähnchen', 'Reis'], spices: ['Kreuzkümmel'] })

  it('nimmt das Kopfwort eines Namens', () => {
    expect(headWord('Rote Linsen')).toBe('linsen')
    expect(headWord('Bio-Rispentomaten 500 g')).toBe('rispentomaten')
    expect(pantryId(' Möhren ')).toBe('have:mohren')
    expect(pantryMatchKey('Kartoffeln')).toBe(pantryMatchKey('Kartoffel'))
    expect(pantryMatchKey('Rote Linsen')).not.toBe(pantryMatchKey('Linsen'))
  })

  it('erkennt Singular/Plural, Zusammensetzungen und Stücke', () => {
    expect(inPantry('Tomate', index)).toBe(true)
    expect(inPantry('Kirschtomaten (rot)', index)).toBe(true)
    expect(inPantry('Ei', index)).toBe(true)
    expect(inPantry('Linsen, rot', index)).toBe(true)
    expect(inPantry('Hähnchenbrust', index)).toBe(true)
  })

  it('verwechselt keine ähnlichen Wörter', () => {
    expect(inPantry('Reisessig', index)).toBe(false)
    expect(inPantry('Tomatenmark', index)).toBe(false)
    expect(inPantry('Paprika', index)).toBe(false)
  })

  it('zählt Salz, Öl, Wasser und Gewürze nicht mit', () => {
    for (const name of ['Salz', 'Pfeffer, frisch gemahlen', 'Olivenöl', 'neutrales Öl', 'Wasser', 'Kreuzkümmel', 'Zimt', 'Paprikapulver']) expect(isStaple(ing(name, 'Trockenvorrat'), index)).toBe(true)
    expect(isStaple(ing('Chili', 'Gewürze'), index)).toBe(true)
    expect(isStaple(ing('Paprika'), index)).toBe(false)
    expect(isStaple(ing('Kokosmilch', 'Trockenvorrat'), index)).toBe(false)
  })

  it('rechnet den Anteil nach Zutaten', () => {
    const c = recipeCoverage({ ingredients: [ing('Tomaten'), ing('Rote Linsen', 'Trockenvorrat'), ing('Zwiebel'), ing('Salz', 'Gewürze'), ing('Olivenöl', 'Trockenvorrat')] }, index)
    expect(c).toEqual({ have: 2, total: 3, percent: 67 })
    expect(recipeCoverage({ ingredients: [ing('Salz', 'Gewürze')] }, index)).toBeUndefined()
  })

  it('zählt Zutaten einer Baukasten-Basis mit Bestand als vorhanden', () => {
    const withBase = buildPantryIndex({ names: [], stockedPrepIds: ['prep-curry'] })
    const c = recipeCoverage({ ingredients: [ing('Currypaste', 'Trockenvorrat', { coveredByPrepBaseId: 'prep-curry' }), ing('Spinat')] }, withBase)
    expect(c?.percent).toBe(50)
  })

  it('sortiert die meisten aus Vorrat zuerst', () => {
    const list = [undefined, { have: 1, total: 4, percent: 25 }, { have: 3, total: 4, percent: 75 }]
    expect([...list].sort(byCoverage).map((c) => c?.percent)).toEqual([75, 25, undefined])
  })
})

describe('Bauküche aus Vorrat', () => {
  const block = (id: string, name: string, ingredients: Ingredient[], extra: Partial<BuildingBlock> = {}) =>
    ({ id, name, ingredients, fridgeTags: [name.toLowerCase()], ...extra }) as unknown as BuildingBlock

  it('erkennt Bausteine im Vorrat und rechnet den Teller nach Zutaten', () => {
    const index = buildPantryIndex({ names: ['Reis'], stockedPrepIds: ['prep-bohnen'] })
    const reis = block('reis', 'Jasminreis', [ing('Jasminreis', 'Trockenvorrat')], { fridgeTags: ['reis'] })
    const bohnen = block('bohnen', 'Schwarze Bohnen', [ing('Bohnen'), ing('Zwiebel')], { prepItemId: 'prep-bohnen' })
    const paprika = block('paprika', 'Paprika', [ing('Paprika')])
    expect(blockInPantry(reis, index)).toBe(true)
    expect(blockInPantry(bohnen, index)).toBe(true)
    expect(blockInPantry(paprika, index)).toBe(false)
    expect(comboCoverage([reis, bohnen, paprika], index)).toEqual({ have: 3, total: 4, percent: 75 })
  })

  it('filtert je Slot auf Bausteine im Vorrat, ohne Slots zu leeren', () => {
    const index = buildPantryIndex({ names: ['Reis'] })
    const catalog = [
      block('reis', 'Jasminreis', [], { slot: 'base', fridgeTags: ['reis'] }),
      block('nudeln', 'Nudeln', [], { slot: 'base' }),
      block('paprika', 'Paprika', [], { slot: 'veg' }),
      block('gurke', 'Gurke', [], { slot: 'veg' }),
    ]
    expect(catalogFromStock(catalog, index).map((b) => b.id)).toEqual(['reis', 'paprika', 'gurke'])
  })
})
