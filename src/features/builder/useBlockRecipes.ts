import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { BUILDING_BLOCKS } from '../../seed/modules'
import { blockRecipeMap } from '../../lib/blockRecipes'

const EMPTY = new Map<string, string>()

/** Baustein-ID → Rezept-ID, reaktiv (gelöschte Rezepte fallen weg). */
export function useBlockRecipes(): Map<string, string> {
  const refs = useLiveQuery(
    async () => (await db.recipes.toArray()).map(({ id, name, kind, deletedAt }) => ({ id, name, kind, deletedAt })),
    [],
  )
  return useMemo(() => (refs ? blockRecipeMap(BUILDING_BLOCKS, refs) : EMPTY), [refs])
}
