import { describe, expect, it } from 'vitest'
import { BUILDING_BLOCKS } from '../seed/modules'
import { BAUKASTEN_PREP_IDS } from '../seed/baukasten'
import { comboShoppingList } from './comboShopping'
import { decodeCombo, encodeCombo } from './comboShare'

const a = { picks: { base: 'b-jasminreis', protein: 'p-tofu', veg: 'v-gurke', sauce: 's-erdnuss' }, servings: 2, focus: 'balanced' as const, spice: 0 as const }
const b = { picks: { base: 'b-jasminreis', protein: 'p-bohnen', veg: 'v-gurke', sauce: 's-pico' }, servings: 1, focus: 'balanced' as const, spice: 2 as const }

describe('comboShoppingList', () => {
  it('bündelt Zutaten über mehrere Kombis', () => {
    const { items } = comboShoppingList([a, b], BUILDING_BLOCKS)
    expect(items.find((i) => i.name === 'Jasminreis')!.amount).toBe(225)
    expect(items.find((i) => i.name === 'Salatgurke')!.amount).toBe(1.2)
    expect(items.find((i) => i.name === 'Chiliflocken')!.amount).toBe(0.5)
  })

  it('nutzt vorgekochte Bausteine und markiert Vorrat', () => {
    const stock = [
      { id: BAUKASTEN_PREP_IDS.jasminreis, name: 'Jasminreis (gekocht)', portionsAvailable: 2 },
      { id: 'x', name: 'Tofu natur', portionsAvailable: 1 },
    ]
    const { items, fromPrep } = comboShoppingList([a, b], BUILDING_BLOCKS, stock)
    expect(fromPrep).toEqual([expect.objectContaining({ portions: 2 })])
    expect(items.find((i) => i.name === 'Jasminreis')!.amount).toBe(75)
    expect(items.find((i) => i.name === 'Tofu natur')!.inStock).toBe('Tofu natur')
  })
})

describe('comboShare', () => {
  it('kodiert und dekodiert verlustfrei', () => {
    const state = { picks: { base: 'b-quinoa', protein: 'p-tofu', veg: 'v-gurke', sauce: 's-tahini' }, servings: 3, spice: 2 as const, focus: 'protein' as const }
    const code = encodeCombo(state)
    expect(code).toBe('b-quinoa~p-tofu~v-gurke~s-tahini~~3~2~protein')
    expect(decodeCombo(code, BUILDING_BLOCKS)).toEqual(state)
  })
  it('lehnt kaputte Codes ab', () => {
    expect(decodeCombo('p-tofu~~~~~2~1~balanced', BUILDING_BLOCKS)).toBeNull()
    expect(decodeCombo('quatsch', BUILDING_BLOCKS)).toBeNull()
  })
})
