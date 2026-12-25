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
  StockMovement,
  StockMovementReason,
  StockSource,
  StorageLocation,
} from '../types'
import { nowISO, toISODate } from '../lib/dates'
import { newId } from '../lib/ids'
import { startersOf } from '../lib/starters'
import { computeExpiry, cookMovementId, normalizeItemName, planConsumption } from '../lib/stock'
import { db as defaultDb, type MealMatrixDB } from './database'
import { recomputeStock } from './stockAggregate'
import { getPersonName, myFavoriteIds, setDeviceFavorite, setMyFavorite, withFavorites } from './person'
import { planRecipeImport, type ImportPlan } from '../lib/recipeDuplicates'
import { hasMeatBase, withDietTags, withoutVeggieTags } from '../lib/recipeTags'
import { absorbBaukastenOriginals } from './baukastenMerge'
import { linkCookingBases } from './cookingBases'
import { getMealWithShare } from './starters'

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
  await db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
    const existing = await db.prepItems.get(item.id)
    const { deletedAt: _d, ...rest } = item as PrepItem
    await db.prepItems.put({
      ...rest,
      kind: item.kind ?? 'prep',
      portionsAvailable: existing?.portionsAvailable ?? 0,
      frozenDate: existing?.frozenDate ?? item.frozenDate,
      updatedAt: nowISO(),
    })
    await recomputeStock(db, [item.id])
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

const round = (n: number) => Math.round(n * 100) / 100

/** Bucht eine Bestandsbewegung (ohne eigene Transaktion). */
async function addMovement(
  db: MealMatrixDB,
  batch: Pick<StockBatch, 'id' | 'itemId'>,
  delta: number,
  reason: StockMovementReason,
  extra: { id?: string; mealId?: string } = {},
): Promise<void> {
  if (round(delta) === 0) return
  const movement: StockMovement = {
    id: extra.id ?? newId(),
    batchId: batch.id,
    itemId: batch.itemId,
    delta: round(delta),
    reason,
    ...(extra.mealId ? { mealId: extra.mealId } : {}),
    updatedAt: nowISO(),
  }
  await db.stockMovements.put(movement)
}

/** Lagert eine neue Charge eines vorhandenen Lebensmittels ein. */
export async function storeBatch(input: BatchInput, db: MealMatrixDB = defaultDb): Promise<StockBatch> {
  return db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
    const batch = toBatch(input)
    await db.stockBatches.put(batch)
    await recomputeStock(db, [input.itemId])
    return batch
  })
}

/** Ändert eine Einlagerung (Menge, Ort, Datum …). */
export async function updateBatch(batch: StockBatch, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
    const current = await db.stockBatches.get(batch.id)
    const compartment = batch.compartment?.trim()
    const { compartment: _c, ...rest } = batch
    // Menge ändert sich nur über eine Korrektur-Bewegung, die Stammdaten über den Datensatz.
    await db.stockBatches.put({
      ...rest,
      ...(compartment ? { compartment } : {}),
      quantity: current?.quantity ?? batch.quantity,
      initialQuantity: current?.initialQuantity ?? batch.quantity,
      updatedAt: nowISO(),
    })
    if (current) await addMovement(db, batch, Math.max(0, batch.quantity) - current.quantity, 'correction')
    await recomputeStock(db, [batch.itemId])
  })
}

/** Entnimmt `units` aus genau dieser Einlagerung, nie unter 0. */
export async function takeFromBatch(batchId: string, units: number, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
    const batch = await db.stockBatches.get(batchId)
    if (!batch) return
    await addMovement(db, batch, -Math.min(units, batch.quantity), 'take')
    await recomputeStock(db, [batch.itemId])
  })
}

export async function deleteBatch(batchId: string, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
    const batch = await db.stockBatches.get(batchId)
    if (!batch) return
    const now = nowISO()
    await db.stockBatches.update(batchId, { deletedAt: now, updatedAt: now })
    await recomputeStock(db, [batch.itemId])
  })
}

/** Entnimmt über alle Einlagerungen, was zuerst abläuft. Ohne eigene Transaktion. */
async function consumeFifo(db: MealMatrixDB, itemId: string, units: number, mealId?: string): Promise<BatchConsumption[]> {
  const batches = await db.stockBatches.where('itemId').equals(itemId).toArray()
  const { takes } = planConsumption(batches, units)
  for (const t of takes) {
    const batch = batches.find((b) => b.id === t.batchId)!
    if (mealId) await addMovement(db, batch, -t.units, 'cook', { id: cookMovementId(mealId, batch.id), mealId })
    else await addMovement(db, batch, -t.units, 'take')
  }
  await recomputeStock(db, [itemId])
  return takes
}

/** Entnimmt `units` eines Lebensmittels – älteste/zuerst ablaufende Einlagerung zuerst. */
export async function consumeItem(itemId: string, units: number, db: MealMatrixDB = defaultDb): Promise<BatchConsumption[]> {
  return db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, () => consumeFifo(db, itemId, units))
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
  await db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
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
  return db.transaction('rw', db.prepItems, db.stockBatches, db.stockMovements, async () => {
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
    await recomputeStock(db, touched)
    return { createdItems, batches: touched.length }
  })
}

// ---------- Rezepte ----------

/** Alle Rezepte, `favorite` nach den Favoriten der Person dieses Geräts. */
export async function listRecipes(db: MealMatrixDB = defaultDb): Promise<Recipe[]> {
  const rows = await db.recipes.orderBy('name').toArray()
  return withFavorites(rows.filter(isActive), await myFavoriteIds(db))
}

/** Ein Rezept, `favorite` nach den Favoriten der Person dieses Geräts. */
export async function getRecipe(id: string, db: MealMatrixDB = defaultDb): Promise<Recipe | undefined> {
  const recipe = await db.recipes.get(id)
  return recipe && withFavorites([recipe], await myFavoriteIds(db))[0]
}

/** Speichert ein Rezept; Tags wie „Vegetarisch“ entfallen, sobald Fleisch oder Fisch in der Basis steckt. */
export async function saveRecipe(recipe: Omit<Recipe, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  const { deletedAt: _ignored, ...rest } = recipe as Recipe
  await db.recipes.put({ ...rest, ...(hasMeatBase(rest.baseDiet) ? { tags: withoutVeggieTags(rest.tags) } : {}), updatedAt: nowISO() })
}

export async function deleteRecipe(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.recipes.update(id, { deletedAt: now, updatedAt: now })
}

/**
 * Herz setzen. Mit Namen: als Favorit dieser Person (eigene Tabelle), damit ein
 * Herz nie eine gleichzeitige Rezeptänderung im Haushalt überschreibt. Ohne
 * Namen: gerätelokal, bis die Person ihren Namen einträgt.
 */
export async function setRecipeFavorite(id: string, favorite: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  if (await getPersonName(db)) await setMyFavorite(id, favorite, db)
  else await setDeviceFavorite(id, favorite, db)
}

/**
 * Importiert Rezepte: gleiche ID aktualisiert (Bild und Favorit bleiben),
 * gleichnamige andere Rezepte werden als Dubletten übersprungen, `images`
 * ergänzt Bilder vorhandener Rezepte ohne Bild, in der App gelöschte Rezepte
 * bleiben gelöscht. Tags werden aufgeräumt und „Vegetarisch“ ergänzt, wo das
 * Original kein Fleisch enthielt; die
 * Küche bleibt so, wie die Datei sie vergibt (auch „keine“ für Grundrezepte).
 */
export async function importRecipes(
  recipes: Recipe[],
  db: MealMatrixDB = defaultDb,
  images: Record<string, string> = {},
): Promise<ImportPlan> {
  const result = await db.transaction('rw', db.recipes, async () => {
    const tidied = recipes.map((r) => ({ ...r, tags: withDietTags(r.tags, r.baseDiet) }))
    const plan = planRecipeImport(await db.recipes.toArray(), tidied, images)
    const now = nowISO()
    await db.recipes.bulkPut(plan.save.map(({ deletedAt: _d, ...r }) => ({ ...r, updatedAt: now })))
    return plan
  })
  // Importierte Cookwell-Originale nehmen ihr Baukasten-Rezept sofort auf.
  await absorbBaukastenOriginals(db)
  // Gerichte aus der Datei mit ihren Kochbasen (Geschmackswürfel, Pasten) verknüpfen.
  await linkCookingBases(db, new Set(result.save.map((r) => r.id)))
  return result
}

// ---------- Wochenplan ----------

export async function listMealsInRange(from: string, to: string, db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  const rows = await db.plannedMeals.where('date').between(from, to, true, true).toArray()
  return rows.filter(isActive)
}

export async function listAllMeals(db: MealMatrixDB = defaultDb): Promise<PlannedMeal[]> {
  return (await db.plannedMeals.toArray()).filter(isActive)
}

/** Speichert eine Mahlzeit; wandert sie an einen anderen Tag/Slot, ziehen ihre Vorspeisen mit. */
export async function savePlannedMeal(meal: Omit<PlannedMeal, 'updatedAt'>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.plannedMeals, async () => {
    const now = nowISO()
    const before = await db.plannedMeals.get(meal.id)
    const moved = before && (before.date !== meal.date || before.slot !== meal.slot)
    const starters = moved ? startersOf(await db.plannedMeals.where('date').equals(before.date).toArray(), meal.id) : []
    await db.plannedMeals.put({ ...meal, updatedAt: now })
    for (const s of starters) await db.plannedMeals.update(s.id, { date: meal.date, slot: meal.slot, updatedAt: now })
  })
}

/** Mahlzeiten per Knopf auf die Einkaufsliste übernehmen oder wieder herunternehmen. */
export async function setMealsOnShoppingList(ids: string[], on: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.transaction('rw', db.plannedMeals, async () => {
    for (const id of ids) await db.plannedMeals.update(id, { onShoppingList: on, updatedAt: now })
  })
}

export async function deletePlannedMeal(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.plannedMeals.update(id, { deletedAt: now, updatedAt: now })
}

/**
 * Markiert eine Mahlzeit als gekocht und bucht – falls aktiviert und vorhanden –
 * die Baukasten-Basen aus dem Vorrat ab.
 */
export async function markMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<PrepConsumption[]> {
  return db.transaction('rw', [db.plannedMeals, db.recipes, db.prepItems, db.stockBatches, db.stockMovements, db.settings], async () => {
    const meal = await db.plannedMeals.get(id)
    if (!meal || meal.cookedAt) return []
    const recipe = await db.recipes.get(meal.recipeId)
    const now = nowISO()
    const consumed: PrepConsumption[] = []
    if (meal.usePrepBase && recipe) {
      const share = (await getMealWithShare(id, db))?.share ?? 1
      for (const base of recipe.usablePrepBases) {
        const item = await db.prepItems.get(base.prepItemId)
        const need = base.unitsPerServing * meal.servings * share
        if (!item || item.deletedAt || item.portionsAvailable < need) continue
        const batches = await consumeFifo(db, item.id, need, meal.id)
        consumed.push({ prepItemId: item.id, units: need, batches })
      }
    }
    await db.plannedMeals.update(id, { cookedAt: now, consumedPrep: consumed, updatedAt: now })
    return consumed
  })
}

/** Macht „gekocht“ rückgängig und bucht die Basen zurück in ihre Einlagerungen. */
export async function unmarkMealCooked(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.plannedMeals, db.prepItems, db.stockBatches, db.stockMovements], async () => {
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
        const cook = await db.stockMovements.get(cookMovementId(meal.id, batch.id))
        // Abbuchung zurücknehmen (Soft-Delete wirkt auf allen Geräten); Altdaten ohne Bewegung: Rückbuchung
        if (cook && !cook.deletedAt) await db.stockMovements.update(cook.id, { deletedAt: now, updatedAt: now })
        else if (!cook) await addMovement(db, batch, t.units, 'undo')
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
      await recomputeStock(db, [item.id])
    }
    const { cookedAt: _c, consumedPrep: _p, ...rest } = meal
    await db.plannedMeals.put({ ...rest, updatedAt: now })
  })
}

// ---------- Einkaufsliste ----------

export async function setShoppingChecked(key: string, checked: boolean, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  return patchShoppingCheck(key, { checked }, db)
}

export async function clearShoppingChecks(keys: string[], db: MealMatrixDB = defaultDb): Promise<ShoppingCheck[]> {
  return db.transaction('rw', db.shoppingChecks, () => Promise.all(keys.map((k) => patchShoppingCheck(k, { checked: false }, db))))
}

/** Ändert den Zustand eines berechneten Eintrags und behält dabei Häkchen bzw. Bearbeitungen bei. */
async function patchShoppingCheck(key: string, patch: Partial<Omit<ShoppingCheck, 'id' | 'updatedAt'>>, db: MealMatrixDB): Promise<ShoppingCheck> {
  const existing = await db.shoppingChecks.get(key)
  const check: ShoppingCheck = {
    checked: false,
    ...existing,
    ...patch,
    id: key,
    updatedAt: nowISO(),
  }
  for (const k of ['name', 'amount', 'unit', 'removed', 'buyFor'] as const) if (check[k] === undefined) delete check[k]
  await db.shoppingChecks.put(check)
  return check
}

/** Überschreibt Name/Menge/Einheit eines berechneten Eintrags von Hand. */
export async function editShoppingItem(
  key: string,
  edit: { name: string; amount: number; unit: string },
  db: MealMatrixDB = defaultDb,
): Promise<ShoppingCheck> {
  return patchShoppingCheck(key, { name: edit.name.trim(), amount: edit.amount, unit: edit.unit.trim() }, db)
}

/** Verwirft die Bearbeitungen von Hand – der Eintrag zeigt wieder die berechneten Werte. */
export async function resetShoppingItem(key: string, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  return patchShoppingCheck(key, { name: undefined, amount: undefined, unit: undefined, removed: undefined }, db)
}

/** Nimmt einen berechneten Eintrag von der Liste bzw. holt ihn zurück. */
export async function setShoppingItemRemoved(key: string, removed: boolean, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  return patchShoppingCheck(key, { removed: removed || undefined }, db)
}

/** „Doch kaufen“ trotz Vorrat für diese Mahlzeiten; `undefined` legt den Eintrag wieder unter „Schon da?“. */
export async function setShoppingBuyFor(key: string, mealIds: string[] | undefined, db: MealMatrixDB = defaultDb): Promise<ShoppingCheck> {
  return patchShoppingCheck(key, { buyFor: mealIds }, db)
}
