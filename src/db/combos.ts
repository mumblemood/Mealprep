import type { SavedCombo } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import type { MealMatrixDB } from './database'

/** Aktive gespeicherte Kombinationen (Rezeptbuch), alphabetisch. */
export async function listSavedCombos(db: MealMatrixDB): Promise<SavedCombo[]> {
  const all = await db.savedCombos.toArray()
  return all.filter((c) => !c.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export async function saveCombo(db: MealMatrixDB, combo: Omit<SavedCombo, 'id' | 'updatedAt'> & { id?: string }): Promise<SavedCombo> {
  const record: SavedCombo = { ...combo, id: combo.id ?? newId(), name: combo.name.trim() || 'Meine Kombi', updatedAt: nowISO() }
  await db.savedCombos.put(record)
  return record
}

/** Soft-Delete, damit die Löschung per Sync alle Geräte erreicht. */
export async function deleteCombo(db: MealMatrixDB, id: string): Promise<void> {
  const now = nowISO()
  await db.savedCombos.update(id, { deletedAt: now, updatedAt: now })
}
