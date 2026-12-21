import type { FeatureFlags, FeatureKey } from '../types'
import { normalizeFeatures } from '../lib/features'
import type { MealMatrixDB } from './database'
import { db as defaultDb } from './database'

/** Funktionsschalter liegen in der lokalen `meta`-Tabelle: nur dieses Gerät, kein Sync. */
export const FEATURES_KEY = 'features'

export async function getFeatures(db: MealMatrixDB = defaultDb): Promise<FeatureFlags> {
  return normalizeFeatures((await db.meta.get(FEATURES_KEY))?.value)
}

export async function setFeature(key: FeatureKey, on: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const current = await getFeatures(db)
    await db.meta.put({ key: FEATURES_KEY, value: { ...current, [key]: on } })
  })
}
