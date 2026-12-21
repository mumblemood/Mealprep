import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { absorbBaukastenOriginals } from './baukastenMerge'
import { BLOCK_RECIPE_IDS, createBlockRecipes } from '../seed/blockRecipes'
import { classifyRecipeKindsIfNeeded, SEED_UPDATED_AT, seedBaukastenIfNeeded, seedBlockRecipesIfNeeded, seedIfNeeded, seedTafelIfNeeded, tagVegetarianAndSourcesIfNeeded, tidyRecipeTagsIfNeeded } from './seed'
import { TAFEL_RECIPE_IDS } from '../seed/tafel'
import { BAUKASTEN_PREP_IDS, BAUKASTEN_RECIPE_IDS, createBaukastenRecipes } from '../seed/baukasten'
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

describe('Seed auf einem neuen Haushaltsgerät', () => {
  it('legt Seeds mit altem Stand an, damit sie keine Haushaltsdaten überschreiben', async () => {
    await seedIfNeeded(db)
    await seedBaukastenIfNeeded(db)
    await seedTafelIfNeeded(db)
    await seedBlockRecipesIfNeeded(db)
    await tidyRecipeTagsIfNeeded(db)
    await classifyRecipeKindsIfNeeded(db)
    await tagVegetarianAndSourcesIfNeeded(db)
    const recipes = await db.recipes.toArray()
    const items = await db.prepItems.toArray()
    const batches = await db.stockBatches.toArray()
    expect([...recipes, ...items, ...batches].every((r) => r.updatedAt === SEED_UPDATED_AT)).toBe(true)

    // Haushaltsstand vom Server: Seed-Rezept bearbeitet, Beispiel-Charge aufgebraucht, Basis gelöscht
    const [recipe] = recipes
    const [batch] = batches
    const at = '2026-12-01T10:00:00.000Z'
    await mergeTables(db, {
      recipes: [{ ...recipe!, name: 'Bearbeitet', updatedAt: at }],
      stockBatches: [{ ...batch!, quantity: 0, updatedAt: at }],
      prepItems: [{ ...items[0]!, deletedAt: at, updatedAt: at }],
    })
    expect((await db.recipes.get(recipe!.id))!.name).toBe('Bearbeitet')
    expect((await db.stockBatches.get(batch!.id))!.quantity).toBe(0)
    expect((await db.prepItems.get(items[0]!.id))!.deletedAt).toBe(at)
  })
})

describe('seedBaukastenIfNeeded', () => {
  it('ergänzt das Baukasten-Paket auch in bestehenden Datenbanken – genau einmal', async () => {
    await seedIfNeeded(db)
    const added = await seedBaukastenIfNeeded(db)
    expect(added).toBe(Object.keys(BAUKASTEN_PREP_IDS).length + Object.keys(BAUKASTEN_RECIPE_IDS).length)
    expect(await db.recipes.count()).toBe(4 + Object.keys(BAUKASTEN_RECIPE_IDS).length)
    expect((await db.prepItems.get(BAUKASTEN_PREP_IDS.jasminreis))!.portionsAvailable).toBe(0)
    expect(await db.stockBatches.where('itemId').equals(BAUKASTEN_PREP_IDS.jasminreis).count()).toBe(0)
    await db.recipes.delete(BAUKASTEN_RECIPE_IDS.tacos)
    expect(await seedBaukastenIfNeeded(db)).toBe(0)
    expect(await db.recipes.get(BAUKASTEN_RECIPE_IDS.tacos)).toBeUndefined()
  })

  it('überschreibt keine vorhandenen (z. B. per Sync angekommenen oder bearbeiteten) Einträge', async () => {
    await db.recipes.put({ ...createBaukastenRecipes()[0]!, name: 'Meine Version', updatedAt: '2030-01-01T00:00:00Z' })
    const added = await seedBaukastenIfNeeded(db)
    expect(added).toBe(Object.keys(BAUKASTEN_PREP_IDS).length + Object.keys(BAUKASTEN_RECIPE_IDS).length - 1)
    expect((await db.recipes.get(BAUKASTEN_RECIPE_IDS.teriyaki))!.name).toBe('Meine Version')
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
    const older = { ...current, name: 'Alt', updatedAt: '2000-01-01T00:00:00.000Z' }
    const newer = { ...current, id: SEED_PREP_IDS.pilz, name: 'Neu', updatedAt: '2999-01-01T00:00:00.000Z' }
    const written = await mergeTables(db, { prepItems: [older, newer] })
    expect(written).toBe(1)
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))!.name).toBe('Curry-Würfel')
    expect((await db.prepItems.get(SEED_PREP_IDS.pilz))!.name).toBe('Neu')
    // Bestand bleibt aus den lokalen Einlagerungen abgeleitet (Pilz: 3)
    expect((await db.prepItems.get(SEED_PREP_IDS.pilz))!.portionsAvailable).toBe(3)
  })

  it('importiert ältere Sicherungen ohne Einlagerungen', async () => {
    await seedIfNeeded(db)
    const snap = await createSnapshot(db)
    const { stockBatches: _s, ...legacy } = snap
    expect(isSnapshot({ ...legacy, schemaVersion: 1 })).toBe(true)
  })

  it('migriert den Bestand aus Version 1 in Einlagerungen', async () => {
    const name = `migrate-${crypto.randomUUID()}`
    const { default: Dexie } = await import('dexie')
    const v1 = new Dexie(name)
    v1.version(1).stores({ prepItems: 'id, name, category, frozenDate, updatedAt', recipes: 'id', plannedMeals: 'id', shoppingChecks: 'id', meta: 'key' })
    await v1.table('prepItems').bulkPut([
      { id: 'p1', name: 'Linsen', portionsAvailable: 5, unit: 'Portionen', frozenDate: '2026-12-01', shelfLifeDays: 90, category: 'Proteine', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'p2', name: 'Leer', portionsAvailable: 0, unit: 'Portionen', frozenDate: '2026-12-01', shelfLifeDays: 90, category: 'Proteine', updatedAt: '2026-12-01T00:00:00.000Z' },
    ])
    v1.close()
    const migrated = new MealMatrixDB(name)
    const batches = await migrated.stockBatches.toArray()
    expect(batches).toHaveLength(1)
    expect(batches[0]).toMatchObject({ id: 'batch-p1', itemId: 'p1', quantity: 5, expiresOn: '2027-03-01', location: 'freezer' })
    expect((await migrated.prepItems.get('p1'))!.kind).toBe('prep')
    await migrated.delete()
  })
})

describe('tidyRecipeTagsIfNeeded', () => {
  it('räumt Tags einmalig auf und vergibt fehlende Küchen', async () => {
    await seedIfNeeded(db)
    const [first] = await db.recipes.toArray()
    await db.recipes.put({ ...first!, name: 'Hähnchen-Biryani', description: '', ingredients: [], tags: ['Tacos', 'Proteinreich'], updatedAt: '2020-01-01T00:00:00.000Z' })
    const changed = await tidyRecipeTagsIfNeeded(db, new Date('2026-12-20T10:00:00Z'))
    expect(changed).toBeGreaterThan(0)
    const after = await db.recipes.get(first!.id)
    expect(after!.tags).toEqual(['Indisch', 'Taco', 'High-Protein'])
    expect(after!.updatedAt).toBe('2026-12-20T10:00:00.000Z')
    await db.recipes.put({ ...after!, tags: ['Tacos'] })
    expect(await tidyRecipeTagsIfNeeded(db)).toBe(0)
  })
})

describe('classifyRecipeKindsIfNeeded', () => {
  it('ordnet Rezepte ohne Typ einmalig als Gericht oder Baustein ein', async () => {
    await seedIfNeeded(db)
    const [first, second] = await db.recipes.toArray()
    await db.recipes.put({ ...first!, tags: ['Sauce', 'Grundrezept'] })
    await db.recipes.put({ ...second!, kind: 'component', tags: ['Hauptgericht'] })
    expect(await classifyRecipeKindsIfNeeded(db)).toBe(1)
    expect((await db.recipes.get(first!.id))!.kind).toBe('component')
    expect((await db.recipes.get(second!.id))!.kind).toBe('component')
    expect((await db.recipes.toArray()).every((r) => r.kind)).toBe(true)
    expect(await classifyRecipeKindsIfNeeded(db)).toBe(0)
  })
})

describe('seedTafelIfNeeded', () => {
  it('legt die Raclette-Tafel mit ihren Bausteinen einmalig an', async () => {
    expect(await seedTafelIfNeeded(db)).toBe(3)
    const raclette = await db.recipes.get(TAFEL_RECIPE_IDS.raclette)
    expect(raclette?.kind).toBe('platter')
    expect(raclette?.components?.map((c) => c.recipeId)).toEqual([TAFEL_RECIPE_IDS.pellkartoffeln, TAFEL_RECIPE_IDS.kraeuterquark])
    await db.recipes.delete(TAFEL_RECIPE_IDS.raclette)
    expect(await seedTafelIfNeeded(db)).toBe(0)
  })
})

describe('seedBlockRecipesIfNeeded', () => {
  it('legt die Baustein-Rezepte einmalig an und lässt vorhandene IDs in Ruhe', async () => {
    const mine = { ...createBlockRecipes()[0]!, name: 'Meine Kichererbsen' }
    await db.recipes.put(mine)
    const total = createBlockRecipes().length
    expect(await seedBlockRecipesIfNeeded(db)).toBe(total - 1)
    expect((await db.recipes.get(mine.id))?.name).toBe('Meine Kichererbsen')
    expect((await db.recipes.get(BLOCK_RECIPE_IDS.chimichurri))?.kind).toBe('component')
    await db.recipes.delete(BLOCK_RECIPE_IDS.chimichurri)
    expect(await seedBlockRecipesIfNeeded(db)).toBe(0)
  })
})

describe('tagVegetarianAndSourcesIfNeeded', () => {
  it('vergibt „Vegetarisch“ und Quellen einmalig, Fleisch-Originale bleiben ohne', async () => {
    const at = '2026-12-01T10:00:00.000Z'
    const base = { description: '', baseDiet: 'vegetarian' as const, servings: 2, ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: at }
    await db.recipes.bulkPut([
      { ...base, id: 'recipe-bk-fajita-bowl', name: 'Fajita-Bowl', tags: ['Bowl'], description: 'Bowl. Nach einem Rezept von Ethan Chlebowski (Cookwell).' },
      { ...base, id: 'recipe-spaetzle-kuerbis', name: 'Spätzle', tags: ['Deutsch', 'Vegetarisch'] },
      { ...base, id: 'cw-burger', name: 'Burger', tags: ['Burger', 'Original mit Fleisch'], description: 'Quelle: Ethan Chlebowski, https://app.cookwell.com/recipe/burger' },
      { ...base, id: 'eigen', name: 'Omas Suppe', tags: ['Suppe'] },
    ])
    expect(await tagVegetarianAndSourcesIfNeeded(db, new Date('2026-12-21T12:00:00.000Z'))).toBe(3)
    const bowl = await db.recipes.get('recipe-bk-fajita-bowl')
    expect(bowl?.tags).toEqual(['Bowl', 'Vegetarisch'])
    expect(bowl?.source?.url).toBe('https://app.cookwell.com/recipe/chicken-fajita-bowl')
    expect(bowl?.updatedAt).toBe('2026-12-21T12:00:00.000Z')
    const spaetzle = await db.recipes.get('recipe-spaetzle-kuerbis')
    expect(spaetzle?.source).toEqual({ name: 'Bauküche' })
    expect((await db.recipes.get('cw-burger'))?.updatedAt).toBe(at)
    const own = await db.recipes.get('eigen')
    expect(own?.tags).toEqual(['Suppe', 'Vegetarisch'])
    expect(own?.source).toBeUndefined()
    expect(await tagVegetarianAndSourcesIfNeeded(db)).toBe(0)
  })
})

describe('absorbBaukastenOriginals', () => {
  it('lässt Baukasten-Rezepte im Cookwell-Original aufgehen und hängt Verweise um', async () => {
    await seedBaukastenIfNeeded(db)
    const bkId = BAUKASTEN_RECIPE_IDS.teriyaki
    const cwId = 'cw-teriyaki-chicken-and-cucumber-rice-bowl'
    const at = '2026-12-01T10:00:00.000Z'
    await db.recipes.put({
      id: cwId, name: 'Teriyaki-Hähnchen mit Gurken-Reis-Bowl', description: '', baseDiet: 'vegetarian', servings: 2, tags: ['Cookwell'],
      ingredients: [{ id: 'i0', name: 'Jasminreis', amount: 150, unit: 'g', category: 'Trockenvorrat' }],
      optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: at,
    })
    await db.plannedMeals.put({ id: 'm1', date: '2026-12-22', slot: 'dinner', recipeId: bkId, servings: 2, addonSelections: [{ addonId: 'bt-addon-haehnchen', servings: 1 }], usePrepBase: true, updatedAt: at })
    await db.favorites.put({ id: `markus:${bkId}`, person: 'Markus', recipeId: bkId, favorite: true, updatedAt: at })

    expect(await absorbBaukastenOriginals(db, new Date('2026-12-21T21:00:00.000Z'))).toBe(1)
    expect((await db.recipes.get(bkId))?.deletedAt).toBeTruthy()
    const cw = await db.recipes.get(cwId)
    expect(cw?.usablePrepBases.map((b) => b.prepItemId)).toEqual([BAUKASTEN_PREP_IDS.jasminreis, BAUKASTEN_PREP_IDS.teriyaki])
    expect(cw?.ingredients[0]?.coveredByPrepBaseId).toBe(BAUKASTEN_PREP_IDS.jasminreis)
    expect(await db.plannedMeals.get('m1')).toMatchObject({ recipeId: cwId, addonSelections: [], usePrepBase: true })
    expect(await db.favorites.get(`markus:${cwId}`)).toMatchObject({ recipeId: cwId, favorite: true })
    expect((await db.favorites.get(`markus:${bkId}`))?.deletedAt).toBeTruthy()
    // ohne Original passiert nichts, zweiter Lauf ist ein No-op
    expect((await db.recipes.get(BAUKASTEN_RECIPE_IDS.fajita))?.deletedAt).toBeUndefined()
    expect(await absorbBaukastenOriginals(db)).toBe(0)
  })
})
