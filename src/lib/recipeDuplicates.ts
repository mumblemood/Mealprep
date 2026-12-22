import type { Recipe } from '../types'
import { guessRecipeKind, withBaseRole } from './recipeKind'
import { normalizeSearch } from './recipeSearch'
import { sourceUrlKey } from './recipeSource'

/**
 * Vergleichsschlüssel für Rezeptnamen: Groß/klein, Umlaute, Satzzeichen und
 * Klammerzusätze spielen keine Rolle – „Gemüse-Korma“ = „gemuese korma (mild)“.
 */
export function recipeNameKey(name: string): string {
  return normalizeSearch(name.replace(/\(.*?\)/g, ' ').replace(/ä/gi, 'a').replace(/ö/gi, 'o').replace(/ü/gi, 'u'))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Herkunft laut ID: eingebautes Rezept (`recipe-…`), selbst angelegt (UUID)
 * oder Importquelle (Präfix vor dem ersten Bindestrich: `cw`, `mg`, `me`, `bme` …). Mehrere Rezepte einer Importquelle dürfen
 * sich einen Link teilen (eine Mike-G-Seite enthält oft mehrere Rezepte).
 */
export function recipeOrigin(id: string): string {
  if (id.startsWith('recipe-')) return 'builtin'
  // In der App angelegte Rezepte haben eine UUID als ID.
  if (UUID_RX.test(id)) return 'own'
  return /^([a-z0-9]+)-/i.exec(id)?.[1]?.toLowerCase() ?? 'own'
}

const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Gleicher Quellen-Link heißt nur dann „doppelt“, wenn eins der Rezepte
 * eingebaut oder selbst angelegt ist (z. B. das Original eines Baukasten-Rezepts
 * oder eine Kopie). Importierte Rezepte teilen sich oft einen Link: eine Seite
 * oder ein Video enthält mehrere verschiedene Rezepte.
 */
function urlDuplicatePair(a: string, b: string): boolean {
  const oa = recipeOrigin(a)
  const ob = recipeOrigin(b)
  return oa !== ob && (oa === 'builtin' || oa === 'own' || ob === 'builtin' || ob === 'own')
}

/**
 * Gruppen aktiver Rezepte, die doppelt sind (nur Gruppen mit ≥ 2 Einträgen):
 * - gleicher Name (siehe `recipeNameKey`), oder
 * - gleicher Quellen-Link zwischen einem importierten und einem eingebauten
 *   oder eigenen Rezept (siehe `urlDuplicatePair`).
 */
export function findDuplicateRecipes(recipes: Recipe[]): Recipe[][] {
  const active = recipes.filter((r) => !r.deletedAt)
  const parent = active.map((_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!
    return i
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb)
  }
  const byName = new Map<string, number>()
  const byUrl = new Map<string, number[]>()
  active.forEach((r, i) => {
    const key = recipeNameKey(r.name)
    if (key) {
      const first = byName.get(key)
      if (first === undefined) byName.set(key, i)
      else union(first, i)
    }
    const url = sourceUrlKey(r)
    if (url) byUrl.set(url, [...(byUrl.get(url) ?? []), i])
  })
  for (const idx of byUrl.values()) {
    for (let a = 0; a < idx.length; a++)
      for (let b = a + 1; b < idx.length; b++) {
        const ra = active[idx[a]!]!
        const rb = active[idx[b]!]!
        if (urlDuplicatePair(ra.id, rb.id)) union(idx[a]!, idx[b]!)
      }
  }
  const groups = new Map<number, Recipe[]>()
  active.forEach((r, i) => {
    const root = find(i)
    groups.set(root, [...(groups.get(root) ?? []), r])
  })
  return [...groups.values()].filter((g) => g.length > 1)
}

/**
 * Welches Rezept einer Dubletten-Gruppe man behalten sollte: selbst angelegte
 * vor importierten (Originale aus der Quelle) vor eingebauten, dann Favoriten,
 * dann das mit Bild, dann das zuletzt geänderte.
 */
export function preferredDuplicate(group: readonly Recipe[]): Recipe | undefined {
  const rank = (r: Recipe) => ({ own: 0, builtin: 2 } as Record<string, number>)[recipeOrigin(r.id)] ?? 1
  return [...group].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      Number(!!b.favorite) - Number(!!a.favorite) ||
      Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
      b.updatedAt.localeCompare(a.updatedAt),
  )[0]
}

export interface ImportPlan {
  /** Zu speichernde Rezepte (neue und aktualisierte). */
  save: Recipe[]
  /** Namen der übersprungenen Dubletten. */
  skipped: string[]
  /** Namen der Rezepte, die in der App gelöscht wurden und gelöscht bleiben. */
  keptDeleted: string[]
  /** Wie viele vorhandene Rezepte ein Bild aus `images` bekommen. */
  imagesAdded: number
}

/**
 * Plant einen Import gegen den vorhandenen Bestand:
 * - Gleiche ID → Aktualisierung. Ein vorhandenes Bild und der Favoriten-Status
 *   bleiben erhalten, damit Änderungen in der App nicht überschrieben werden.
 *   Der Rezepttyp kommt aus der Datei, sonst bleibt der vorhandene, sonst wird
 *   er aus den Tags geschätzt.
 * - Gleiche ID, aber in der App gelöscht → bleibt gelöscht (kein Wiederauferstehen
 *   beim erneuten Import derselben Datei).
 * - Anderer Datensatz mit gleichem Namen (aktiv oder weiter oben in der Datei)
 *   → Dublette, wird übersprungen. Ebenso ein Rezept mit demselben Quellen-Link
 *   wie ein aktives, selbst angelegtes Rezept. Originale eingebauter
 *   Baukasten-Rezepte werden importiert (der Dubletten-Hinweis bietet dann an,
 *   die Baukasten-Fassung zu löschen).
 * - `images` ergänzt Bilder vorhandener Rezepte, die noch keins haben.
 */
export function planRecipeImport(existing: Recipe[], incoming: Recipe[], images: Record<string, string> = {}): ImportPlan {
  const byId = new Map(existing.map((r) => [r.id, r]))
  const nameOwner = new Map<string, string>()
  const urlOwners = new Map<string, string[]>()
  const addUrl = (r: Recipe) => {
    const url = sourceUrlKey(r)
    if (url) urlOwners.set(url, [...(urlOwners.get(url) ?? []), r.id])
  }
  for (const r of existing)
    if (!r.deletedAt) {
      nameOwner.set(recipeNameKey(r.name), r.id)
      addUrl(r)
    }

  const save: Recipe[] = []
  const skipped: string[] = []
  const keptDeleted: string[] = []
  const saved = new Set<string>()
  for (const r of incoming) {
    const prev = byId.get(r.id)
    if (prev?.deletedAt) {
      keptDeleted.push(r.name)
      continue
    }
    const key = recipeNameKey(r.name)
    const owner = nameOwner.get(key)
    const url = sourceUrlKey(r)
    const urlClash = url !== undefined && (urlOwners.get(url) ?? []).some((id) => id !== r.id && recipeOrigin(id) === 'own' && recipeOrigin(r.id) !== 'own')
    if (saved.has(r.id) || (owner !== undefined && owner !== r.id) || urlClash) {
      skipped.push(r.name)
      continue
    }
    const imageUrl = prev?.imageUrl ?? r.imageUrl ?? images[r.id]
    const favorite = prev?.favorite ?? r.favorite
    // Ältere Dateien kennen nur „Baustein“ – eine schon als Kochbasis eingeordnete bleibt eine.
    const kind = r.kind === 'component' && prev?.kind === 'base' ? 'base' : (r.kind ?? prev?.kind ?? guessRecipeKind(r))
    const alsoBase = kind === 'component' ? (r.alsoBase ?? prev?.alsoBase) : undefined
    const { imageUrl: _drop, favorite: _fav, kind: _kind, alsoBase: _also, ...rest } = r
    const typed = { ...rest, kind, ...(alsoBase === undefined ? {} : { alsoBase }) }
    save.push({ ...(prev?.kind ? typed : withBaseRole(typed)), ...(imageUrl ? { imageUrl } : {}), ...(favorite ? { favorite } : {}) })
    saved.add(r.id)
    nameOwner.set(key, r.id)
    if (!prev) addUrl(r)
  }

  let imagesAdded = 0
  for (const [id, url] of Object.entries(images)) {
    const prev = byId.get(id)
    if (!prev || prev.deletedAt || prev.imageUrl || saved.has(id)) continue
    save.push({ ...prev, imageUrl: url })
    saved.add(id)
    imagesAdded++
  }
  return { save, skipped, keptDeleted, imagesAdded }
}
