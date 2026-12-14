import { useSyncExternalStore } from 'react'
import { syncStore } from '../../db/sync'

export function useSyncStatus() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getSnapshot)
}
