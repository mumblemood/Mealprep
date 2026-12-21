import type { PantryItem } from '../types'
import { nowISO } from '../lib/dates'
import { pantryId, pantryKey, tidyPantryName } from '../lib/pantry'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Angetippte Lebensmittel („Ist da“), alphabetisch. */
export async function listPantry(db: MealMatrixDB = defaultDb): Promise<PantryItem[]> {
  const all = await db.pantry.toArray()
  return all.filter((p) => !p.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/**
 * Markiert Lebensmittel als vorhanden oder nicht mehr vorhanden. Gleicher Name
 * (bis auf Groß/Klein, Umlaute, Leerzeichen) ergibt immer denselben Eintrag.
 */
export async function setPantry(names: readonly string[], present: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  const tidy = names.map(tidyPantryName).filter((n) => pantryKey(n))
  if (tidy.length === 0) return
  await db.transaction('rw', db.pantry, async () => {
    const now = nowISO()
    for (const name of tidy) {
      const id = pantryId(name)
      const current = await db.pantry.get(id)
      if (present) {
        if (current && !current.deletedAt) continue
        await db.pantry.put({ id, name, createdAt: current?.createdAt ?? now, updatedAt: now })
      } else if (current && !current.deletedAt) {
        await db.pantry.put({ ...current, deletedAt: now, updatedAt: now })
      }
    }
  })
}

/** Antippen: vorhanden ↔ nicht vorhanden. */
export async function togglePantry(name: string, db: MealMatrixDB = defaultDb): Promise<boolean> {
  const current = await db.pantry.get(pantryId(name))
  const present = !current || Boolean(current.deletedAt)
  await setPantry([name], present, db)
  return present
}

/** Alle Häkchen auf einmal entfernen. */
export async function clearPantry(db: MealMatrixDB = defaultDb): Promise<void> {
  await setPantry((await listPantry(db)).map((p) => p.name), false, db)
}
