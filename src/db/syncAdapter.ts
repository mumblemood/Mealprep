import type { ISODateTime, SyncAdapter, SyncTables } from '../types'

const EMPTY: SyncTables = { prepItems: [], recipes: [], plannedMeals: [], shoppingChecks: [] }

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
  async pull(_since?: ISODateTime): Promise<SyncTables> {
    return EMPTY
  }
}

/** true, wenn Supabase-Zugangsdaten per Env-Variablen gesetzt sind. */
export function hasSupabaseConfig(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
}

/**
 * Wählt den aktiven Adapter. Der Supabase-Adapter folgt in Phase 5;
 * bis dahin läuft die App immer im Local-Modus.
 */
export function createSyncAdapter(): SyncAdapter {
  return new LocalSyncAdapter()
}
