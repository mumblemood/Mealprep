import { CUSTOM_BLOCK_PREFIX, type CustomBlock } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { normalizeBlockDraft, type BlockDraft } from '../lib/customBlocks'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Aktive eigene Bausteine. */
export async function listCustomBlocks(db: MealMatrixDB = defaultDb): Promise<CustomBlock[]> {
  return (await db.customBlocks.toArray()).filter((b) => !b.deletedAt)
}

/** Legt einen eigenen Baustein an oder ändert ihn (mit `id`). */
export async function saveCustomBlock(draft: BlockDraft & { id?: string }, db: MealMatrixDB = defaultDb): Promise<CustomBlock> {
  const now = nowISO()
  const { id, ...rest } = draft
  const existing = id ? await db.customBlocks.get(id) : undefined
  const record: CustomBlock = {
    ...normalizeBlockDraft(rest),
    id: existing?.id ?? `${CUSTOM_BLOCK_PREFIX}${newId()}`,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await db.customBlocks.put(record)
  return record
}

/** Soft-Delete, damit die Löschung per Sync alle Geräte erreicht. */
export async function deleteCustomBlock(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.customBlocks.update(id, { deletedAt: now, updatedAt: now })
}
