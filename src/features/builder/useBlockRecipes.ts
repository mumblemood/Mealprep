import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { useBlockCatalog } from './useBlockCatalog'
import { blockRecipeMap } from '../../lib/blockRecipes'

const EMPTY = new Map<string, string>()

/** Baustein-ID → Rezept-ID, reaktiv (gelöschte Rezepte fallen weg). */
export function useBlockRecipes(): Map<string, string> {
  const catalog = useBlockCatalog()
  const refs = useLiveQuery(
    async () => (await db.recipes.toArray()).map(({ id, name, kind, deletedAt }) => ({ id, name, kind, deletedAt })),
    [],
  )
  return useMemo(() => (refs ? blockRecipeMap(catalog, refs) : EMPTY), [refs, catalog])
}
