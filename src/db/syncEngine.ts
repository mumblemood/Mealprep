import type { SyncAdapter, SyncConfig, SyncTables } from '../types'
import type { MealMatrixDB } from './database'
import { mergeTables } from './snapshot'
import { envSyncConfig, SYNC_TABLES } from './syncAdapter'

export const META = {
  config: 'syncConfig',
  cursor: 'syncCursor',
  lastPushed: 'syncLastPushedAt',
  lastSynced: 'syncLastSyncedAt',
} as const

export async function loadSyncConfig(db: MealMatrixDB): Promise<SyncConfig> {
  const stored = (await db.meta.get(META.config))?.value as Partial<SyncConfig> | undefined
  const env = envSyncConfig()
  return {
    enabled: stored?.enabled ?? false,
    supabaseUrl: stored?.supabaseUrl || env.supabaseUrl,
    supabaseAnonKey: stored?.supabaseAnonKey || env.supabaseAnonKey,
    spaceId: stored?.spaceId ?? '',
  }
}

export async function saveSyncConfig(db: MealMatrixDB, config: SyncConfig): Promise<void> {
  const previous = await loadSyncConfig(db)
  await db.meta.put({ key: META.config, value: config })
  // Anderer Raum/Server → beim nächsten Sync alles neu abgleichen
  if (previous.spaceId !== config.spaceId || previous.supabaseUrl !== config.supabaseUrl) {
    await db.meta.bulkDelete([META.cursor, META.lastPushed])
  }
}

/** Zufällige Sync-Raum-ID (24 Zeichen, base32-ähnlich). */
export function generateSpaceId(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

async function localChangesSince(db: MealMatrixDB, since: string | undefined): Promise<SyncTables> {
  const pick = async <K extends keyof SyncTables>(name: K) => {
    const table = db.table(name)
    const rows = since ? await table.where('updatedAt').above(since).toArray() : await table.toArray()
    return rows as SyncTables[K]
  }
  return {
    prepItems: await pick('prepItems'),
    recipes: await pick('recipes'),
    plannedMeals: await pick('plannedMeals'),
    shoppingChecks: await pick('shoppingChecks'),
    stockBatches: await pick('stockBatches'),
    savedCombos: await pick('savedCombos'),
    shoppingExtras: await pick('shoppingExtras'),
    settings: await pick('settings'),
    stockMovements: await pick('stockMovements'),
    favorites: await pick('favorites'),
    members: await pick('members'),
    spices: await pick('spices'),
    customBlocks: await pick('customBlocks'),
    menus: await pick('menus'),
    pantry: await pick('pantry'),
  }
}

export interface SyncRunResult {
  pushed: number
  pulled: number
  merged: number
  at: string
}

/**
 * Ein vollständiger Abgleich:
 * 1. lokale Änderungen seit dem letzten Push hochladen,
 * 2. entfernte Änderungen seit dem letzten Cursor holen,
 * 3. per Last-Write-Wins in Dexie zusammenführen.
 */
export async function runSync(db: MealMatrixDB, adapter: SyncAdapter): Promise<SyncRunResult> {
  const at = new Date().toISOString()
  if (adapter.mode === 'local') return { pushed: 0, pulled: 0, merged: 0, at }

  const lastPushed = (await db.meta.get(META.lastPushed))?.value as string | undefined
  const cursor = (await db.meta.get(META.cursor))?.value as string | undefined

  const local = await localChangesSince(db, lastPushed)
  const pushed = SYNC_TABLES.reduce((n, t) => n + local[t].length, 0)
  if (pushed) await adapter.push(local)
  const maxPushed = SYNC_TABLES.flatMap((t) => local[t].map((r) => r.updatedAt)).reduce<string | undefined>(
    (max, v) => (!max || v > max ? v : max),
    lastPushed,
  )

  const { tables, cursor: nextCursor } = await adapter.pull(cursor)
  const pulled = SYNC_TABLES.reduce((n, t) => n + tables[t].length, 0)
  const merged = pulled ? await mergeTables(db, tables) : 0

  await db.meta.bulkPut([
    ...(maxPushed ? [{ key: META.lastPushed, value: maxPushed }] : []),
    ...(nextCursor ? [{ key: META.cursor, value: nextCursor }] : []),
    { key: META.lastSynced, value: at },
  ])
  return { pushed, pulled, merged, at }
}
