import { absorbBaukastenRecipe } from '../lib/baukastenMerge'
import { BAUKASTEN_ORIGINAL_IDS } from '../seed/recipeSources'
import type { MealMatrixDB } from './database'

/**
 * Baukasten-Rezepte sind keine eigenständigen Rezepte neben ihrem Cookwell-
 * Original (Markus, 2026-12-21): Ist das Original in der Bibliothek, bekommt
 * es die Baukasten-Abkürzung, das Baukasten-Rezept wird gelöscht und Planer,
 * Vorrat-Verknüpfungen und Favoriten zeigen aufs Original. Läuft bei jedem
 * Start und tut nichts, wenn nichts zu tun ist (auch nach späteren Importen).
 * @returns Anzahl aufgegangener Baukasten-Rezepte.
 */
export async function absorbBaukastenOriginals(db: MealMatrixDB, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.plannedMeals, db.prepItems, db.favorites], async () => {
    const at = now.toISOString()
    let merged = 0
    for (const [builtinId, originalId] of Object.entries(BAUKASTEN_ORIGINAL_IDS)) {
      const [builtin, original] = await db.recipes.bulkGet([builtinId, originalId])
      if (!builtin || builtin.deletedAt || !original || original.deletedAt) continue

      await db.recipes.put({ ...absorbBaukastenRecipe(original, builtin), updatedAt: at })
      await db.recipes.put({ ...builtin, deletedAt: at, updatedAt: at })

      // Add-ons des Baukasten-Rezepts gibt es im Original nicht.
      await db.plannedMeals
        .where('recipeId')
        .equals(builtinId)
        .modify((m) => {
          m.recipeId = originalId
          m.addonSelections = []
          m.updatedAt = at
        })
      await db.prepItems
        .filter((p) => p.recipeId === builtinId)
        .modify((p) => {
          p.recipeId = originalId
          p.updatedAt = at
        })
      for (const f of await db.favorites.where('recipeId').equals(builtinId).toArray()) {
        if (f.deletedAt) continue
        const id = f.id.slice(0, f.id.length - builtinId.length) + originalId
        const existing = await db.favorites.get(id)
        if (!existing || existing.deletedAt || !existing.favorite) {
          const { deletedAt: _d, ...rest } = f
          await db.favorites.put({ ...rest, id, recipeId: originalId, updatedAt: at })
        }
        await db.favorites.put({ ...f, deletedAt: at, updatedAt: at })
      }
      merged++
    }
    return merged
  })
}
