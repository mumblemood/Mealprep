import type { MealMatrixDB } from './database'
import { db as defaultDb } from './database'

/**
 * Geräte-Einstellungen im `meta`-Speicher (nicht synchronisiert).
 * Standard-Portionen gelten für Bauküche, Planer, Rezeptansicht und neue Rezepte.
 */
export const DEFAULT_SERVINGS_KEY = 'pref.defaultServings'
export const FALLBACK_SERVINGS = 2
export const MAX_SERVINGS = 12

export const clampServings = (n: number) => Math.min(MAX_SERVINGS, Math.max(1, Math.round(Number.isFinite(n) ? n : FALLBACK_SERVINGS)))

export async function getDefaultServings(db: MealMatrixDB = defaultDb): Promise<number> {
  const v = (await db.meta.get(DEFAULT_SERVINGS_KEY))?.value
  return typeof v === 'number' ? clampServings(v) : FALLBACK_SERVINGS
}

export async function setDefaultServings(n: number, db: MealMatrixDB = defaultDb): Promise<number> {
  const value = clampServings(n)
  await db.meta.put({ key: DEFAULT_SERVINGS_KEY, value })
  return value
}
