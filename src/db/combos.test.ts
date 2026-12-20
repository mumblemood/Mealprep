import { afterEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { deleteCombo, listSavedCombos, saveCombo } from './combos'
import { createSnapshot, isSnapshot } from './snapshot'

let db: MealMatrixDB
afterEach(async () => {
  await db?.delete()
})

describe('gespeicherte Kombis', () => {
  it('speichert, listet, löscht weich und landet im Snapshot', async () => {
    db = new MealMatrixDB('combos-test')
    const c = await saveCombo(db, { name: ' Dienstags-Bowl ', picks: { base: 'b-quinoa' }, servings: 2, spice: 1, focus: 'balanced' })
    expect(c.name).toBe('Dienstags-Bowl')
    expect((await listSavedCombos(db)).map((x) => x.id)).toEqual([c.id])
    const snap = await createSnapshot(db)
    expect(isSnapshot(snap)).toBe(true)
    expect(snap.savedCombos).toHaveLength(1)
    await deleteCombo(db, c.id)
    expect(await listSavedCombos(db)).toEqual([])
    expect((await db.savedCombos.get(c.id))!.deletedAt).toBeTruthy()
  })
})
