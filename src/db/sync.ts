import type { SyncAdapter, SyncStatus, SyncTables } from '../types'
import { db } from './database'
import { createSyncAdapter } from './syncAdapter'
import { loadSyncConfig, META, runSync } from './syncEngine'

const DEBOUNCE_MS = 2_000
const INTERVAL_MS = 60_000

let adapter: SyncAdapter = createSyncAdapter(null)
let status: SyncStatus = { mode: 'local', state: 'idle' }
let running: Promise<void> | null = null
let syncing = false
let debounceTimer: ReturnType<typeof setTimeout> | undefined
let intervalTimer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function setStatus(next: Partial<SyncStatus>) {
  status = { ...status, ...next }
  listeners.forEach((l) => l())
}

export const syncStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => status,
}

/** Führt sofort einen Abgleich aus (parallel laufende Aufrufe werden zusammengefasst). */
export function syncNow(): Promise<void> {
  if (running) return running
  if (adapter.mode === 'local') return Promise.resolve()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setStatus({ state: 'offline' })
    return Promise.resolve()
  }
  running = (async () => {
    syncing = true
    setStatus({ state: 'syncing' })
    try {
      const res = await runSync(db, adapter)
      setStatus({ state: 'idle', lastSyncedAt: res.at, error: undefined })
    } catch (err) {
      setStatus({ state: 'error', error: err instanceof Error ? err.message : String(err) })
    } finally {
      syncing = false
      running = null
    }
  })()
  return running
}

/** Plant einen Abgleich kurz nach lokalen Änderungen. */
export function requestSync(): void {
  if (adapter.mode === 'local' || syncing) return
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => void syncNow(), DEBOUNCE_MS)
}

/**
 * Reicht lokale Änderungen an den Sync weiter. Die Engine findet geänderte
 * Datensätze selbst über `updatedAt`; hier wird nur ein Abgleich angestoßen.
 */
export function pushChanges(_changes: Partial<SyncTables>): void {
  requestSync()
}

let hooksInstalled = false
function installHooks() {
  if (hooksInstalled) return
  hooksInstalled = true
  for (const table of [db.prepItems, db.recipes, db.plannedMeals, db.shoppingChecks, db.stockBatches, db.savedCombos, db.shoppingExtras, db.settings]) {
    table.hook('creating', () => {
      if (!syncing) requestSync()
    })
    table.hook('updating', () => {
      if (!syncing) requestSync()
    })
  }
  window.addEventListener('online', () => void syncNow())
  window.addEventListener('offline', () => setStatus({ state: 'offline' }))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncNow())
}

/** (Re-)Initialisiert den Sync anhand der gespeicherten Konfiguration. */
export async function initSync(): Promise<void> {
  const config = await loadSyncConfig(db)
  adapter = createSyncAdapter(config)
  const lastSyncedAt = (await db.meta.get(META.lastSynced))?.value as string | undefined
  setStatus({ mode: adapter.mode, state: 'idle', error: undefined, ...(lastSyncedAt ? { lastSyncedAt } : {}) })
  clearInterval(intervalTimer)
  if (adapter.mode === 'local') return
  installHooks()
  intervalTimer = setInterval(() => void syncNow(), INTERVAL_MS)
  await syncNow()
}
