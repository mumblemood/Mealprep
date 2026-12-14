import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { seedIfNeeded } from './seed'
import { createSnapshot, isSnapshot, mergeTables } from './snapshot'
import { SEED_PREP_IDS } from '../seed/initialData'

let db: MealMatrixDB

beforeEach(() => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
})

afterEach(async () => {
  await db.delete()
})

describe('seedIfNeeded', () => {
  it('lädt Seed-Daten beim ersten Start', async () => {
    expect(await seedIfNeeded(db)).toBe(true)
    expect(await db.prepItems.count()).toBe(3)
    expect(await db.recipes.count()).toBe(4)
  })

  it('seedet nicht erneut, auch wenn Einträge gelöscht wurden', async () => {
    await seedIfNeeded(db)
    await db.prepItems.delete(SEED_PREP_IDS.curry)
    expect(await seedIfNeeded(db)).toBe(false)
    expect(await db.prepItems.count()).toBe(2)
  })
})

describe('snapshot & merge', () => {
  it('exportiert einen gültigen Snapshot', async () => {
    await seedIfNeeded(db)
    const snap = await createSnapshot(db)
    expect(isSnapshot(snap)).toBe(true)
    expect(snap.recipes).toHaveLength(4)
    expect(isSnapshot({ app: 'other' })).toBe(false)
  })

  it('übernimmt nur neuere Datensätze (Last-Write-Wins)', async () => {
    await seedIfNeeded(db)
    const current = (await db.prepItems.get(SEED_PREP_IDS.curry))!
    const older = { ...current, portionsAvailable: 99, updatedAt: '2000-01-01T00:00:00.000Z' }
    const newer = { ...current, id: SEED_PREP_IDS.pilz, portionsAvailable: 7, updatedAt: '2999-01-01T00:00:00.000Z' }
    const written = await mergeTables(db, { prepItems: [older, newer] })
    expect(written).toBe(1)
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(4)
    expect((await db.prepItems.get(SEED_PREP_IDS.pilz))!.portionsAvailable).toBe(7)
  })
})
