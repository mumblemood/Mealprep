import type { ShoppingExtra } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Aktive eigene Einträge: offene zuerst, darin in der Reihenfolge des Anlegens. */
export async function listShoppingExtras(db: MealMatrixDB = defaultDb): Promise<ShoppingExtra[]> {
  const all = await db.shoppingExtras.orderBy('createdAt').toArray()
  return all.filter((e) => !e.deletedAt).sort((a, b) => Number(a.checked) - Number(b.checked))
}

/** Legt einen oder mehrere Freitext-Einträge an (eine Zeile = ein Artikel). */
export async function addShoppingTexts(input: string, db: MealMatrixDB = defaultDb): Promise<ShoppingExtra[]> {
  const lines = input
    .split(/\r?\n|;/)
    .map((l) => l.replace(/^[\s\-•*–]+/, '').trim())
    .filter(Boolean)
  const base = Date.now()
  const now = nowISO()
  const records: ShoppingExtra[] = lines.map((text, i) => ({
    id: newId(),
    text,
    checked: false,
    createdAt: new Date(base + i).toISOString(),
    updatedAt: now,
  }))
  await db.shoppingExtras.bulkPut(records)
  return records
}

export async function addShoppingPhoto(photo: string, text = '', db: MealMatrixDB = defaultDb): Promise<ShoppingExtra> {
  const now = nowISO()
  const record: ShoppingExtra = { id: newId(), text: text.trim(), photo, checked: false, createdAt: now, updatedAt: now }
  await db.shoppingExtras.put(record)
  return record
}

export async function updateShoppingExtra(id: string, patch: Partial<Pick<ShoppingExtra, 'text' | 'checked'>>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.shoppingExtras.update(id, { ...patch, updatedAt: nowISO() })
}

/** Soft-Delete, damit die Löschung per Sync alle Geräte erreicht. Das Foto wird dabei verworfen. */
export async function deleteShoppingExtras(ids: string[], db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.transaction('rw', db.shoppingExtras, async () => {
    for (const id of ids) {
      const e = await db.shoppingExtras.get(id)
      if (!e) continue
      const { photo: _photo, ...rest } = e
      await db.shoppingExtras.put({ ...rest, deletedAt: now, updatedAt: now })
    }
  })
}
