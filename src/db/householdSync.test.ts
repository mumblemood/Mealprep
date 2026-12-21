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

describe('Haushalts-Sync: Favoriten pro Person', () => {
  it('trennt Favoriten der Personen und lässt das Rezept unverändert', async () => {
    const { setPersonName } = await import('./person')
    const { listRecipes, setRecipeFavorite, saveRecipe } = await import('./repositories')
    await setPersonName('Markus', a)
    await setPersonName('Lena', b)
    const before = (await a.recipes.get(SEED_RECIPE_IDS.curry))!.updatedAt
    await setRecipeFavorite(SEED_RECIPE_IDS.curry, true, a)
    // gleichzeitig bearbeitet Lena das Rezept
    const recipe = (await b.recipes.get(SEED_RECIPE_IDS.curry))!
    await saveRecipe({ ...recipe, name: 'Curry von Lena' }, b)
    await both()
    expect((await a.recipes.get(SEED_RECIPE_IDS.curry))!.updatedAt).not.toBe(before) // Lenas Änderung
    expect((await a.recipes.get(SEED_RECIPE_IDS.curry))!.name).toBe('Curry von Lena')
    const fav = async (db: MealMatrixDB) => (await listRecipes(db)).find((r) => r.id === SEED_RECIPE_IDS.curry)!.favorite
    expect(await fav(a)).toBe(true)
    expect(await fav(b)).toBeFalsy()
  })

  it('übernimmt die alten Herzen dieses Geräts für die Person, die ihren Namen einträgt', async () => {
    const { setPersonName, listHouseholdNames } = await import('./person')
    const { LEGACY_FAVORITES_KEY } = await import('./database')
    const { listRecipes } = await import('./repositories')
    await a.meta.put({ key: LEGACY_FAVORITES_KEY, value: [SEED_RECIPE_IDS.falafel] })
    await setPersonName(' Markus ', a)
    expect((await listRecipes(a)).filter((r) => r.favorite).map((r) => r.id)).toEqual([SEED_RECIPE_IDS.falafel])
    expect(await a.meta.get(LEGACY_FAVORITES_KEY)).toBeUndefined()
    await both()
    expect(await listHouseholdNames(b)).toEqual(['Markus'])
  })

  it('merkt sich Herzen ohne Namen auf dem Gerät und übernimmt sie beim Eintragen des Namens', async () => {
    const { setPersonName } = await import('./person')
    const { listRecipes, setRecipeFavorite } = await import('./repositories')
    const before = (await a.recipes.get(SEED_RECIPE_IDS.curry))!.updatedAt
    await setRecipeFavorite(SEED_RECIPE_IDS.curry, true, a)
    await setRecipeFavorite(SEED_RECIPE_IDS.falafel, true, a)
    await setRecipeFavorite(SEED_RECIPE_IDS.falafel, false, a)
    expect((await a.recipes.get(SEED_RECIPE_IDS.curry))!.updatedAt).toBe(before) // Rezept unverändert
    const favs = async (db: MealMatrixDB) => (await listRecipes(db)).filter((r) => r.favorite).map((r) => r.id)
    expect(await favs(a)).toEqual([SEED_RECIPE_IDS.curry])
    await both()
    expect(await favs(b)).toEqual([]) // bleibt auf dem Gerät
    await setPersonName('Markus', a)
    expect(await favs(a)).toEqual([SEED_RECIPE_IDS.curry])
    expect(await a.favorites.get(`markus:${SEED_RECIPE_IDS.curry}`)).toMatchObject({ favorite: true })
  })
})

describe('Update auf das Bewegungsbuch (Dexie v5)', () => {
  it('übernimmt Entnahmen und Herzen bestehender Datenbanken', async () => {
    const Dexie = (await import('dexie')).default
    const { LEGACY_FAVORITES_KEY } = await import('./database')
    const name = `old-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(3).stores({
      prepItems: 'id, name, category, frozenDate, updatedAt',
      recipes: 'id, name, baseDiet, updatedAt',
      plannedMeals: 'id, date, [date+slot], recipeId, updatedAt',
      shoppingChecks: 'id, updatedAt',
      meta: 'key',
      stockBatches: 'id, itemId, location, expiresOn, updatedAt',
      savedCombos: 'id, name, updatedAt',
    })
    const batch = (await a.stockBatches.get(curryBatch))!
    await old.table('stockBatches').put({ ...batch, quantity: 1 })
    await old.table('recipes').put({ ...(await a.recipes.get(SEED_RECIPE_IDS.curry))!, favorite: true })
    old.close()

    const upgraded = new MealMatrixDB(name)
    expect(await upgraded.stockMovements.get(`mig-${curryBatch}`)).toMatchObject({ delta: -3 })
    expect((await upgraded.meta.get(LEGACY_FAVORITES_KEY))!.value).toEqual([SEED_RECIPE_IDS.curry])
    await upgraded.delete()
  })
})
