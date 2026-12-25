import { describe, expect, it } from 'vitest'
import type { ShoppingListItem } from '../types'
import { findAtHome, splitAtHome } from './shoppingStock'

const item = (name: string, category: ShoppingListItem['category'] = 'Gemüse', mealIds = ['m1']): ShoppingListItem => ({
  key: name.toLowerCase(),
  name,
  amount: 1,
  unit: 'Stk',
  category,
  sources: ['Gericht'],
  mealIds,
})
const find = (need: string, foods: string[]) => findAtHome({ name: need, category: 'Kühlregal' }, { foods, spices: [] })

describe('findAtHome', () => {
  it('nennt das passende Lebensmittel aus dem Vorrat', () => {
    expect(find('Tomate', ['Reis', 'Tomaten'])).toBe('Tomaten')
    expect(find('Rote Zwiebel', ['Zwiebeln'])).toBe('Zwiebeln')
    expect(find('Hähnchenbrust', ['Hähnchen'])).toBe('Hähnchen')
    expect(find('Tomaten, gewürfelt', ['Tomaten'])).toBe('Tomaten')
  })

  it('hält verschiedene Lebensmittel mit ähnlichem Namen auseinander', () => {
    expect(find('Kokosmilch', ['Milch'])).toBeUndefined()
    expect(find('Milch', ['Kokosmilch'])).toBeUndefined()
    expect(find('Süßkartoffeln', ['Kartoffeln'])).toBeUndefined()
    expect(find('Tomatenmark', ['Tomaten'])).toBeUndefined()
    expect(find('Saure Sahne', ['Sahne'])).toBeUndefined()
    expect(find('Zwiebel', ['Eingelegte Zwiebeln'])).toBeUndefined()
    expect(find('Curry-Würfel', ['Mirepoix-Würfel'])).toBeUndefined()
  })

  it('gleicht Gewürze nur mit dem Gewürzregal ab, wenn ein Gewürz gebraucht wird', () => {
    const stock = { foods: [], spices: ['Paprika', 'Pfeffer schwarz', 'Kurkuma', 'Oregano'] }
    expect(findAtHome({ name: 'Paprika', category: 'Gemüse' }, stock)).toBeUndefined()
    expect(findAtHome({ name: 'Schwarzer Pfeffer', category: 'Gewürze' }, stock)).toBe('Pfeffer schwarz')
    expect(findAtHome({ name: 'Weißer Pfeffer', category: 'Gewürze' }, stock)).toBeUndefined()
    expect(findAtHome({ name: 'Kurkumapulver', category: 'Gewürze' }, stock)).toBe('Kurkuma')
    expect(findAtHome({ name: 'Getrockneter Oregano', category: 'Gewürze' }, stock)).toBe('Oregano')
  })
})

describe('splitAtHome', () => {
  const groups = [
    { category: 'Gemüse' as const, items: [item('Tomate'), item('Lauch')] },
    { category: 'Kühlregal' as const, items: [item('Butter', 'Kühlregal')] },
  ]
  const stock = { foods: ['Tomaten', 'Butter'], spices: [] }

  it('trennt Vorhandenes ab und lässt leere Kategorien weg', () => {
    const res = splitAtHome(groups, [], stock)
    expect(res.byCategory.map((g) => [g.category, g.items.map((i) => i.name)])).toEqual([['Gemüse', ['Lauch']]])
    expect(res.atHome.map((a) => [a.item.name, a.have])).toEqual([
      ['Tomate', 'Tomaten'],
      ['Butter', 'Butter'],
    ])
  })

  it('lässt Abgehaktes auf der Liste', () => {
    const res = splitAtHome(groups, [{ id: 'tomate', checked: true, updatedAt: '' }], stock)
    expect(res.atHome.map((a) => a.item.name)).toEqual(['Butter'])
  })

  it('„Doch kaufen“ gilt nur für die Gerichte, für die es gewählt wurde', () => {
    const checks = [{ id: 'tomate', checked: false, buyFor: ['m1'], updatedAt: '' }]
    const res = splitAtHome(groups, checks, stock)
    expect(res.atHome.map((a) => a.item.name)).toEqual(['Butter'])
    expect(res.boughtAnyway.get('tomate')).toBe('Tomaten')
    const nextWeek = [{ category: 'Gemüse' as const, items: [item('Tomate', 'Gemüse', ['m2'])] }]
    expect(splitAtHome(nextWeek, checks, stock).atHome).toHaveLength(1)
  })
})
