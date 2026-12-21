import type { Spice, SpiceStock } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { compareSpiceNames, parseSpiceInput, spiceId, spiceKey, spicesToRestock, tidySpiceName } from '../lib/spices'
import { addShoppingTexts, listShoppingExtras } from './shoppingExtras'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Aktive Gewürze, alphabetisch wie im Supermarktregal. */
export async function listSpices(db: MealMatrixDB = defaultDb): Promise<Spice[]> {
  const all = await db.spices.toArray()
  return all.filter((s) => !s.deletedAt).sort((a, b) => compareSpiceNames(a.name, b.name))
}

export interface AddSpicesResult {
  added: Spice[]
  /** Namen, die schon im Regal stehen (gleiche Schreibweise bis auf Groß/Klein, Umlaute, Leerzeichen). */
  existing: string[]
}

/**
 * Trägt ein oder mehrere Gewürze ein (Zeilen oder Kommas trennen).
 * Dubletten werden übersprungen; ein früher gelöschtes Gewürz kommt mit „Da“ zurück.
 */
export async function addSpices(input: string, db: MealMatrixDB = defaultDb): Promise<AddSpicesResult> {
  const names = parseSpiceInput(input)
  const result: AddSpicesResult = { added: [], existing: [] }
  if (names.length === 0) return result
  await db.transaction('rw', db.spices, async () => {
    const all = await db.spices.toArray()
    const activeKeys = new Map(all.filter((s) => !s.deletedAt).map((s) => [spiceKey(s.name), s]))
    const byId = new Map(all.map((s) => [s.id, s]))
    const now = nowISO()
    for (const name of names) {
      const key = spiceKey(name)
      const active = activeKeys.get(key)
      if (active) {
        result.existing.push(active.name)
        continue
      }
      const preferred = spiceId(name)
      const taken = byId.get(preferred)
      const revive = taken?.deletedAt ? taken : undefined
      const record: Spice = revive
        ? { id: revive.id, name, stock: 'full', createdAt: revive.createdAt, updatedAt: now }
        : { id: taken ? newId() : preferred, name, stock: 'full', createdAt: now, updatedAt: now }
      await db.spices.put(record)
      activeKeys.set(key, record)
      byId.set(record.id, record)
      result.added.push(record)
    }
  })
  return result
}

export async function setSpiceStock(id: string, stock: SpiceStock, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.spices.update(id, { stock, updatedAt: nowISO() })
}

/** Ändert Name und Notiz. Gibt `false` zurück, wenn der neue Name schon im Regal steht. */
export async function editSpice(id: string, edit: { name: string; note?: string }, db: MealMatrixDB = defaultDb): Promise<boolean> {
  const name = tidySpiceName(edit.name)
  if (!name) return false
  return db.transaction('rw', db.spices, async () => {
    const current = await db.spices.get(id)
    if (!current) return false
    const clash = (await db.spices.toArray()).some((s) => s.id !== id && !s.deletedAt && spiceKey(s.name) === spiceKey(name))
    if (clash) return false
    const { note: _note, ...rest } = current
    const note = edit.note?.trim()
    await db.spices.put({ ...rest, name, ...(note ? { note } : {}), updatedAt: nowISO() })
    return true
  })
}

/** Soft-Delete, damit die Löschung per Sync alle Geräte erreicht. */
export async function deleteSpice(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.spices.update(id, { deletedAt: now, updatedAt: now })
}

/**
 * Schreibt alle fast leeren und leeren Gewürze als eigene Artikel auf die Einkaufsliste.
 * Was dort schon offen steht, kommt nicht doppelt dazu. Gibt die neu eingetragenen Namen zurück.
 */
export async function addRestockToShopping(db: MealMatrixDB = defaultDb): Promise<string[]> {
  const [spices, extras] = await Promise.all([listSpices(db), listShoppingExtras(db)])
  const open = new Set(extras.filter((e) => !e.checked).map((e) => spiceKey(e.text)))
  const names = spicesToRestock(spices)
    .map((s) => s.name)
    .filter((n) => !open.has(spiceKey(n)))
  if (names.length) await addShoppingTexts(names.join('\n'), db)
  return names
}
