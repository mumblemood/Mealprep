import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db, seedIfNeeded } from '../../db'
import { SEED_PREP_IDS } from '../../seed/initialData'
import { PrepVault } from './PrepVault'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seedIfNeeded(db)
})
afterEach(cleanup)

describe('PrepVault', () => {
  it('zeigt die Seed-Basen und passt Portionen per Button an', async () => {
    render(<PrepVault />)
    expect(await screen.findByText('Kürbiscreme')).toBeTruthy()
    expect(screen.getByText('Pilz-Matsch')).toBeTruthy()
    expect(screen.getByText('bald verbrauchen')).toBeTruthy()

    const card = screen.getByText('Kürbiscreme').closest('article')!
    fireEvent.click(card.querySelector('[aria-label="Eine Portion hinzufügen"]')!)
    await waitFor(async () => expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.portionsAvailable).toBe(3))
  })
})
