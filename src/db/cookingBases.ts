import { toISODate } from '../lib/dates'
import { planBaseLinks } from '../lib/cookingBases'
import { withBaseRole } from '../lib/recipeKind'
import { BAUKASTEN_PREP_IDS } from '../seed/baukasten'
import { SEED_PREP_IDS } from '../seed/initialData'
import type { MealMatrixDB } from './database'
import { SEED_UPDATED_AT } from './seed'

export const COOKING_BASES_META_KEY = 'cookingBases-v1'

/** Eingebaute Vorratseinträge, die mitgekocht werden. */
const BASE_PREP_IDS: readonly string[] = [...Object.values(SEED_PREP_IDS), BAUKASTEN_PREP_IDS.korma]

/**
 * Verknüpft Gerichte mit ihren Kochbasen und legt fehlende Vorratseinträge leer an.
 * @returns Anzahl neu verknüpfter Gerichte.
 */
export async function linkCookingBases(db: MealMatrixDB, only?: ReadonlySet<string>, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.prepItems], async () => {
    const plan = planBaseLinks(await db.recipes.toArray(), await db.prepItems.toArray(), toISODate(now), only)
    const updatedAt = now.toISOString()
    await db.prepItems.bulkPut(plan.prepItems.map((p) => ({ ...p, updatedAt })))
    await db.recipes.bulkPut(plan.recipes.map((r) => ({ ...r, updatedAt })))
    return plan.recipes.length
  })
}

/**
 * Trennt einmalig Kochbasen von Bausteinen (Markus, 2026-12-22): ordnet
 * vorhandene Bausteine nach ihrem Namen ein, verknüpft Gerichte mit ihren
 * Kochbasen und verschiebt die eingebauten Basen im Vorrat in ihre Kategorie.
 * Danach zählt, was im Editor eingestellt ist.
 * @returns Anzahl umsortierter Rezepte.
 */
export async function sortCookingBasesIfNeeded(db: MealMatrixDB, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.prepItems, db.meta], async () => {
    if (await db.meta.get(COOKING_BASES_META_KEY)) return 0
    // Unveränderte Seed-Daten behalten ihren alten Stand (siehe `SEED_UPDATED_AT`).
    const touch = (row: { updatedAt: string }) => (row.updatedAt === SEED_UPDATED_AT ? SEED_UPDATED_AT : now.toISOString())
    const changed = (await db.recipes.toArray()).flatMap((r) => {
      const next = r.deletedAt ? r : withBaseRole(r)
      return next === r ? [] : [{ ...next, updatedAt: touch(r) }]
    })
    await db.recipes.bulkPut(changed)
    const items = (await db.prepItems.bulkGet([...BASE_PREP_IDS])).flatMap((p) =>
      p && !p.deletedAt && p.category === 'Saucen & Basen' ? [{ ...p, category: 'Kochbasen' as const, updatedAt: touch(p) }] : [],
    )
    await db.prepItems.bulkPut(items)
    await linkCookingBases(db, undefined, now)
    await db.meta.put({ key: COOKING_BASES_META_KEY, value: now.toISOString() })
    return changed.length
  })
}
