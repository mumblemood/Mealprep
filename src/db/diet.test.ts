import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { getMyDiet, setMyDiet } from './diet'
import { setPersonName } from './person'
import { getDefaultServings, setDefaultServings } from './preferences'

let db: MealMatrixDB
beforeEach(() => {
  db = new MealMatrixDB(`diet-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('Ernährungs-Vorfilter pro Person', () => {
  it('ohne Namen nur auf diesem Gerät, geht beim Eintragen auf die Person über', async () => {
    expect(await getMyDiet(db)).toBe('all')
    await setMyDiet('vegetarian', db)
    expect(await db.settings.count()).toBe(0)

    await setPersonName('Alex', db)
    expect(await getMyDiet(db)).toBe('vegetarian')
    expect(await db.settings.get('person:alex')).toMatchObject({ diet: 'vegetarian' })
  })

  it('gilt nur für die eigene Person und lässt die Haushalts-Einstellungen in Ruhe', async () => {
    await setDefaultServings(4, db)
    await setPersonName('Alex', db)
    await setMyDiet('vegan', db)
    await setPersonName('Robin', db)
    expect(await getMyDiet(db)).toBe('all')
    await setPersonName(' alex', db)
    expect(await getMyDiet(db)).toBe('vegan')
    expect(await getDefaultServings(db)).toBe(4)
  })

  it('überschreibt eine schon synchronisierte Wahl der Person nicht', async () => {
    await db.settings.put({ id: 'person:alex', diet: 'vegan', updatedAt: '2026-12-01T00:00:00.000Z' })
    await setMyDiet('vegetarian', db)
    await setPersonName('Alex', db)
    expect(await getMyDiet(db)).toBe('vegan')
  })
})
