import { HOUSEHOLD_SETTINGS_ID, type AppSettings, type CourseShares, type MealSlot } from '../types'
import { nowISO } from '../lib/dates'
import { normalizeExtraSlots, resolveMealSlots, toggleSlot } from '../lib/mealSlots'
import { DEFAULT_COURSE_SHARES, resolveCourseShares } from '../lib/starters'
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
  return row && !row.deletedAt ? (row as AppSettings) : undefined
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

/** Eingeschaltete Mahlzeiten im Planer – für alle Geräte im Haushalt. */
export async function getMealSlots(db: MealMatrixDB = defaultDb): Promise<MealSlot[]> {
  return resolveMealSlots(await getHouseholdSettings(db))
}

/** Schaltet eine Mahlzeit um; die letzte eingeschaltete bleibt an. */
export async function setMealSlot(slot: MealSlot, enabled: boolean, db: MealMatrixDB = defaultDb): Promise<MealSlot[]> {
  const current = await getHouseholdSettings(db)
  const next = toggleSlot(resolveMealSlots(current), slot, enabled)
  await db.settings.put({
    ...current,
    id: HOUSEHOLD_SETTINGS_ID,
    defaultServings: current?.defaultServings ?? FALLBACK_SERVINGS,
    mealSlots: next,
    extraMealSlots: normalizeExtraSlots(next),
    updatedAt: nowISO(),
  })
  return next
}

/** Mengen-Anteile bei Vor- und Hauptspeise – für alle Geräte im Haushalt. */
export async function getCourseShares(db: MealMatrixDB = defaultDb): Promise<CourseShares> {
  return resolveCourseShares((await getHouseholdSettings(db))?.courseShares)
}

async function saveCourseShares(patch: Partial<CourseShares>, db: MealMatrixDB): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getHouseholdSettings(db)
    await db.settings.put({
      ...current,
      id: HOUSEHOLD_SETTINGS_ID,
      defaultServings: current?.defaultServings ?? FALLBACK_SERVINGS,
      courseShares: { ...resolveCourseShares(current?.courseShares), ...patch },
      updatedAt: nowISO(),
    })
  })
}

export const setCourseShare = (key: keyof CourseShares, share: number, db: MealMatrixDB = defaultDb) => saveCourseShares({ [key]: share }, db)

export const resetCourseShares = (db: MealMatrixDB = defaultDb) => saveCourseShares(DEFAULT_COURSE_SHARES, db)
