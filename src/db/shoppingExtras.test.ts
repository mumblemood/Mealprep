import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { addShoppingPhoto, addShoppingTexts, deleteShoppingExtras, editShoppingExtra, listShoppingExtras, updateShoppingExtra } from './shoppingExtras'

let db: MealMatrixDB

beforeEach(async () => {
  db = new MealMatrixDB(`test-extras-${Math.random()}`)
  await db.open()
})
afterEach(async () => {
  await db.delete()
})

describe('eigene Einkaufslisten-Einträge', () => {
  it('legt pro Zeile einen Artikel an und entfernt Aufzählungszeichen', async () => {
    const added = await addShoppingTexts('Spülmittel\n- 2 Zitronen\n\n• Kaffee', db)
    expect(added.map((e) => e.text)).toEqual(['Spülmittel', 'Zitronen', 'Kaffee'])
    expect(added[1]).toMatchObject({ amount: 2 })
    expect(added[1]!.unit).toBeUndefined()
    expect((await listShoppingExtras(db)).map((e) => e.text)).toEqual(['Spülmittel', 'Zitronen', 'Kaffee'])
  })

  it('übernimmt eine ausdrücklich angegebene Menge und Einheit', async () => {
    const [a] = await addShoppingTexts('Hackfleisch', db, {
      amount: 500,
      unit: 'gramm',
    })
    expect(a).toMatchObject({ text: 'Hackfleisch', amount: 500, unit: 'g' })
  })

  it('bearbeitet Text und Menge und kann die Menge wieder entfernen', async () => {
    const [a] = await addShoppingTexts('2 Zitronen', db)
    const before = a!.updatedAt
    await new Promise((r) => setTimeout(r, 2))
    await editShoppingExtra(a!.id, { text: 'Limetten', amount: 4, unit: 'Stück' }, db)
    let stored = (await db.shoppingExtras.get(a!.id))!
    expect(stored).toMatchObject({ text: 'Limetten', amount: 4, unit: 'Stk' })
    expect(stored.updatedAt > before).toBe(true)
    await editShoppingExtra(a!.id, { text: 'Limetten' }, db)
    stored = (await db.shoppingExtras.get(a!.id))!
    expect(stored.amount).toBeUndefined()
    expect(stored.unit).toBeUndefined()
  })

  it('ignoriert leere Eingaben', async () => {
    expect(await addShoppingTexts('   \n ', db)).toEqual([])
  })

  it('sortiert Abgehaktes nach unten und setzt updatedAt neu', async () => {
    const [a] = await addShoppingTexts('Milch\nBrot', db)
    const before = (await db.shoppingExtras.get(a!.id))!.updatedAt
    await new Promise((r) => setTimeout(r, 5))
    await updateShoppingExtra(a!.id, { checked: true }, db)
    const list = await listShoppingExtras(db)
    expect(list.map((e) => e.text)).toEqual(['Brot', 'Milch'])
    expect(list[1]!.updatedAt > before).toBe(true)
  })

  it('löscht weich und verwirft das Foto', async () => {
    const photo = await addShoppingPhoto('data:image/jpeg;base64,AAAA', 'Zettel', db)
    await deleteShoppingExtras([photo.id], db)
    expect(await listShoppingExtras(db)).toEqual([])
    const stored = await db.shoppingExtras.get(photo.id)
    expect(stored?.deletedAt).toBeTruthy()
    expect(stored?.photo).toBeUndefined()
  })
})

describe('Standard-Portionen (Haushalt)', () => {
  it('speichert synchronisiert mit updatedAt und begrenzt den Wert', async () => {
    const { getDefaultServings, setDefaultServings } = await import('./preferences')
    expect(await getDefaultServings(db)).toBe(2)
    expect(await setDefaultServings(40, db)).toBe(12)
    const row = await db.settings.get('household')
    expect(row).toMatchObject({ id: 'household', defaultServings: 12 })
    expect(row?.updatedAt).toBeTruthy()
    const { SYNC_TABLES } = await import('./syncAdapter')
    expect(SYNC_TABLES).toContain('settings')
  })
})
