import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { seedIfNeeded } from './seed'
import { markMealCooked, savePlannedMeal, takeFromBatch, unmarkMealCooked, updateBatch } from './repositories'
import { mergeTables, readAllTables } from './snapshot'
import { SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'
import { initialBatchId } from './stockMigration'

/** Zwei Geräte eines Haushalts, die über Snapshots (wie über Supabase) abgleichen. */
let a: MealMatrixDB
let b: MealMatrixDB
const sync = async (from: MealMatrixDB, to: MealMatrixDB) => mergeTables(to, await readAllTables(from))
const both = async () => {
  await sync(a, b)
  await sync(b, a)
}
const curryBatch = initialBatchId(SEED_PREP_IDS.curry) // Start: 4 Portionen
const qty = async (db: MealMatrixDB) => (await db.stockBatches.get(curryBatch))!.quantity
const portions = async (db: MealMatrixDB) => (await db.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable

beforeEach(async () => {
  a = new MealMatrixDB(`a-${crypto.randomUUID()}`)
  b = new MealMatrixDB(`b-${crypto.randomUUID()}`)
  await seedIfNeeded(a)
  await seedIfNeeded(b)
})
afterEach(async () => {
  await a.delete()
  await b.delete()
})

describe('Haushalts-Sync: Vorrat als Bewegungsbuch', () => {
  it('verliert keine gleichzeitigen Entnahmen aus derselben Einlagerung', async () => {
    await takeFromBatch(curryBatch, 1, a)
    await takeFromBatch(curryBatch, 2, b)
    await both()
    expect(await qty(a)).toBe(1)
    expect(await qty(b)).toBe(1)
    expect(await portions(a)).toBe(1)
    expect(await portions(b)).toBe(1)
  })

  it('bucht „Gekocht“ auf zwei Geräten nur einmal ab und „Rückgängig“ überall zurück', async () => {
    await savePlannedMeal({ id: 'm1', date: '2026-12-21', slot: 'dinner', recipeId: SEED_RECIPE_IDS.curry, servings: 2, addonSelections: [], usePrepBase: true }, a)
    await both()
    await markMealCooked('m1', a)
    await markMealCooked('m1', b)
    await both()
    expect(await qty(a)).toBe(2)
    expect(await qty(b)).toBe(2)
    await unmarkMealCooked('m1', b)
    await both()
    expect(await qty(a)).toBe(4)
    expect((await a.plannedMeals.get('m1'))!.cookedAt).toBeUndefined()
  })

  it('führt Korrektur der Menge und gleichzeitige Entnahme zusammen', async () => {
    const batch = (await a.stockBatches.get(curryBatch))!
    await updateBatch({ ...batch, quantity: 6, compartment: 'Fach 3' }, a) // +2
    await takeFromBatch(curryBatch, 1, b) // −1
    await both()
    expect(await qty(a)).toBe(5)
    expect(await qty(b)).toBe(5)
    expect((await b.stockBatches.get(curryBatch))!.compartment).toBe('Fach 3')
  })

  it('übernimmt Restmengen aus alten Sicherungen als Korrektur', async () => {
    const batch = (await a.stockBatches.get(curryBatch))!
    await a.stockMovements.clear()
    await mergeTables(a, { stockBatches: [{ ...batch, quantity: 1, updatedAt: '2999-01-01T00:00:00.000Z' }] })
    expect(await qty(a)).toBe(1)
    expect(await a.stockMovements.get(`mig-${curryBatch}`)).toMatchObject({ delta: -3, reason: 'correction' })
  })
})
