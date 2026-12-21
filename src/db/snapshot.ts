import type { MealMatrixSnapshot, SyncTables } from '../types'
import { adoptLegacyBatches, recomputeStock } from './stockAggregate'
import type { MealMatrixDB } from './database'

/**
 * 2: Einlagerungen (`stockBatches`), 3: Bauküche-Kombis (`savedCombos`), 4: eigene Einkaufslisten-Einträge
 * (`shoppingExtras`) und Haushalts-Einstellungen (`settings`), 5: Bewegungsbuch (`stockMovements`) und
 * Favoriten pro Person (`favorites`), 6: Haushaltsmitglieder (`members`), 7: Gewürzregal (`spices`), 8: eigene Bausteine (`customBlocks`), 9: Menüs (`menus`), 10: „Ist da“-Liste (`pantry`); ältere Sicherungen bleiben importierbar.
 */
export const SNAPSHOT_SCHEMA_VERSION = 10

export async function readAllTables(db: MealMatrixDB): Promise<SyncTables> {
  const [prepItems, recipes, plannedMeals, shoppingChecks, stockBatches, savedCombos, shoppingExtras, settings, stockMovements, favorites, members, spices, customBlocks, menus, pantry] = await Promise.all([
    db.prepItems.toArray(),
    db.recipes.toArray(),
    db.plannedMeals.toArray(),
    db.shoppingChecks.toArray(),
    db.stockBatches.toArray(),
    db.savedCombos.toArray(),
    db.shoppingExtras.toArray(),
    db.settings.toArray(),
    db.stockMovements.toArray(),
    db.favorites.toArray(),
    db.members.toArray(),
    db.spices.toArray(),
    db.customBlocks.toArray(),
    db.menus.toArray(),
    db.pantry.toArray(),
  ])
  return { prepItems, recipes, plannedMeals, shoppingChecks, stockBatches, savedCombos, shoppingExtras, settings, stockMovements, favorites, members, spices, customBlocks, menus, pantry }
}

export async function createSnapshot(db: MealMatrixDB): Promise<MealMatrixSnapshot> {
  return {
    app: 'mealmatrix', // interner Dateimarker aus MealMatrix-Zeiten, bleibt für alte Sicherungen gleich
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ...(await readAllTables(db)),
  }
}

export function isSnapshot(value: unknown): value is MealMatrixSnapshot {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    v.app === 'mealmatrix' &&
    typeof v.schemaVersion === 'number' &&
    Array.isArray(v.prepItems) &&
    Array.isArray(v.recipes) &&
    Array.isArray(v.plannedMeals) &&
    Array.isArray(v.shoppingChecks) &&
    (v.stockBatches === undefined || Array.isArray(v.stockBatches)) &&
    (v.savedCombos === undefined || Array.isArray(v.savedCombos)) &&
    (v.shoppingExtras === undefined || Array.isArray(v.shoppingExtras)) &&
    (v.settings === undefined || Array.isArray(v.settings)) &&
    (v.stockMovements === undefined || Array.isArray(v.stockMovements)) &&
    (v.favorites === undefined || Array.isArray(v.favorites)) &&
    (v.members === undefined || Array.isArray(v.members)) &&
    (v.spices === undefined || Array.isArray(v.spices)) &&
    (v.customBlocks === undefined || Array.isArray(v.customBlocks)) &&
    (v.menus === undefined || Array.isArray(v.menus)) &&
    (v.pantry === undefined || Array.isArray(v.pantry))
  )
}

/**
 * Führt Datensätze nach Last-Write-Wins (`updatedAt`) zusammen.
 * Grundlage für JSON-Import und Supabase-Sync. Danach werden die abgeleiteten
 * Bestände der Lebensmittel aus den Einlagerungen neu berechnet.
 */
export async function mergeTables(db: MealMatrixDB, incoming: Partial<SyncTables>): Promise<number> {
  let written = 0
  const touchedItems = new Set<string>()
  const incomingBatches: string[] = []
  const tables = [db.prepItems, db.recipes, db.plannedMeals, db.shoppingChecks, db.stockBatches, db.savedCombos, db.shoppingExtras, db.settings, db.stockMovements, db.favorites, db.members, db.spices, db.customBlocks, db.menus, db.pantry]
  await db.transaction('rw', tables, async () => {
    for (const name of ['prepItems', 'recipes', 'plannedMeals', 'shoppingChecks', 'stockBatches', 'savedCombos', 'shoppingExtras', 'settings', 'stockMovements', 'favorites', 'members', 'spices', 'customBlocks', 'menus', 'pantry'] as const) {
      const rows = incoming[name] ?? []
      if (rows.length === 0) continue
      const table = db.table(name)
      const existing = (await table.bulkGet(rows.map((r) => r.id))) as ({ updatedAt: string } | undefined)[]
      const newer = rows.filter((row, i) => {
        const current = existing[i]
        return !current || current.updatedAt < row.updatedAt
      })
      await table.bulkPut(newer)
      written += newer.length
      if (name === 'prepItems') newer.forEach((r) => touchedItems.add(r.id))
      if (name === 'stockBatches' || name === 'stockMovements') (newer as { itemId: string }[]).forEach((r) => touchedItems.add(r.itemId))
      if (name === 'stockBatches') incomingBatches.push(...newer.map((r) => r.id))
    }
    // Einlagerungen aus alten Sicherungen/App-Versionen tragen nur eine Restmenge.
    await adoptLegacyBatches(db, incomingBatches)
    // Ohne neuen Zeitstempel: jedes Gerät berechnet dasselbe Ergebnis aus Chargen und Bewegungen.
    if (touchedItems.size) await recomputeStock(db, [...touchedItems])
  })
  return written
}
