import type { Recipe, RecipeFavorite } from '../types'
import { nowISO } from '../lib/dates'
import { db as defaultDb, LEGACY_FAVORITES_KEY, PERSON_NAME_KEY, type MealMatrixDB } from './database'
import { adoptDeviceDiet } from './diet'
import { joinHousehold } from './members'

export { PERSON_NAME_KEY }

/** Vergleichsschlüssel eines Namens: „ Markus“ und „markus“ sind dieselbe Person. */
export const personKey = (name: string) => name.trim().toLocaleLowerCase('de')

export const favoriteId = (name: string, recipeId: string) => `${personKey(name)}:${recipeId}`

export async function getPersonName(db: MealMatrixDB = defaultDb): Promise<string | undefined> {
  const value = (await db.meta.get(PERSON_NAME_KEY))?.value
  return typeof value === 'string' && value.trim() ? value : undefined
}

/**
 * Setzt den Namen dieses Geräts. Beim ersten Mal nach dem Update werden die
 * bisherigen Herzen dieses Geräts zu Favoriten dieser Person; ihr
 * Ernährungs-Vorfilter wandert ebenfalls mit.
 */
export async function setPersonName(name: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Name fehlt')
  await db.transaction('rw', [db.meta, db.favorites, db.members, db.settings], async () => {
    await db.meta.put({ key: PERSON_NAME_KEY, value: trimmed })
    await joinHousehold(trimmed, db)
    await adoptDeviceDiet(trimmed, db)
    const legacy = (await db.meta.get(LEGACY_FAVORITES_KEY))?.value
    if (!Array.isArray(legacy)) return
    const now = nowISO()
    const ids = legacy.filter((id): id is string => typeof id === 'string')
    const existing = await db.favorites.bulkGet(ids.map((id) => favoriteId(trimmed, id)))
    const fresh: RecipeFavorite[] = ids
      .filter((_, n) => !existing[n])
      .map((recipeId) => ({ id: favoriteId(trimmed, recipeId), person: trimmed, recipeId, favorite: true, updatedAt: now }))
    await db.favorites.bulkPut(fresh)
    await db.meta.delete(LEGACY_FAVORITES_KEY)
  })
}

/** Namen, die im Haushalt schon vorkommen (aus den synchronisierten Favoriten). */
export async function listHouseholdNames(db: MealMatrixDB = defaultDb): Promise<string[]> {
  const byKey = new Map<string, string>()
  for (const f of await db.favorites.toArray()) if (!f.deletedAt && f.person.trim()) byKey.set(personKey(f.person), f.person)
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'de'))
}

/** Herzen dieses Geräts, solange noch kein Name eingetragen ist (gerätelokal, nicht synchronisiert). */
async function deviceFavoriteIds(db: MealMatrixDB): Promise<string[]> {
  const value = (await db.meta.get(LEGACY_FAVORITES_KEY))?.value
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
}

/**
 * Rezept-IDs mit Herz der Person dieses Geräts. Ohne Namen gelten die Herzen
 * dieses Geräts – die App fragt erst nach dem Namen, wenn der Sync an ist.
 */
export async function myFavoriteIds(db: MealMatrixDB = defaultDb): Promise<Set<string>> {
  const name = await getPersonName(db)
  if (!name) return new Set(await deviceFavoriteIds(db))
  const key = personKey(name)
  const rows = (await db.favorites.toArray()).filter((f) => f.favorite && !f.deletedAt && personKey(f.person) === key)
  return new Set(rows.map((f) => f.recipeId))
}

/** Setzt `favorite` jedes Rezepts auf den Stand der Person dieses Geräts. */
export function withFavorites<T extends Pick<Recipe, 'id' | 'favorite'>>(recipes: T[], favorites: Set<string>): T[] {
  return recipes.map((r) => {
    const favorite = favorites.has(r.id)
    if (favorite === !!r.favorite) return r
    const { favorite: _f, ...rest } = r
    return (favorite ? { ...rest, favorite } : rest) as T
  })
}

/** Herz der Person dieses Geräts setzen oder entfernen – das Rezept selbst bleibt unverändert. */
export async function setMyFavorite(recipeId: string, favorite: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  const name = await getPersonName(db)
  if (!name) throw new Error('Bitte zuerst deinen Namen eintragen.')
  await db.favorites.put({ id: favoriteId(name, recipeId), person: name, recipeId, favorite, updatedAt: nowISO() })
}

/**
 * Herz ohne Namen: bleibt auf diesem Gerät und wird beim Eintragen des Namens
 * zu Favoriten dieser Person (`setPersonName`). Das Rezept bleibt unverändert.
 */
export async function setDeviceFavorite(recipeId: string, favorite: boolean, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const ids = new Set(await deviceFavoriteIds(db))
    if (favorite) ids.add(recipeId)
    else ids.delete(recipeId)
    await db.meta.put({ key: LEGACY_FAVORITES_KEY, value: [...ids] })
  })
}
