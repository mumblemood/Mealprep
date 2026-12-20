import { describe, expect, it } from 'vitest'
import type { PrepItem, StockBatch } from '../types'
import {
  batchLabel,
  batchQuantity,
  legacyMovementFor,
  buildStockOverview,
  computeExpiry,
  defaultShelfLifeDays,
  deriveItemFields,
  getBatchShelfInfo,
  NO_COMPARTMENT,
  planConsumption,
  summarizeBatches,
  urgentBatches,
} from './stock'

const today = new Date(2026, 11, 20)

function batch(id: string, over: Partial<StockBatch> = {}): StockBatch {
  return {
    id,
    itemId: 'i1',
    quantity: 2,
    initialQuantity: 2,
    storedDate: '2026-12-01',
    expiresOn: '2027-03-01',
    location: 'freezer',
    source: 'selfmade',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  }
}

const item = (id: string, name: string): PrepItem => ({
  id,
  name,
  portionsAvailable: 0,
  unit: 'Portionen',
  frozenDate: '2026-12-01',
  shelfLifeDays: 90,
  category: 'Sonstiges',
  updatedAt: '2026-12-01T00:00:00.000Z',
})

describe('Haltbarkeit', () => {
  it('berechnet Ablaufdatum und Richtwerte je Lagerort', () => {
    expect(computeExpiry('2026-12-20', 90)).toBe('2027-03-20')
    expect(defaultShelfLifeDays('Brot & Backwaren', 'freezer')).toBeGreaterThan(defaultShelfLifeDays('Brot & Backwaren', 'pantry'))
  })

  it('bewertet eine Einlagerung nach ihrem Ablaufdatum', () => {
    expect(getBatchShelfInfo(batch('a', { expiresOn: '2026-12-19' }), today).status).toBe('expired')
    expect(getBatchShelfInfo(batch('a', { expiresOn: '2026-12-24' }), today).status).toBe('useSoon')
    expect(getBatchShelfInfo(batch('a'), today)).toMatchObject({ status: 'fresh', daysLeft: 71 })
  })
})

describe('planConsumption', () => {
  it('entnimmt zuerst, was zuerst abläuft, über mehrere Einlagerungen', () => {
    const batches = [
      batch('neu', { quantity: 3, expiresOn: '2027-04-01' }),
      batch('alt', { quantity: 1, expiresOn: '2027-01-01' }),
      batch('leer', { quantity: 0, expiresOn: '2026-12-01' }),
    ]
    expect(planConsumption(batches, 2)).toEqual({
      takes: [
        { batchId: 'alt', units: 1 },
        { batchId: 'neu', units: 1 },
      ],
      shortfall: 0,
    })
    expect(planConsumption(batches, 6).shortfall).toBe(2)
  })

  it('ignoriert gelöschte Einlagerungen', () => {
    expect(planConsumption([batch('x', { deletedAt: '2026-12-02T00:00:00.000Z' })], 1).takes).toEqual([])
  })
})

describe('Bestand je Lebensmittel', () => {
  it('fasst aktive Einlagerungen zusammen', () => {
    const s = summarizeBatches([
      batch('a', { quantity: 1.5, storedDate: '2026-11-01', location: 'fridge' }),
      batch('b', { quantity: 2, storedDate: '2026-12-10', expiresOn: '2027-01-05' }),
      batch('c', { quantity: 0, storedDate: '2026-01-01' }),
    ])
    expect(s).toEqual({ total: 3.5, batchCount: 2, oldestStoredDate: '2026-11-01', nextExpiry: '2027-01-05', locations: ['freezer', 'fridge'] })
  })

  it('meldet nur echte Änderungen der abgeleiteten Felder', () => {
    const batches = [batch('a', { quantity: 4 })]
    expect(deriveItemFields({ portionsAvailable: 4, frozenDate: '2026-12-01' }, batches)).toBeNull()
    expect(deriveItemFields({ portionsAvailable: 1, frozenDate: '2026-11-01' }, batches)).toEqual({ portionsAvailable: 4, frozenDate: '2026-12-01' })
    // ohne Bestand bleibt das letzte Datum erhalten
    expect(deriveItemFields({ portionsAvailable: 4, frozenDate: '2026-11-01' }, [])).toEqual({ portionsAvailable: 0, frozenDate: '2026-11-01' })
  })
})

describe('Lagerort-Übersicht', () => {
  const items = new Map([
    ['i1', item('i1', 'Linsen-Dal')],
    ['i2', item('i2', 'Brot')],
  ])
  const batches = [
    batch('a', { compartment: 'Schublade 2' }),
    batch('b', { itemId: 'i2', compartment: 'Schublade 10', expiresOn: '2026-12-22' }),
    batch('c', { itemId: 'i2' }),
    batch('d', { itemId: 'i2', location: 'pantry', expiresOn: '2026-12-18' }),
    batch('e', { quantity: 0 }),
  ]

  it('gruppiert nach Ort und Fach, ohne Fach zuletzt', () => {
    const groups = buildStockOverview(batches, items, today)
    expect(groups.map((g) => g.location)).toEqual(['freezer', 'pantry'])
    expect(groups[0]!.compartments.map((c) => c.compartment)).toEqual(['Schublade 2', 'Schublade 10', NO_COMPARTMENT])
    expect(groups[0]!.total).toBe(3)
  })

  it('listet dringende Einlagerungen zuerst', () => {
    expect(urgentBatches(batches, items, today).map((e) => e.batch.id)).toEqual(['d', 'b'])
  })
})

describe('batchLabel', () => {
  it('ist kurz und stabil', () => {
    expect(batchLabel('batch-x')).toMatch(/^[A-Z0-9]{3}$/)
    expect(batchLabel('batch-x')).toBe(batchLabel('batch-x'))
    expect(batchLabel('batch-x')).not.toBe(batchLabel('batch-y'))
  })
})

describe('Bewegungsbuch', () => {
  const batch = { id: 'b1', itemId: 'i1', initialQuantity: 4 }
  const mv = (delta: number, deletedAt?: string) => ({ id: `m${delta}`, batchId: 'b1', itemId: 'i1', delta, reason: 'take' as const, updatedAt: 'x', ...(deletedAt ? { deletedAt } : {}) })

  it('berechnet den Bestand aus Anfangsmenge und aktiven Bewegungen, nie unter 0', () => {
    expect(batchQuantity(batch, [mv(-1), mv(-0.5), mv(-2, 'x')])).toBe(2.5)
    expect(batchQuantity(batch, [mv(-9)])).toBe(0)
  })

  it('übernimmt Altbestand nur bei Abweichung', () => {
    const old = { ...batch, quantity: 1, storedDate: '2026-12-01', expiresOn: '2027-03-01', location: 'freezer' as const, source: 'selfmade' as const, updatedAt: 't' }
    expect(legacyMovementFor(old)).toMatchObject({ id: 'mig-b1', delta: -3, updatedAt: 't' })
    expect(legacyMovementFor({ ...old, quantity: 4 })).toBeNull()
  })
})
