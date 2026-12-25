import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { buildHomeStock, type HomeStock } from '../../lib/shoppingStock'

/** Was zu Hause ist, für „Schon da?“; `undefined`, solange noch geladen wird. */
export function useHomeStock(): HomeStock | undefined {
  const pantry = useLiveQuery(() => db.pantry.toArray(), [])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [])
  const spices = useLiveQuery(() => db.spices.toArray(), [])
  return useMemo(() => (pantry && prepItems && spices ? buildHomeStock(pantry, prepItems, spices) : undefined), [pantry, prepItems, spices])
}
