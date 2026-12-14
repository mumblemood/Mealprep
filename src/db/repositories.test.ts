import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { seedIfNeeded } from './seed'
import { adjustPrepPortions, deletePrepItem, deleteRecipe, listPrepItems, listRecipes } from './repositories'
import { SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'

let db: MealMatrixDB
beforeEach(async () => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
  await seedIfNeeded(db)
})
afterEach(async () => {
  await db.delete()
})

describe('Tresor-Repository', () => {
  it('passt Portionen an und bleibt ≥ 0', async () => {
    await adjustPrepPortions(SEED_PREP_IDS.kuerbis, 1, db)
    expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.portionsAvailable).toBe(3)
    await adjustPrepPortions(SEED_PREP_IDS.kuerbis, -10, db)
    expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.portionsAvailable).toBe(0)
  })

  it('löscht weich und blendet aus', async () => {
    await deletePrepItem(SEED_PREP_IDS.pilz, db)
    expect((await listPrepItems(db)).map((p) => p.id)).not.toContain(SEED_PREP_IDS.pilz)
    expect((await db.prepItems.get(SEED_PREP_IDS.pilz))!.deletedAt).toBeTruthy()
  })
})

describe('Rezept-Repository', () => {
  it('blendet gelöschte Rezepte aus', async () => {
    await deleteRecipe(SEED_RECIPE_IDS.falafel, db)
    expect(await listRecipes(db)).toHaveLength(3)
  })
})
