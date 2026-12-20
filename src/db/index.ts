export { db, MealMatrixDB, DB_NAME } from './database'
export { seedBaukastenIfNeeded, seedIfNeeded } from './seed'
export { createSnapshot, isSnapshot, mergeTables, readAllTables } from './snapshot'
export { createSyncAdapter, hasSupabaseConfig, LocalSyncAdapter, SupabaseSyncAdapter } from './syncAdapter'
