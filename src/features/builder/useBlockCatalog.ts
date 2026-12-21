import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { BUILDING_BLOCKS } from '../../seed/modules'
import { mergeCatalog } from '../../lib/customBlocks'
import type { BuildingBlock, CustomBlock } from '../../types'

/** Eigene Bausteine (reaktiv, inkl. gelöschter); `undefined`, solange sie laden. */
export function useCustomBlocks(): CustomBlock[] | undefined {
  return useLiveQuery(() => db.customBlocks.toArray(), [])
}

/** Baustein-Katalog der Bauküche: Grund-Katalog plus eigene Bausteine. */
export function useBlockCatalog(): readonly BuildingBlock[] {
  const custom = useCustomBlocks()
  return useMemo(() => (custom?.length ? mergeCatalog(BUILDING_BLOCKS, custom) : BUILDING_BLOCKS), [custom])
}
