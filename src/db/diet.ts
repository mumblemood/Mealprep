import type { DietFilter, PersonSettings } from '../types'
import { nowISO } from '../lib/dates'
import { normalizeDiet } from '../lib/diet'
import { db as defaultDb, DEVICE_DIET_KEY, PERSON_NAME_KEY, type MealMatrixDB } from './database'
import { memberId } from './members'

/**
 * Ernährungs-Vorfilter pro Person: mit Namen als synchronisierte Zeile
 * `person:<name>` in `settings` (gilt auf allen Geräten dieser Person), ohne
 * Namen nur auf diesem Gerät (`meta`).
 */
const settingsId = (name: string): PersonSettings['id'] => `person:${memberId(name)}`

async function myName(db: MealMatrixDB): Promise<string | undefined> {
  const value = (await db.meta.get(PERSON_NAME_KEY))?.value
  return typeof value === 'string' && value.trim() ? value : undefined
}

async function personDiet(name: string, db: MealMatrixDB): Promise<DietFilter | undefined> {
  const row = (await db.settings.get(settingsId(name))) as PersonSettings | undefined
  return row && !row.deletedAt ? normalizeDiet(row.diet) : undefined
}

export async function getMyDiet(db: MealMatrixDB = defaultDb): Promise<DietFilter> {
  const name = await myName(db)
  if (!name) return normalizeDiet((await db.meta.get(DEVICE_DIET_KEY))?.value)
  return (await personDiet(name, db)) ?? 'all'
}

export async function setMyDiet(diet: DietFilter, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.meta, db.settings], async () => {
    const name = await myName(db)
    if (name) await db.settings.put({ id: settingsId(name), diet, updatedAt: nowISO() })
    else await db.meta.put({ key: DEVICE_DIET_KEY, value: diet })
  })
}

/**
 * Beim Eintragen des Namens: Die Wahl dieses Geräts geht auf die Person über.
 * Hat die Person schon eine (von einem anderen Gerät), bleibt deren Wahl.
 */
export async function adoptDeviceDiet(name: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const stored = await db.meta.get(DEVICE_DIET_KEY)
  if (!stored) return
  if ((await personDiet(name, db)) === undefined) await db.settings.put({ id: settingsId(name), diet: normalizeDiet(stored.value), updatedAt: nowISO() })
  await db.meta.delete(DEVICE_DIET_KEY)
}
