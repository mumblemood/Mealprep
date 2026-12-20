import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PullResult, SyncAdapter, SyncTables } from '../types'
import { MealMatrixDB } from './database'
import { seedIfNeeded } from './seed'
import { createSyncAdapter, emptyTables, LocalSyncAdapter, SupabaseSyncAdapter } from './syncAdapter'
import { generateSpaceId, loadSyncConfig, META, runSync, saveSyncConfig } from './syncEngine'
import { SEED_PREP_IDS } from '../seed/initialData'
import { initialBatchId } from './stockMigration'
import { storeBatch } from './repositories'

/** In-Memory-„Server“ mit Last-Write-Wins und Server-Cursor. */
class FakeRemote implements SyncAdapter {
  readonly mode = 'supabase' as const
  rows = new Map<string, { table: keyof SyncTables; row: { id: string; updatedAt: string }; seq: number }>()
  seq = 0
  isAvailable() {
    return true
  }
  async push(changes: SyncTables) {
    for (const table of Object.keys(changes) as (keyof SyncTables)[]) {
      for (const row of changes[table]) {
        const key = `${table}:${row.id}`
        const existing = this.rows.get(key)
        if (existing && existing.row.updatedAt > row.updatedAt) continue
        this.rows.set(key, { table, row: structuredClone(row), seq: ++this.seq })
      }
    }
  }
  async pull(cursor?: string): Promise<PullResult> {
    const since = Number(cursor ?? 0)
    const tables = emptyTables()
    for (const r of this.rows.values()) if (r.seq > since) (tables[r.table] as unknown[]).push(structuredClone(r.row))
    return { tables, cursor: String(this.seq) }
  }
}

let a: MealMatrixDB
let b: MealMatrixDB
beforeEach(async () => {
  a = new MealMatrixDB(`a-${crypto.randomUUID()}`)
  b = new MealMatrixDB(`b-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await a.delete()
  await b.delete()
})

describe('runSync', () => {
  it('überträgt Daten zwischen zwei Geräten und löst Konflikte per Last-Write-Wins', async () => {
    const remote = new FakeRemote()
    await seedIfNeeded(a)
    const first = await runSync(a, remote)
    expect(first.pushed).toBe(10) // 3 Basen, 4 Rezepte, 3 Einlagerungen

    await runSync(b, remote)
    expect(await b.recipes.count()).toBe(4)
    expect((await b.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(4)

    // Gerät B ändert dieselbe Einlagerung später → gewinnt
    const batchId = initialBatchId(SEED_PREP_IDS.curry)
    await b.stockBatches.update(batchId, { quantity: 1, updatedAt: '2999-01-01T00:00:00.000Z' })
    // Gerät A ändert früher → verliert
    await a.stockBatches.update(batchId, { quantity: 9, updatedAt: '2998-01-01T00:00:00.000Z' })
    await runSync(b, remote)
    await runSync(a, remote)
    expect((await a.stockBatches.get(batchId))!.quantity).toBe(1)
    // Bestand des Lebensmittels wird aus den Einlagerungen neu berechnet
    expect((await a.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(1)
  })

  it('behält Einlagerungen, die auf zwei Geräten gleichzeitig angelegt wurden', async () => {
    const remote = new FakeRemote()
    await seedIfNeeded(a)
    await runSync(a, remote)
    await runSync(b, remote)
    const base = { itemId: SEED_PREP_IDS.curry, storedDate: '2026-12-20', expiresOn: '2027-03-20', location: 'freezer', source: 'selfmade' } as const
    await storeBatch({ ...base, quantity: 2 }, a)
    await storeBatch({ ...base, quantity: 3 }, b)
    await runSync(a, remote)
    await runSync(b, remote)
    await runSync(a, remote)
    expect((await a.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(9)
    expect((await b.prepItems.get(SEED_PREP_IDS.curry))!.portionsAvailable).toBe(9)
  })

  it('pusht beim zweiten Lauf nur Änderungen', async () => {
    const remote = new FakeRemote()
    await seedIfNeeded(a)
    await runSync(a, remote)
    const again = await runSync(a, remote)
    expect(again.pushed).toBe(0)
    expect(await a.meta.get(META.lastSynced)).toBeTruthy()
  })

  it('macht im Local-Modus nichts', async () => {
    await seedIfNeeded(a)
    expect((await runSync(a, new LocalSyncAdapter())).pushed).toBe(0)
  })
})

describe('Sync-Konfiguration', () => {
  it('speichert die Konfiguration und setzt bei neuem Raum die Cursor zurück', async () => {
    await a.meta.bulkPut([{ key: META.cursor, value: 'x' }, { key: META.lastPushed, value: 'y' }])
    await saveSyncConfig(a, { enabled: true, supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'k', spaceId: generateSpaceId() })
    expect((await loadSyncConfig(a)).enabled).toBe(true)
    expect(await a.meta.get(META.cursor)).toBeUndefined()
  })

  it('wählt Supabase nur bei vollständiger Konfiguration', () => {
    expect(createSyncAdapter({ enabled: true, supabaseUrl: 'https://x', supabaseAnonKey: 'k', spaceId: 'kurz' }).mode).toBe('local')
    expect(createSyncAdapter({ enabled: true, supabaseUrl: 'https://x', supabaseAnonKey: 'k', spaceId: generateSpaceId() }).mode).toBe('supabase')
    expect(createSyncAdapter({ enabled: false, supabaseUrl: 'https://x', supabaseAnonKey: 'k', spaceId: generateSpaceId() }).mode).toBe('local')
  })
})

describe('SupabaseSyncAdapter', () => {
  const spaceId = 'abcdefghijklmnopqrstuvwx'

  it('sendet Upserts mit Raum-Header an PostgREST', async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 201 }))
    const adapter = new SupabaseSyncAdapter({ supabaseUrl: 'https://x.supabase.co/', supabaseAnonKey: 'anon', spaceId }, fetchFn)
    const tables = emptyTables()
    tables.shoppingChecks.push({ id: 'zwiebel|stk', checked: true, updatedAt: '2026-12-14T10:00:00.000Z' })
    await adapter.push(tables)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://x.supabase.co/rest/v1/shopping_checks?on_conflict=space_id,id')
    expect((init.headers as Record<string, string>)['x-mealmatrix-space']).toBe(spaceId)
    expect(JSON.parse(init.body as string)[0]).toMatchObject({ space_id: spaceId, id: 'zwiebel|stk', deleted_at: null })
  })

  it('holt inkrementell ab dem Cursor und liefert den neuen Cursor', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const body = url.includes('/recipes?')
        ? [{ id: 'r1', data: { id: 'r1', updatedAt: 't' }, server_updated_at: '2026-12-14T10:00:05Z' }]
        : []
      return new Response(JSON.stringify(body), { status: 200 })
    })
    const adapter = new SupabaseSyncAdapter({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'anon', spaceId }, fetchFn as typeof fetch)
    const res = await adapter.pull('2026-12-14T10:00:00Z')
    expect(res.tables.recipes).toHaveLength(1)
    expect(res.cursor).toBe('2026-12-14T10:00:05Z')
    expect(decodeURIComponent(fetchFn.mock.calls[0]![0])).toContain('server_updated_at=gt.2026-12-14T10:00:00Z')
  })

  it('meldet Serverfehler verständlich', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ message: 'relation does not exist' }), { status: 404 }))
    const adapter = new SupabaseSyncAdapter({ supabaseUrl: 'https://x', supabaseAnonKey: 'anon', spaceId }, fetchFn)
    await expect(adapter.testConnection()).rejects.toThrow('Supabase 404: relation does not exist')
  })
})
