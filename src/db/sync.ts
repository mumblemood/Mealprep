import type { SyncTables } from '../types'
import { createSyncAdapter } from './syncAdapter'

const adapter = createSyncAdapter()

/**
 * Reicht lokale Änderungen an den aktiven Sync-Adapter weiter (best effort).
 * Dexie bleibt die Quelle der Wahrheit; schlägt der Push fehl, holt der nächste
 * vollständige Sync die Änderung nach (Phase 5).
 */
export function pushChanges(changes: Partial<SyncTables>): void {
  const full: SyncTables = { prepItems: [], recipes: [], plannedMeals: [], shoppingChecks: [], ...changes }
  adapter.push(full).catch((err: unknown) => console.warn('Sync-Push fehlgeschlagen', err))
}
