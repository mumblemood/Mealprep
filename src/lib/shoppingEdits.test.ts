import { describe, expect, it } from 'vitest'
import type { ShoppingListItem } from '../types'
import { applyShoppingEdits, normalizeShoppingUnit, parseAmount, parseQuantity } from './shoppingEdits'

describe('parseQuantity', () => {
  it('erkennt vorangestellte Mengen mit und ohne Einheit', () => {
    expect(parseQuantity('2 Zitronen')).toEqual({
      name: 'Zitronen',
      amount: 2,
    })
    expect(parseQuantity('500 g Hackfleisch')).toEqual({
      name: 'Hackfleisch',
      amount: 500,
      unit: 'g',
    })
    expect(parseQuantity('1,5l Milch')).toEqual({
      name: 'Milch',
      amount: 1.5,
      unit: 'l',
    })
    expect(parseQuantity('3 Stück Paprika')).toEqual({
      name: 'Paprika',
      amount: 3,
      unit: 'Stk',
    })
    expect(parseQuantity('2 Pck. Butter')).toEqual({
      name: 'Butter',
      amount: 2,
      unit: 'Pck',
    })
  })
  it('erkennt nachgestellte Mengen', () => {
    expect(parseQuantity('Milch 2 l')).toEqual({
      name: 'Milch',
      amount: 2,
      unit: 'l',
    })
    expect(parseQuantity('Eier 10')).toEqual({ name: 'Eier', amount: 10 })
  })
  it('lässt Text ohne Menge unverändert', () => {
    expect(parseQuantity('Spülmittel')).toEqual({ name: 'Spülmittel' })
    expect(parseQuantity('Tomaten passiert')).toEqual({
      name: 'Tomaten passiert',
    })
  })
})

describe('parseAmount / normalizeShoppingUnit', () => {
  it('liest Komma, Punkt und Brüche', () => {
    expect(parseAmount('1,5')).toBe(1.5)
    expect(parseAmount('0.25')).toBe(0.25)
    expect(parseAmount('1/2')).toBe(0.5)
    expect(parseAmount('')).toBeUndefined()
    expect(parseAmount('abc')).toBeUndefined()
  })
  it('vereinheitlicht bekannte Einheiten', () => {
    expect(normalizeShoppingUnit('stück')).toBe('Stk')
    expect(normalizeShoppingUnit('Kg')).toBe('kg')
    expect(normalizeShoppingUnit('Schale')).toBe('Schale')
  })
})

describe('applyShoppingEdits', () => {
  const item = (key: string, name: string, amount: number, unit: string): ShoppingListItem => ({
    key,
    name,
    amount,
    unit,
    category: 'Gemüse',
    sources: ['Curry'], mealIds: [],
  })
  const groups = [
    {
      category: 'Gemüse' as const,
      items: [item('zwiebel|stk', 'Zwiebel', 3, 'Stk'), item('karotte|g', 'Karotte', 200, 'g')],
    },
  ]

  it('übernimmt Name, Menge und Einheit und merkt sich das Original', () => {
    const res = applyShoppingEdits(groups, [
      {
        id: 'karotte|g',
        checked: false,
        name: 'Möhren',
        amount: 1,
        unit: 'kg',
        updatedAt: '',
      },
    ])
    const k = res.items.find((i) => i.key === 'karotte|g')!
    expect(k).toMatchObject({
      name: 'Möhren',
      amount: 1,
      unit: 'kg',
      original: { name: 'Karotte', amount: 200, unit: 'g' },
    })
    expect(res.items.find((i) => i.key === 'zwiebel|stk')!.original).toBeUndefined()
  })

  it('nimmt entfernte Einträge aus der Liste und Gruppe', () => {
    const res = applyShoppingEdits(groups, [
      { id: 'zwiebel|stk', checked: false, removed: true, updatedAt: '' },
      { id: 'karotte|g', checked: false, removed: true, updatedAt: '' },
    ])
    expect(res.items).toEqual([])
    expect(res.byCategory).toEqual([])
    expect(res.removed.map((i) => i.name)).toEqual(['Zwiebel', 'Karotte'])
  })

  it('reiner Abhak-Status ändert nichts am Eintrag', () => {
    const res = applyShoppingEdits(groups, [{ id: 'zwiebel|stk', checked: true, updatedAt: '' }])
    expect(res.items[0]).toEqual(groups[0]!.items[0])
  })
})
