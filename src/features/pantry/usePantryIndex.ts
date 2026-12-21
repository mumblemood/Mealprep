import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { buildPantryIndex, type PantryIndex } from '../../lib/pantry'

/**
 * Was im Haushalt da ist – für Prozent, Filter und Sortierung „aus Vorrat“:
 * angetippte Lebensmittel, Lebensmittel mit Bestand und das Gewürzregal.
 */
export function usePantryIndex(): PantryIndex {
  const pantry = useLiveQuery(() => db.pantry.toArray(), [], [])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const spices = useLiveQuery(() => db.spices.toArray(), [], [])
  return useMemo(() => {
    const stocked = prepItems.filter((p) => !p.deletedAt && p.portionsAvailable > 0)
    return buildPantryIndex({
      names: [...pantry.filter((p) => !p.deletedAt).map((p) => p.name), ...stocked.map((p) => p.name)],
      stockedPrepIds: stocked.map((p) => p.id),
      spices: spices.filter((s) => !s.deletedAt).map((s) => s.name),
    })
  }, [pantry, prepItems, spices])
}
