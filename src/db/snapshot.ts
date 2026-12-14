import type { MealMatrixSnapshot, SyncTables } from '../types'
import type { MealMatrixDB } from './database'

export const SNAPSHOT_SCHEMA_VERSION = 1

export async function readAllTables(db: MealMatrixDB): Promise<SyncTables> {
  const [prepItems, recipes, plannedMeals, shoppingChecks] = await Promise.all([
    db.prepItems.toArray(),
    db.recipes.toArray(),
    db.plannedMeals.toArray(),
    db.shoppingChecks.toArray(),
  ])
  return { prepItems, recipes, plannedMeals, shoppingChecks }
}

export async function createSnapshot(db: MealMatrixDB): Promise<MealMatrixSnapshot> {
  return {
    app: 'mealmatrix',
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
    Array.isArray(v.shoppingChecks)
  )
}

/**
 * Führt Datensätze nach Last-Write-Wins (`updatedAt`) zusammen.
 * Grundlage für JSON-Import und später den Supabase-Sync.
 */
export async function mergeTables(db: MealMatrixDB, incoming: Partial<SyncTables>): Promise<number> {
  let written = 0
  await db.transaction('rw', [db.prepItems, db.recipes, db.plannedMeals, db.shoppingChecks], async () => {
    for (const name of ['prepItems', 'recipes', 'plannedMeals', 'shoppingChecks'] as const) {
      const rows = incoming[name] ?? []
      if (rows.length === 0) continue
      const table = db.table(name)
      const existing = (await table.bulkGet(rows.map((r) => r.id))) as ({ updatedAt: string } | undefined)[]
      const newer = rows.filter((row, i) => {
        const current = existing[i]
        return !current || current.updatedAt <= row.updatedAt
      })
      await table.bulkPut(newer)
      written += newer.length
    }
  })
  return written
}
