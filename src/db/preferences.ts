import { HOUSEHOLD_SETTINGS_ID, type AppSettings, type MealSlot } from '../types'
import { nowISO } from '../lib/dates'
import { normalizeExtraSlots } from '../lib/mealSlots'
import type { MealMatrixDB } from './database'
import { db as defaultDb } from './database'

/**
 * Haushalts-Einstellungen in der synchronisierten Tabelle `settings` (eine Zeile `household`).
 * Standard-Portionen gelten für Bauküche, Planer, Rezeptansicht und neue Rezepte – auf allen Geräten.
 */
export const FALLBACK_SERVINGS = 2
export const MAX_SERVINGS = 12

export const clampServings = (n: number) => Math.min(MAX_SERVINGS, Math.max(1, Math.round(Number.isFinite(n) ? n : FALLBACK_SERVINGS)))

export async function getHouseholdSettings(db: MealMatrixDB = defaultDb): Promise<AppSettings | undefined> {
  const row = await db.settings.get(HOUSEHOLD_SETTINGS_ID)
  return row && !row.deletedAt ? row : undefined
}

export async function getDefaultServings(db: MealMatrixDB = defaultDb): Promise<number> {
  const v = (await getHouseholdSettings(db))?.defaultServings
  return typeof v === 'number' ? clampServings(v) : FALLBACK_SERVINGS
}

export async function setDefaultServings(n: number, db: MealMatrixDB = defaultDb): Promise<number> {
  const value = clampServings(n)
  const current = await getHouseholdSettings(db)
  await db.settings.put({ ...current, id: HOUSEHOLD_SETTINGS_ID, defaultServings: value, updatedAt: nowISO() })
  return value
}

/** Zugeschaltete Mahlzeiten (Frühstück, Snack) – für alle Geräte im Haushalt. */
export async function getExtraMealSlots(db: MealMatrixDB = defaultDb): Promise<MealSlot[]> {
  return normalizeExtraSlots((await getHouseholdSettings(db))?.extraMealSlots)
}

export async function setExtraMealSlot(slot: MealSlot, enabled: boolean, db: MealMatrixDB = defaultDb): Promise<MealSlot[]> {
  const current = await getHouseholdSettings(db)
  const now = normalizeExtraSlots(current?.extraMealSlots).filter((s) => s !== slot)
  const next = normalizeExtraSlots(enabled ? [...now, slot] : now)
  await db.settings.put({
    ...current,
    id: HOUSEHOLD_SETTINGS_ID,
    defaultServings: current?.defaultServings ?? FALLBACK_SERVINGS,
    extraMealSlots: next,
    updatedAt: nowISO(),
  })
  return next
}
