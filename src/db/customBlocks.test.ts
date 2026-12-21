import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { deleteCustomBlock, listCustomBlocks, saveCustomBlock } from './customBlocks'
import { emptyBlockDraft } from '../lib/customBlocks'

let db: MealMatrixDB
beforeEach(() => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('Repository eigene Bausteine', () => {
  it('legt an, ändert mit gleicher ID und löscht weich', async () => {
    const created = await saveCustomBlock({ ...emptyBlockDraft('veg'), name: 'Ofen-Kürbis' }, db)
    expect(created.id).toMatch(/^cb-/)
    expect(created.updatedAt).toBe(created.createdAt)
    const changed = await saveCustomBlock({ ...created, name: 'Hokkaido aus dem Ofen' }, db)
    expect(changed.id).toBe(created.id)
    expect(changed.createdAt).toBe(created.createdAt)
    expect((await listCustomBlocks(db)).map((b) => b.name)).toEqual(['Hokkaido aus dem Ofen'])
    await deleteCustomBlock(created.id, db)
    expect(await listCustomBlocks(db)).toEqual([])
    expect((await db.customBlocks.get(created.id))?.deletedAt).toBeTruthy()
  })
})
