import type {
  BatchConsumption,
  ISODate,
  PlannedMeal,
  PrepCategory,
  PrepConsumption,
  PrepItem,
  Recipe,
  ShoppingCheck,
  StockBatch,
  StockKind,
  StockSource,
  StorageLocation,
} from '../types'
import { nowISO, toISODate } from '../lib/dates'
import { newId } from '../lib/ids'
import { computeExpiry, normalizeItemName, planConsumption } from '../lib/stock'
import { db as defaultDb, type MealMatrixDB } from './database'
import { recomputeStock } from './stockAggregate'
import { planRecipeImport, type ImportPlan } from '../lib/recipeDuplicates'
import { normalizeTags } from '../lib/recipeTags'

/** Nur nicht gelöschte Einträge (Soft-Delete für den Sync). */
export const isActive = (row: { deletedAt?: string }) => !row.deletedAt

// ---------- Vorrat: Lebensmittel & Einlagerungen ----------

export async function listPrepItems(db: MealMatrixDB = defaultDb): Promise<PrepItem[]> {
  const rows = await db.prepItems.orderBy('name').toArray()
  return rows.filter(isActive)
}

/** Alle nicht gelöschten Einlagerungen (auch aufgebrauchte mit Menge 0). */
export async function listStockBatches(db: MealMatrixDB = defaultDb): Promise<StockBatch[]> {
  return (await db.stockBatches.toArray()).filter(isActive)
}

/**
 * Speichert Stammdaten eines Lebensmittels. Der Bestand wird aus den
 * Einlagerungen abgeleitet und hier nicht überschrieben.
 */
export async function savePrepItem(item: Omit<PrepItem, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const existing = await db.prepItems.get(item.id)
    const { deletedAt: _d, ...rest } = item as PrepItem
    await db.prepItems.put({
      ...rest,
      kind: item.kind ?? 'prep',
      portionsAvailable: existing?.portionsAvailable ?? 0,
      frozenDate: existing?.frozenDate ?? item.frozenDate,
      updatedAt: nowISO(),
    })
    await recomputeStock(db, [item.id], { touch: true })
  })
}

export interface BatchInput {
  itemId: string
  quantity: number
  storedDate: ISODate
  expiresOn: ISODate
  location: StorageLocation
  compartment?: string
  source: StockSource
  notes?: string
}

function toBatch(input: BatchInput, id: string = newId()): StockBatch {
  const compartment = input.compartment?.trim()
  const notes = input.notes?.trim()
  return {
    id,
    itemId: input.itemId,
    quantity: input.quantity,
    initialQuantity: input.quantity,
    storedDate: input.storedDate,
    expiresOn: input.expiresOn,
    location: input.location,
    source: input.source,
    ...(compartment ? { compartment } : {}),
    ...(notes ? { notes } : {}),
    updatedAt: nowISO(),
  }
}

/** Lagert eine neue Charge eines vorhandenen Lebensmittels ein. */
export async function storeBatch(input: BatchInput, db: MealMatrixDB = defaultDb): Promise<StockBatch> {
  return db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const batch = toBatch(input)
    await db.stockBatches.put(batch)
    await recomputeStock(db, [input.itemId], { touch: true })
    return batch
  })
}

/** Ändert eine Einlagerung (Menge, Ort, Datum …). */
export async function updateBatch(batch: StockBatch, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const compartment = batch.compartment?.trim()
    const { compartment: _c, ...rest } = batch
    await db.stockBatches.put({
      ...rest,
      ...(compartment ? { compartment } : {}),
      quantity: Math.max(0, batch.quantity),
      initialQuantity: Math.max(batch.initialQuantity, batch.quantity),
      updatedAt: nowISO(),
    })
    await recomputeStock(db, [batch.itemId], { touch: true })
  })
}

/** Entnimmt `units` aus genau dieser Einlagerung, nie unter 0. */
export async function takeFromBatch(batchId: string, units: number, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const batch = await db.stockBatches.get(batchId)
    if (!batch) return
    const quantity = Math.max(0, Math.round((batch.quantity - units) * 100) / 100)
    await db.stockBatches.update(batchId, { quantity, updatedAt: nowISO() })
    await recomputeStock(db, [batch.itemId], { touch: true })
  })
}

export async function deleteBatch(batchId: string, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const batch = await db.stockBatches.get(batchId)
    if (!batch) return
    const now = nowISO()
    await db.stockBatches.update(batchId, { deletedAt: now, updatedAt: now })
    await recomputeStock(db, [batch.itemId], { touch: true })
  })
}

/** Entnimmt über alle Einlagerungen, was zuerst abläuft. Ohne eigene Transaktion. */
async function consumeFifo(db: MealMatrixDB, itemId: string, units: number): Promise<BatchConsumption[]> {
  const batches = await db.stockBatches.where('itemId').equals(itemId).toArray()
  const { takes } = planConsumption(batches, units)
  const now = nowISO()
  for (const t of takes) {
    const batch = batches.find((b) => b.id === t.batchId)!
    await db.stockBatches.update(t.batchId, { quantity: Math.round((batch.quantity - t.units) * 100) / 100, updatedAt: now })
  }
  await recomputeStock(db, [itemId], { touch: true })
  return takes
}

/** Entnimmt `units` eines Lebensmittels – älteste/zuerst ablaufende Einlagerung zuerst. */
export async function consumeItem(itemId: string, units: number, db: MealMatrixDB = defaultDb): Promise<BatchConsumption[]> {
  return db.transaction('rw', db.prepItems, db.stockBatches, () => consumeFifo(db, itemId, units))
}

/**
 * Ändert den Bestand um `delta`, nie unter 0. Negativ: Entnahme nach FIFO.
 * Positiv: neue Einlagerung von heute im Gefrierschrank.
 */
export async function adjustPrepPortions(id: string, delta: number, db: MealMatrixDB = defaultDb): Promise<void> {
  if (delta < 0) {
    await consumeItem(id, -delta, db)
    return
  }
  const item = await db.prepItems.get(id)
  if (!item || delta === 0) return
  const today = toISODate(new Date())
  await storeBatch(
    {
      itemId: id,
      quantity: delta,
      storedDate: today,
      expiresOn: computeExpiry(today, item.shelfLifeDays),
      location: 'freezer',
      source: item.kind === 'product' ? 'other' : 'selfmade',
    },
    db,
  )
}

export async function deletePrepItem(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    await db.prepItems.update(id, { deletedAt: now, updatedAt: now })
    await db.stockBatches.where('itemId').equals(id).modify({ deletedAt: now, updatedAt: now })
  })
}

export interface IntakeRow {
  name: string
  quantity: number
  unit: string
  category: PrepCategory
  kind: StockKind
  expiresOn: ISODate
  shelfLifeDays: number
}

export interface IntakeCommon {
  storedDate: ISODate
  location: StorageLocation
  compartment?: string
  source: StockSource
  notes?: string
}

/**
 * Schnellerfassung mehrerer Lebensmittel (z. B. Foodsharing-Abholung).
 * Gleichnamige vorhandene Lebensmittel (gleiche Einheit) bekommen eine neue
 * Einlagerung, alle anderen werden neu angelegt.
 * @returns Anzahl neu angelegter Lebensmittel und Einlagerungen.
 */
export async function bulkIntake(
  rows: IntakeRow[],
  common: IntakeCommon,
  db: MealMatrixDB = defaultDb,
): Promise<{ createdItems: number; batches: number }> {
  return db.transaction('rw', db.prepItems, db.stockBatches, async () => {
    const existing = (await db.prepItems.toArray()).filter(isActive)
    const byKey = new Map(existing.map((i) => [`${normalizeItemName(i.name)}|${i.unit}`, i]))
    let createdItems = 0
    const touched: string[] = []
    for (const row of rows) {
      const name = row.name.trim()
      if (!name || row.quantity <= 0) continue
      const key = `${normalizeItemName(name)}|${row.unit}`
      let item = byKey.get(key)
      if (!item) {
        item = {
          id: newId(),
          name,
          portionsAvailable: 0,
          unit: row.unit,
          frozenDate: common.storedDate,
          shelfLifeDays: row.shelfLifeDays,
          category: row.category,
          kind: row.kind,
          updatedAt: nowISO(),
        }
        await db.prepItems.put(item)
        byKey.set(key, item)
        createdItems++
      }
      await db.stockBatches.put(toBatch({ ...common, itemId: item.id, quantity: row.quantity, expiresOn: row.expiresOn }))
      touched.push(item.id)
    }
    await recomputeStock(db, touched, { touch: true })
    return { createdItems, batches: touched.length }
  })
}

// ---------- Rezepte ----------

export async function listRecipes(db: MealMatrixDB = defaultDb): Promise<Recipe[]> {
  const rows = await db.recipes.orderBy('name').toArray()
  return rows.filter(isActive)
}

export async function saveRecipe(recipe: Omit<Recipe, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  const { deletedAt: _ignored, ...rest } = recipe as Recipe
  await db.recipes.put({ ...rest, updatedAt: nowISO() })
}

export async function deleteRecipe(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.recipes.update(id, { deletedAt: now, updatedAt: now })
}

export async function setRecipeFavorite(id: string, favorite: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.recipes.update(id, { favorite, updatedAt: nowISO() })
}

/**
 * Importiert Rezepte: gleiche ID aktualisiert (Bild und Favorit bleiben),
 * gleichnamige andere Rezepte werden als Dubletten übersprungen, `images`
 * ergänzt Bilder vorhandener Rezepte ohne Bild. Tags werden aufgeräumt; die
 * Küche bleibt so, wie die Datei sie vergibt (auch „keine“ für Grundrezepte).
 */
export async function importRecipes(
  recipes: Recipe[],
  db: MealMatrixDB = defaultDb,
  images: Record<string, string> = {},
): Promise<ImportPlan> {
  return db.transaction('rw', db.recipes, async () => {
    const tidied = recipes.map((r) => ({ ...r, tags: normalizeTags(r.tags) }))
    const plan = planRecipeImport(await db.recipes.toArray(), tidied, images)
    const now = nowISO()
    await db.recipes.bulkPut(plan.save.map(({ deletedAt: _d, ...r }) => ({ ...r, updatedAt: now })))
    return plan
  })
}

// ---------- Wochenplan ----------

export async function listMealsInRange(from: string, to: string, db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  const rows = await db.plannedMeals.where('date').between(from, to, true, true).toArray()
  return rows.filter(isActive)
}

export async function listAllMeals(db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  return (await db.plannedMeals.toArray()).filter(isActive)
}

export async function savePlannedMeal(meal: Omit<PlannedMeal, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.plannedMeals.put({ ...meal, updatedAt: nowISO() })
}

export async function deletePlannedMeal(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.plannedMeals.update(id, { deletedAt: now, updatedAt: now })
}

/**
 * Markiert eine Mahlzeit als gekocht und bucht – falls aktiviert und vorhanden –
 * die Baukasten-Basen aus dem Tresor ab.
 */
export async function markMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<PrepConsumption[]> {
  return db.transaction('rw', [db.plannedMeals, db.recipes, db.prepItems, db.stockBatches], async () => {
    const meal = await db.plannedMeals.get(id)
    if (!meal || meal.cookedAt) return []
    const recipe = await db.recipes.get(meal.recipeId)
    const now = nowISO()
    const consumed: PrepConsumption[] = []
    if (meal.usePrepBase && recipe) {
      for (const base of recipe.usablePrepBases) {
        const item = await db.prepItems.get(base.prepItemId)
        const need = base.unitsPerServing * meal.servings
        if (!item || item.deletedAt || item.portionsAvailable < need) continue
        const batches = await consumeFifo(db, item.id, need)
        consumed.push({ prepItemId: item.id, units: need, batches })
      }
    }
    await db.plannedMeals.update(id, { cookedAt: now, consumedPrep: consumed, updatedAt: now })
    return consumed
  })
}

/** Macht „gekocht“ rückgängig und bucht die Basen zurück in ihre Einlagerungen. */
export async function unmarkMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.plannedMeals, db.prepItems, db.stockBatches], async () => {
    const meal = await db.plannedMeals.get(id)
    if (!meal?.cookedAt) return
    const now = nowISO()
    for (const c of meal.consumedPrep ?? []) {
      const item = await db.prepItems.get(c.prepItemId)
      if (!item) continue
      let rest = c.units
      for (const t of c.batches ?? []) {
        const batch = await db.stockBatches.get(t.batchId)
        if (!batch || batch.deletedAt) continue
        await db.stockBatches.update(batch.id, { quantity: Math.round((batch.quantity + t.units) * 100) / 100, updatedAt: now })
        rest -= t.units
      }
      // Altdaten ohne Chargen-Info oder gelöschte Charge: als neue Einlagerung zurückbuchen
      if (rest > 0.001) {
        const today = toISODate(new Date())
        await db.stockBatches.put(
          toBatch({
            itemId: item.id,
            quantity: Math.round(rest * 100) / 100,
            storedDate: item.frozenDate || today,
            expiresOn: computeExpiry(item.frozenDate || today, item.shelfLifeDays),
            location: 'freezer',
            source: 'selfmade',
          }),
        )
      }
      await recomputeStock(db, [item.id], { touch: true })
    }
    const { cookedAt: _c, consumedPrep: _p, ...rest } = meal
    await db.plannedMeals.put({ ...rest, updatedAt: now })
  })
}

// ---------- Einkaufsliste ----------

export async function setShoppingChecked(key: string, checked: boolean, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  const check: ShoppingCheck = { id: key, checked, updatedAt: nowISO() }
  await db.shoppingChecks.put(check)
  return check
}

export async function clearShoppingChecks(keys: string[], db: MealMatrixDB = defaultDb): Promise<ShoppingCheck[]> {
  const now = nowISO()
  const checks = keys.map((id) => ({ id, checked: false, updatedAt: now }))
  await db.shoppingChecks.bulkPut(checks)
  return checks
}
