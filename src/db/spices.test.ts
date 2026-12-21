import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MealMatrixDB } from './database'
import { addRestockToShopping, addSpices, deleteSpice, editSpice, listSpices, setSpiceStock } from './spices'
import { listShoppingExtras } from './shoppingExtras'

let db: MealMatrixDB
beforeEach(() => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('Gewürzregal-Repository', () => {
  it('trägt ein, überspringt Dubletten und listet alphabetisch', async () => {
    const first = await addSpices('Zimt, kurkuma', db)
    expect(first.added.map((s) => s.name)).toEqual(['Zimt', 'Kurkuma'])
    const second = await addSpices('KURKUMA\nAnis', db)
    expect(second.existing).toEqual(['Kurkuma'])
    expect((await listSpices(db)).map((s) => s.name)).toEqual(['Anis', 'Kurkuma', 'Zimt'])
  })

  it('löscht weich und holt ein gelöschtes Gewürz mit derselben ID zurück', async () => {
    const [zimt] = (await addSpices('Zimt', db)).added
    await setSpiceStock(zimt!.id, 'empty', db)
    await deleteSpice(zimt!.id, db)
    expect(await listSpices(db)).toEqual([])
    const [back] = (await addSpices('zimt', db)).added
    expect(back!.id).toBe(zimt!.id)
    expect(back!.stock).toBe('full')
    expect(back!.deletedAt).toBeUndefined()
  })

  it('verhindert Umbenennen auf einen vorhandenen Namen', async () => {
    const { added } = await addSpices('Zimt, Anis', db)
    expect(await editSpice(added[1]!.id, { name: 'zimt' }, db)).toBe(false)
    expect(await editSpice(added[1]!.id, { name: 'Sternanis', note: 'ganz' }, db)).toBe(true)
    expect((await db.spices.get(added[1]!.id))!.note).toBe('ganz')
  })

  it('setzt leere Gewürze einmalig auf die Einkaufsliste', async () => {
    const { added } = await addSpices('Zimt, Anis, Salz', db)
    await setSpiceStock(added[0]!.id, 'empty', db)
    await setSpiceStock(added[1]!.id, 'low', db)
    expect(await addRestockToShopping(db)).toEqual(['Anis', 'Zimt'])
    expect(await addRestockToShopping(db)).toEqual([])
    expect((await listShoppingExtras(db)).map((e) => e.text).sort()).toEqual(['Anis', 'Zimt'])
  })
})
