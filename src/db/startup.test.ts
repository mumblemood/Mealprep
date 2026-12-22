import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MealMatrixDB } from './database'
import { startDatabase } from './startup'

let db: MealMatrixDB
let n = 0

beforeEach(() => {
  db = new MealMatrixDB(`startup-${n++}`)
})
afterEach(async () => {
  await db.delete()
})

const within = (p: Promise<void>, ms: number) =>
  Promise.race([p.then(() => 'fertig'), new Promise<string>((r) => setTimeout(() => r('hängt'), ms))])

describe('startDatabase', () => {
  it('wartet beim allerersten Start auf die Beispieldaten', async () => {
    await startDatabase(db).ready
    expect(await db.recipes.count()).toBeGreaterThan(0)
  })

  it('ist auf einem eingerichteten Gerät bereit, auch wenn ein anderes Fenster den Schreibzugriff blockiert', async () => {
    await startDatabase(db).settled
    // fake-indexeddb reiht alle Transaktionen hintereinander, deshalb wird der blockierte Schreibzugriff nachgebildet
    let release = () => {}
    const gate = new Promise<void>((r) => (release = r))
    const original = db.transaction.bind(db) as (...args: unknown[]) => Promise<unknown>
    vi.spyOn(db, 'transaction').mockImplementation(((...args: unknown[]) => gate.then(() => original(...args))) as never)
    const steps: string[] = []
    const second = startDatabase(db, (s) => steps.push(s))
    expect(await within(second.ready, 1000)).toBe('fertig')
    expect(await within(second.settled, 100)).toBe('hängt')
    expect(steps.at(-1)).toBe('Beispieldaten')
    release()
    await second.settled
    expect(steps.at(-1)).toBe('Haushalt')
  })
})
