import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { seedIfNeeded } from './seed'
import {
  adjustPrepPortions,
  clearShoppingChecks,
  deletePrepItem,
  deleteRecipe,
  editShoppingItem,
  importRecipes,
  listPrepItems,
  listRecipes,
  resetShoppingItem,
  saveRecipe,
  setShoppingBuyFor,
  setShoppingChecked,
  setShoppingItemRemoved,
} from './repositories'
import { SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'

let db: MealMatrixDB
beforeEach(async () => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
  await seedIfNeeded(db)
})
afterEach(async () => {
  await db.delete()
})

describe('Vorrats-Repository', () => {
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
  it('speichert und importiert Fleisch- und Fischgerichte ohne „Vegetarisch“', async () => {
    const base = { description: '', servings: 2, ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '2026-12-24T00:00:00.000Z' }
    await saveRecipe({ ...base, id: 'gulasch', name: 'Gulasch', baseDiet: 'meat', tags: ['Vegetarisch', 'Eintopf'] }, db)
    await importRecipes([{ ...base, id: 'lachs', name: 'Ofenlachs', baseDiet: 'fish', tags: ['Ofen'] }], db)
    expect(await db.recipes.get('gulasch')).toMatchObject({ baseDiet: 'meat', tags: ['Eintopf'] })
    expect(await db.recipes.get('lachs')).toMatchObject({ baseDiet: 'fish', tags: ['Ofen'] })
  })

  it('blendet gelöschte Rezepte aus', async () => {
    await deleteRecipe(SEED_RECIPE_IDS.falafel, db)
    expect(await listRecipes(db)).toHaveLength(3)
  })
})

describe('Wochenplan-Repository', () => {
  it('bucht Basen beim Kochen ab und bei „Rückgängig“ wieder zurück', async () => {
    const { savePlannedMeal, markMealCooked, unmarkMealCooked } = await import('./repositories')
    await savePlannedMeal(
      { id: 'm1', date: '2026-12-14', slot: 'dinner', recipeId: SEED_RECIPE_IDS.curry, servings: 2, addonSelections: [], usePrepBase: true },
      db,
    )
    const consumed = await markMealCooked('m1', db)
    expect(consumed).toEqual([{ prepItemId: SEED_PREP_IDS.curry, units: 2, batches: [{ batchId: 'batch-prep-curry-wuerfel', units: 2 }] }])
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(2)
    expect(await markMealCooked('m1', db)).toEqual([]) // nicht doppelt abbuchen
    await unmarkMealCooked('m1', db)
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(4)
    expect((await db.plannedMeals.get('m1'))!.cookedAt).toBeUndefined()
  })

  it('bucht mit Vorspeise nur die verkleinerte Menge ab', async () => {
    const { savePlannedMeal, markMealCooked } = await import('./repositories')
    const common = { date: '2026-12-14', slot: 'dinner' as const, servings: 2, addonSelections: [] }
    await savePlannedMeal({ ...common, id: 'm1', recipeId: SEED_RECIPE_IDS.curry, usePrepBase: true }, db)
    await savePlannedMeal({ ...common, id: 'm2', recipeId: SEED_RECIPE_IDS.soja, usePrepBase: false, starterForMealId: 'm1' }, db)
    expect((await markMealCooked('m1', db))[0]?.units).toBe(1.5)
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(2.5)
  })

  it('bucht mit dem eingestellten Anteil des Haushalts ab', async () => {
    const { savePlannedMeal, markMealCooked } = await import('./repositories')
    const { setCourseShare } = await import('./preferences')
    await setCourseShare('main', 0.5, db)
    const common = { date: '2026-12-14', slot: 'dinner' as const, servings: 2, addonSelections: [] }
    await savePlannedMeal({ ...common, id: 'm1', recipeId: SEED_RECIPE_IDS.curry, usePrepBase: true }, db)
    await savePlannedMeal({ ...common, id: 'm2', recipeId: SEED_RECIPE_IDS.soja, usePrepBase: false, starterForMealId: 'm1' }, db)
    expect((await markMealCooked('m1', db))[0]?.units).toBe(1)
  })
})

describe('Einlagerungen', () => {
  it('lagert zu verschiedenen Zeitpunkten ein und entnimmt das Älteste zuerst', async () => {
    const { storeBatch, consumeItem, listStockBatches } = await import('./repositories')
    const id = SEED_PREP_IDS.kuerbis // Start: 2 Portionen von vor 10 Tagen
    await storeBatch({ itemId: id, quantity: 4, storedDate: '2026-12-20', expiresOn: '2027-06-18', location: 'freezer', compartment: ' Fach 1 ', source: 'selfmade' }, db)
    expect((await db.prepItems.get(id))!.portionsAvailable).toBe(6)
    const takes = await consumeItem(id, 3, db)
    expect(takes.map((t) => t.units)).toEqual([2, 1])
    const batches = (await listStockBatches(db)).filter((b) => b.itemId === id)
    expect(batches.map((b) => b.quantity).sort()).toEqual([0, 3])
    expect(batches.find((b) => b.quantity === 3)!.compartment).toBe('Fach 1')
    expect((await db.prepItems.get(id))!.portionsAvailable).toBe(3)
    expect((await db.prepItems.get(id))!.frozenDate).toBe('2026-12-20')
  })

  it('erfasst eine Foodsharing-Abholung und ergänzt vorhandene Lebensmittel', async () => {
    const { bulkIntake } = await import('./repositories')
    const common = { storedDate: '2026-12-20', location: 'freezer', source: 'foodsharing' } as const
    const row = { unit: 'Stück', category: 'Brot & Backwaren', kind: 'product', expiresOn: '2027-03-20', shelfLifeDays: 90 } as const
    const first = await bulkIntake([{ ...row, name: 'Brötchen', quantity: 12 }, { ...row, name: ' ', quantity: 1 }], common, db)
    expect(first).toEqual({ createdItems: 1, batches: 1 })
    const second = await bulkIntake([{ ...row, name: 'brötchen ', quantity: 6 }], common, db)
    expect(second).toEqual({ createdItems: 0, batches: 1 })
    const items = (await listPrepItems(db)).filter((i) => i.name === 'Brötchen')
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ portionsAvailable: 18, kind: 'product' })
  })

  it('löscht beim Entfernen eines Lebensmittels auch seine Einlagerungen weich', async () => {
    await deletePrepItem(SEED_PREP_IDS.curry, db)
    expect((await db.stockBatches.where('itemId').equals(SEED_PREP_IDS.curry).first())!.deletedAt).toBeTruthy()
  })
})

describe('Rezept-Import', () => {
  it('überspringt Dubletten und ergänzt Bilder vorhandener Rezepte', async () => {
    const [existing] = await listRecipes(db)
    const plan = await importRecipes(
      [{ ...existing!, id: 'andere-id' }],
      db,
      { [existing!.id]: 'https://quelle.example/bild.jpg' },
    )
    expect(plan.skipped).toEqual([existing!.name])
    expect(plan.imagesAdded).toBe(1)
    expect((await db.recipes.get(existing!.id))!.imageUrl).toBe('https://quelle.example/bild.jpg')
    expect(await db.recipes.get('andere-id')).toBeUndefined()
  })
})

describe('Einkaufsliste – berechnete Einträge bearbeiten', () => {
  it('behält Bearbeitungen beim Abhaken und Zurücksetzen der Häkchen', async () => {
    await editShoppingItem('karotte|g', { name: 'Möhren', amount: 1, unit: 'kg' }, db)
    await setShoppingChecked('karotte|g', true, db)
    expect(await db.shoppingChecks.get('karotte|g')).toMatchObject({ checked: true, name: 'Möhren', amount: 1, unit: 'kg' })
    await clearShoppingChecks(['karotte|g'], db)
    expect(await db.shoppingChecks.get('karotte|g')).toMatchObject({ checked: false, name: 'Möhren', amount: 1 })
  })

  it('entfernt Einträge, holt sie zurück und verwirft Bearbeitungen', async () => {
    await editShoppingItem('zwiebel|stk', { name: 'Zwiebel', amount: 5, unit: 'Stk' }, db)
    await setShoppingItemRemoved('zwiebel|stk', true, db)
    expect((await db.shoppingChecks.get('zwiebel|stk'))!.removed).toBe(true)
    await setShoppingItemRemoved('zwiebel|stk', false, db)
    expect((await db.shoppingChecks.get('zwiebel|stk'))!.removed).toBeUndefined()
    const reset = await resetShoppingItem('zwiebel|stk', db)
    expect(reset).not.toHaveProperty('amount')
    expect(reset).not.toHaveProperty('name')
  })

  it('merkt sich „Doch kaufen“ je Gericht, ohne Häkchen oder Bearbeitung zu verlieren', async () => {
    await setShoppingChecked('lauch|g', true, db)
    await setShoppingBuyFor('lauch|g', ['m1'], db)
    expect(await db.shoppingChecks.get('lauch|g')).toMatchObject({ checked: true, buyFor: ['m1'] })
    await setShoppingBuyFor('lauch|g', undefined, db)
    expect(await db.shoppingChecks.get('lauch|g')).not.toHaveProperty('buyFor')
  })
})
