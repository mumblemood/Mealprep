import type { Recipe } from '../types'
import { guessRecipeKind } from './recipeKind'
import { normalizeSearch } from './recipeSearch'

/**
 * Vergleichsschlüssel für Rezeptnamen: Groß/klein, Umlaute, Satzzeichen und
 * Klammerzusätze spielen keine Rolle – „Gemüse-Korma“ = „gemuese korma (mild)“.
 */
export function recipeNameKey(name: string): string {
  return normalizeSearch(name.replace(/\(.*?\)/g, ' ').replace(/ä/gi, 'a').replace(/ö/gi, 'o').replace(/ü/gi, 'u'))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Gruppen aktiver Rezepte mit gleichem Namen (nur Gruppen mit ≥ 2 Einträgen). */
export function findDuplicateRecipes(recipes: Recipe[]): Recipe[][] {
  const groups = new Map<string, Recipe[]>()
  for (const r of recipes) {
    if (r.deletedAt) continue
    const key = recipeNameKey(r.name)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups.values()].filter((g) => g.length > 1)
}

export interface ImportPlan {
  /** Zu speichernde Rezepte (neue und aktualisierte). */
  save: Recipe[]
  /** Namen der übersprungenen Dubletten. */
  skipped: string[]
  /** Wie viele vorhandene Rezepte ein Bild aus `images` bekommen. */
  imagesAdded: number
}

/**
 * Plant einen Import gegen den vorhandenen Bestand:
 * - Gleiche ID → Aktualisierung. Ein vorhandenes Bild und der Favoriten-Status
 *   bleiben erhalten, damit Änderungen in der App nicht überschrieben werden.
 *   Der Rezepttyp kommt aus der Datei, sonst bleibt der vorhandene, sonst wird
 *   er aus den Tags geschätzt.
 * - Anderer Datensatz mit gleichem Namen (aktiv oder weiter oben in der Datei)
 *   → Dublette, wird übersprungen.
 * - `images` ergänzt Bilder vorhandener Rezepte, die noch keins haben.
 */
export function planRecipeImport(existing: Recipe[], incoming: Recipe[], images: Record<string, string> = {}): ImportPlan {
  const byId = new Map(existing.map((r) => [r.id, r]))
  const nameOwner = new Map<string, string>()
  for (const r of existing) if (!r.deletedAt) nameOwner.set(recipeNameKey(r.name), r.id)

  const save: Recipe[] = []
  const skipped: string[] = []
  const saved = new Set<string>()
  for (const r of incoming) {
    const key = recipeNameKey(r.name)
    const owner = nameOwner.get(key)
    if (saved.has(r.id) || (owner !== undefined && owner !== r.id)) {
      skipped.push(r.name)
      continue
    }
    const prev = byId.get(r.id)
    const imageUrl = prev?.imageUrl ?? r.imageUrl ?? images[r.id]
    const favorite = prev?.favorite ?? r.favorite
    const kind = r.kind ?? prev?.kind ?? guessRecipeKind(r)
    const { imageUrl: _drop, favorite: _fav, kind: _kind, ...rest } = r
    save.push({ ...rest, kind, ...(imageUrl ? { imageUrl } : {}), ...(favorite ? { favorite } : {}) })
    saved.add(r.id)
    nameOwner.set(key, r.id)
  }

  let imagesAdded = 0
  for (const [id, url] of Object.entries(images)) {
    const prev = byId.get(id)
    if (!prev || prev.deletedAt || prev.imageUrl || saved.has(id)) continue
    save.push({ ...prev, imageUrl: url })
    saved.add(id)
    imagesAdded++
  }
  return { save, skipped, imagesAdded }
}
