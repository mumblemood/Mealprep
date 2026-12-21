import { describe, expect, it } from 'vitest'
import { BUILDING_BLOCKS } from '../seed/modules'
import type { PrepItem, StockBatch } from '../types'
import { stockNameTags } from './combo'
import { radarStock, urgentRadarTags } from './fridgeStock'

const C = BUILDING_BLOCKS
const T = '2026-01-01T00:00:00.000Z'

const item = (id: string, name: string, extra: Partial<PrepItem> = {}): PrepItem =>
  ({ id, name, kind: 'product', category: 'Gemüse', unit: 'Stk', shelfLifeDays: 7, portionsAvailable: 0, frozenDate: '2026-12-01', updatedAt: T, ...extra }) as PrepItem
const batch = (id: string, itemId: string, expiresOn: string, quantity = 1, extra: Partial<StockBatch> = {}): StockBatch => ({
  id,
  itemId,
  quantity,
  initialQuantity: quantity,
  storedDate: '2026-12-01',
  expiresOn,
  location: 'fridge',
  source: 'foodsharing',
  updatedAt: T,
  ...extra,
})

describe('Vorratsnamen → Radar-Stichworte', () => {
  it('erkennt freie Produktnamen aus dem Foodsharing', () => {
    expect(stockNameTags('Bio-Rispentomaten 500 g', C)).toEqual(['tomaten'])
    expect(stockNameTags('Tomate', C)).toEqual(['tomaten'])
    expect(stockNameTags('Hähnchenbrustfilet', C)).toEqual(['hähnchen'])
    expect(stockNameTags('Kidneybohnen (Dose)', C)).toEqual(['bohnen'])
    expect(stockNameTags('Karotten', C)).toEqual(['möhren'])
    expect(stockNameTags('Eier Größe M', C)).toEqual(['eier'])
  })

  it('verwechselt keine Teilwörter', () => {
    expect(stockNameTags('Blumenkohl', C)).toEqual(['blumenkohl'])
    expect(stockNameTags('Basmatireis', C)).toEqual(['reis'])
    expect(stockNameTags('Weißbrot', C)).toEqual([])
    expect(stockNameTags('Pilz-Matsch', C)).toEqual([])
  })
})

describe('radarStock', () => {
  const today = new Date('2026-12-21T12:00:00')
  const items = new Map([
    ['a', item('a', 'Rispentomaten')],
    ['b', item('b', 'Tofu natur')],
    ['c', item('c', 'Weißbrot')],
    ['d', item('d', 'Gelöscht', { deletedAt: T })],
  ])

  it('fasst Einlagerungen zusammen und sortiert die dringendsten nach oben', () => {
    const stock = radarStock(
      [
        batch('1', 'b', '2027-03-01', 2),
        batch('2', 'a', '2026-12-30'),
        batch('3', 'a', '2026-12-23', 2),
        batch('4', 'c', '2026-12-20'),
        batch('5', 'b', '2026-12-22', 0), // aufgebraucht
        batch('6', 'd', '2026-12-22'),
      ],
      items,
      C,
      today,
    )
    expect(stock.map((s) => [s.item.name, s.quantity, s.shelf.status])).toEqual([
      ['Weißbrot', 1, 'expired'],
      ['Rispentomaten', 3, 'useSoon'],
      ['Tofu natur', 2, 'fresh'],
    ])
    expect(stock[1]!.shelf.expiresOn).toBe('2026-12-23')
    expect(urgentRadarTags(stock)).toEqual(['tomaten'])
  })
})
