import type { PullResult, SyncAdapter, SyncConfig, SyncTableName, SyncTables } from '../types'

export const SYNC_TABLES: SyncTableName[] = ['prepItems', 'recipes', 'plannedMeals', 'shoppingChecks', 'stockBatches', 'savedCombos', 'shoppingExtras', 'settings', 'stockMovements', 'favorites', 'members', 'spices', 'customBlocks', 'menus', 'pantry']

const REMOTE_TABLE: Record<SyncTableName, string> = {
  prepItems: 'prep_items',
  recipes: 'recipes',
  plannedMeals: 'planned_meals',
  shoppingChecks: 'shopping_checks',
  stockBatches: 'stock_batches',
  savedCombos: 'saved_combos',
  shoppingExtras: 'shopping_extras',
  settings: 'app_settings',
  stockMovements: 'stock_movements',
  favorites: 'recipe_favorites',
  members: 'household_members',
  spices: 'spice_rack',
  customBlocks: 'custom_blocks',
  menus: 'menus',
  pantry: 'pantry_items',
}

export const emptyTables = (): SyncTables => ({
  prepItems: [],
  recipes: [],
  plannedMeals: [],
  shoppingChecks: [],
  stockBatches: [],
  savedCombos: [],
  shoppingExtras: [],
  settings: [],
  stockMovements: [],
  favorites: [],
  members: [],
  spices: [],
  customBlocks: [],
  menus: [],
  pantry: [],
})

/**
 * Local-Fallback: kein Backend, alle Daten bleiben in IndexedDB.
 * Geräteübergreifender Austausch erfolgt über JSON-Export/-Import (`snapshot.ts`).
 */
export class LocalSyncAdapter implements SyncAdapter {
  readonly mode = 'local' as const
  isAvailable(): boolean {
    return true
  }
  async push(_changes: SyncTables): Promise<void> {
    // bewusst no-op: lokale Daten liegen bereits in Dexie
  }
  async pull(cursor?: string): Promise<PullResult> {
    return { tables: emptyTables(), ...(cursor ? { cursor } : {}) }
  }
}

interface RemoteRow {
  id: string
  data: { id: string; updatedAt: string; deletedAt?: string }
  server_updated_at: string
}

type FetchFn = typeof fetch

/**
 * Supabase-Adapter über die PostgREST-API (ohne SDK, damit das Bundle klein bleibt).
 * Erwartet das Schema aus `supabase/schema.sql`.
 */
export class SupabaseSyncAdapter implements SyncAdapter {
  readonly mode = 'supabase' as const
  private readonly base: string

  constructor(
    private readonly config: Pick<SyncConfig, 'supabaseUrl' | 'supabaseAnonKey' | 'spaceId'>,
    private readonly fetchFn: FetchFn = (...args) => fetch(...args),
    private readonly pageSize = 500,
  ) {
    this.base = config.supabaseUrl.replace(/\/+$/, '') + '/rest/v1'
  }

  isAvailable(): boolean {
    return Boolean(this.config.supabaseUrl && this.config.supabaseAnonKey && this.config.spaceId.length >= 16)
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      apikey: this.config.supabaseAnonKey,
      Authorization: `Bearer ${this.config.supabaseAnonKey}`,
      'x-mealmatrix-space': this.config.spaceId,
      'Content-Type': 'application/json',
      ...extra,
    }
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    const res = await this.fetchFn(url, init)
    if (!res.ok) {
      let detail = ''
      try {
        detail = ((await res.json()) as { message?: string }).message ?? ''
      } catch {
        /* ignorieren */
      }
      throw new Error(`Supabase ${res.status}${detail ? `: ${detail}` : ''}`)
    }
    return res
  }

  async push(changes: SyncTables): Promise<void> {
    for (const name of SYNC_TABLES) {
      const rows = changes[name]
      for (let i = 0; i < rows.length; i += this.pageSize) {
        const body = rows.slice(i, i + this.pageSize).map((row) => ({
          space_id: this.config.spaceId,
          id: row.id,
          data: row,
          updated_at: row.updatedAt,
          deleted_at: row.deletedAt ?? null,
        }))
        await this.request(`${this.base}/${REMOTE_TABLE[name]}?on_conflict=space_id,id`, {
          method: 'POST',
          headers: this.headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify(body),
        })
      }
    }
  }

  async pull(cursor?: string): Promise<PullResult> {
    const tables = emptyTables()
    let maxCursor = cursor
    for (const name of SYNC_TABLES) {
      let since = cursor
      for (;;) {
        const params = new URLSearchParams({
          select: 'id,data,server_updated_at',
          space_id: `eq.${this.config.spaceId}`,
          order: 'server_updated_at.asc',
          limit: String(this.pageSize),
        })
        if (since) params.append('server_updated_at', `gt.${since}`)
        const res = await this.request(`${this.base}/${REMOTE_TABLE[name]}?${params}`, { headers: this.headers() })
        const rows = (await res.json()) as RemoteRow[]
        ;(tables[name] as unknown[]).push(...rows.map((r) => r.data))
        const last = rows.at(-1)?.server_updated_at
        if (last && (!maxCursor || last > maxCursor)) maxCursor = last
        if (rows.length < this.pageSize || !last) break
        since = last
      }
    }
    return { tables, ...(maxCursor ? { cursor: maxCursor } : {}) }
  }

  /** Prüft Erreichbarkeit, Schlüssel und Schema. */
  async testConnection(): Promise<void> {
    await this.request(`${this.base}/recipes?select=id&limit=1&space_id=eq.${encodeURIComponent(this.config.spaceId)}`, {
      headers: this.headers(),
    })
  }
}

/** Env-Defaults (Build-Zeit). */
export function envSyncConfig(): Pick<SyncConfig, 'supabaseUrl' | 'supabaseAnonKey'> {
  return {
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  }
}

/** true, wenn Supabase-Zugangsdaten per Env-Variablen gesetzt sind. */
export function hasSupabaseConfig(): boolean {
  const env = envSyncConfig()
  return Boolean(env.supabaseUrl && env.supabaseAnonKey)
}

/** Wählt den Adapter: Supabase, wenn aktiviert & vollständig konfiguriert, sonst Local. */
export function createSyncAdapter(config?: SyncConfig | null, fetchFn?: FetchFn): SyncAdapter {
  if (config?.enabled) {
    const adapter = new SupabaseSyncAdapter(config, fetchFn)
    if (adapter.isAvailable()) return adapter
  }
  return new LocalSyncAdapter()
}
