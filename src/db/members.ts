import { nowISO } from '../lib/dates'
import { db as defaultDb, PERSON_NAME_KEY, type MealMatrixDB } from './database'

/** ID eines Mitglieds: „ Markus“ und „markus“ sind dieselbe Person (wie `personKey`). */
export const memberId = (name: string) => name.trim().toLocaleLowerCase('de')

/**
 * Meldet eine Person im Haushalt an (synchronisiert). Ein schon bekanntes
 * Mitglied behält sein Beitrittsdatum; ein entferntes wird wieder aufgenommen.
 */
export async function joinHousehold(name: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const trimmed = name.trim()
  if (!trimmed) return
  const id = memberId(trimmed)
  const existing = await db.members.get(id)
  if (existing && !existing.deletedAt && existing.name === trimmed) return
  const now = nowISO()
  const joinedAt = existing && !existing.deletedAt ? existing.joinedAt : now
  await db.members.put({ id, name: trimmed, joinedAt, updatedAt: now })
}

/** Beim App-Start: Ist der Name dieses Geräts im Haushalt angemeldet? Sonst nachholen. */
export async function ensureMembership(db: MealMatrixDB = defaultDb): Promise<void> {
  const name = (await db.meta.get(PERSON_NAME_KEY))?.value
  if (typeof name !== 'string' || !name.trim()) return
  const existing = await db.members.get(memberId(name))
  if (!existing || existing.deletedAt) await joinHousehold(name, db)
}

/**
 * Entfernt eine Person aus der Liste (Soft-Delete, erreicht alle Geräte) – z. B. einen
 * alten Namen nach dem Umbenennen. Meldet sich ein Gerät mit dem Namen wieder an, ist sie zurück.
 */
export async function leaveHousehold(person: { id: string; name: string }, db: MealMatrixDB = defaultDb): Promise<void> {
  const existing = await db.members.get(person.id)
  if (existing?.deletedAt) return
  const now = nowISO()
  await db.members.put({ id: person.id, name: existing?.name ?? person.name, joinedAt: existing?.joinedAt ?? now, deletedAt: now, updatedAt: now })
}

export interface MemberView {
  id: string
  name: string
  /** Erste Anmeldung; fehlt bei Namen, die nur aus älteren Favoriten bekannt sind. */
  joinedAt?: string
  /** Die Person, die dieses Gerät nutzt. */
  isMe: boolean
  /** Anzahl der Rezepte mit Herz dieser Person. */
  favorites: number
}

/** Alle Personen im Haushalt: angemeldete Mitglieder plus Namen aus älteren Favoriten. Eigene Person zuerst. */
export async function listHouseholdMembers(db: MealMatrixDB = defaultDb): Promise<MemberView[]> {
  const [members, favorites, me] = await Promise.all([db.members.toArray(), db.favorites.toArray(), db.meta.get(PERSON_NAME_KEY)])
  const myId = typeof me?.value === 'string' && me.value.trim() ? memberId(me.value) : undefined
  const counts = new Map<string, number>()
  const views = new Map<string, MemberView>()
  for (const m of members) {
    if (m.deletedAt) continue
    views.set(m.id, { id: m.id, name: m.name, joinedAt: m.joinedAt, isMe: m.id === myId, favorites: 0 })
  }
  const removed = new Set(members.filter((m) => m.deletedAt).map((m) => m.id))
  for (const f of favorites) {
    if (f.deletedAt || !f.person.trim()) continue
    const id = memberId(f.person)
    if (f.favorite) counts.set(id, (counts.get(id) ?? 0) + 1)
    if (!views.has(id) && !removed.has(id)) views.set(id, { id, name: f.person.trim(), isMe: id === myId, favorites: 0 })
  }
  return [...views.values()]
    .map((v) => ({ ...v, favorites: counts.get(v.id) ?? 0 }))
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name, 'de'))
}
