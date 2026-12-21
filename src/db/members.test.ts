import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { ensureMembership, leaveHousehold, listHouseholdMembers } from './members'
import { setPersonName } from './person'
import { mergeTables, readAllTables } from './snapshot'
import { SYNC_TABLES } from './syncAdapter'

/** Zwei Geräte eines Haushalts, die über Snapshots (wie über Supabase) abgleichen. */
let a: MealMatrixDB
let b: MealMatrixDB
const both = async () => {
  await mergeTables(b, await readAllTables(a))
  await mergeTables(a, await readAllTables(b))
}
const names = async (db: MealMatrixDB) => (await listHouseholdMembers(db)).map((m) => `${m.name}${m.isMe ? '*' : ''}`)

beforeEach(() => {
  a = new MealMatrixDB(`a-${crypto.randomUUID()}`)
  b = new MealMatrixDB(`b-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await a.delete()
  await b.delete()
})

describe('Haushaltsmitglieder', () => {
  it('meldet jedes Gerät mit seinem Namen an und zeigt alle auf allen Geräten', async () => {
    await setPersonName('Markus', a)
    await setPersonName('Anna', b)
    await both()
    expect(await names(a)).toEqual(['Markus*', 'Anna'])
    expect(await names(b)).toEqual(['Anna*', 'Markus'])
    expect(SYNC_TABLES).toContain('members')
  })

  it('zählt zwei Geräte derselben Person nur einmal', async () => {
    await setPersonName('Markus', a)
    await setPersonName(' markus ', b)
    await both()
    expect((await listHouseholdMembers(a)).map((m) => m.id)).toEqual(['markus'])
  })

  it('zeigt Namen, die nur aus Favoriten bekannt sind', async () => {
    await a.favorites.put({ id: 'lea:r1', person: 'Lea', recipeId: 'r1', favorite: true, updatedAt: '2026-12-20T10:00:00.000Z' })
    const [lea] = await listHouseholdMembers(a)
    expect(lea).toMatchObject({ name: 'Lea', isMe: false, favorites: 1 })
    expect(lea!.joinedAt).toBeUndefined()
  })

  it('entfernt einen Eintrag auf allen Geräten; meldet sich das Gerät neu an, ist er zurück', async () => {
    await setPersonName('Markus', a)
    await setPersonName('Anna', b)
    await both()
    await leaveHousehold({ id: 'anna', name: 'Anna' }, a)
    await both()
    expect(await names(b)).toEqual(['Markus'])
    await ensureMembership(b) // App-Start auf Annas Gerät
    await both()
    expect(await names(a)).toEqual(['Markus*', 'Anna'])
  })

  it('meldet bei bestehenden Installationen den schon eingetragenen Namen an', async () => {
    await a.meta.put({ key: 'personName', value: 'Markus' })
    expect(await names(a)).toEqual([])
    await ensureMembership(a)
    expect(await names(a)).toEqual(['Markus*'])
  })
})
