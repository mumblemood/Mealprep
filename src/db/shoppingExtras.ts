import type { ShoppingExtra } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { normalizeShoppingUnit, parseQuantity } from '../lib/shoppingEdits'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Aktive eigene Einträge: offene zuerst, darin in der Reihenfolge des Anlegens. */
export async function listShoppingExtras(db: MealMatrixDB = defaultDb): Promise<ShoppingExtra[]> {
  const all = await db.shoppingExtras.orderBy('createdAt').toArray()
  return all.filter((e) => !e.deletedAt).sort((a, b) => Number(a.checked) - Number(b.checked))
}

/**
 * Legt einen oder mehrere Freitext-Einträge an (eine Zeile = ein Artikel).
 * Mengen im Text („2 Zitronen“, „500 g Hack“) werden erkannt; eine ausdrücklich
 * angegebene `quantity` gilt bei genau einer Zeile und hat Vorrang.
 */
export async function addShoppingTexts(input: string, db: MealMatrixDB = defaultDb, quantity?: { amount?: number; unit?: string }): Promise<ShoppingExtra[]> {
  const lines = input
    .split(/\r?\n|;/)
    .map((l) => l.replace(/^[\s\-•*–]+/, '').trim())
    .filter(Boolean)
  const base = Date.now()
  const now = nowISO()
  const explicit = lines.length === 1 && quantity?.amount !== undefined ? quantity : undefined
  const records: ShoppingExtra[] = lines.map((line, i) => {
    const parsed = explicit ? { name: line, amount: explicit.amount, unit: explicit.unit } : parseQuantity(line)
    const unit = parsed.unit ? normalizeShoppingUnit(parsed.unit) : ''
    return {
      id: newId(),
      text: parsed.name,
      ...(parsed.amount !== undefined ? { amount: parsed.amount, ...(unit ? { unit } : {}) } : {}),
      checked: false,
      createdAt: new Date(base + i).toISOString(),
      updatedAt: now,
    }
  })
  await db.shoppingExtras.bulkPut(records)
  return records
}

export async function addShoppingPhoto(photo: string, text = '', db: MealMatrixDB = defaultDb): Promise<ShoppingExtra> {
  const now = nowISO()
  const record: ShoppingExtra = {
    id: newId(),
    text: text.trim(),
    photo,
    checked: false,
    createdAt: now,
    updatedAt: now,
  }
  await db.shoppingExtras.put(record)
  return record
}

export async function updateShoppingExtra(id: string, patch: Partial<Pick<ShoppingExtra, 'text' | 'checked'>>, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.shoppingExtras.update(id, { ...patch, updatedAt: nowISO() })
}

/** Bearbeitet Text und Menge eines eigenen Eintrags; ohne Menge wird sie entfernt. */
export async function editShoppingExtra(id: string, edit: { text: string; amount?: number; unit?: string }, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.shoppingExtras, async () => {
    const e = await db.shoppingExtras.get(id)
    if (!e) return
    const { amount: _a, unit: _u, ...rest } = e
    const unit = edit.unit ? normalizeShoppingUnit(edit.unit) : ''
    await db.shoppingExtras.put({
      ...rest,
      text: edit.text.trim(),
      ...(edit.amount !== undefined ? { amount: edit.amount, ...(unit ? { unit } : {}) } : {}),
      updatedAt: nowISO(),
    })
  })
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
