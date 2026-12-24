import { useLiveQuery } from 'dexie-react-hooks'
import { getMyDiet } from '../../db'
import type { DietFilter } from '../../types'

/** Ernährungs-Vorfilter der Person dieses Geräts (reaktiv). `undefined`, solange noch geladen wird. */
export function useMyDiet(): DietFilter | undefined {
  return useLiveQuery(() => getMyDiet().catch((): DietFilter => 'all'), [])
}
