import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, seedIfNeeded } from '../../db'
import { SEED_RECIPE_IDS } from '../../seed/initialData'
import { WeekPlanner } from './WeekPlanner'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seedIfNeeded(db)
})
afterEach(cleanup)

describe('WeekPlanner', () => {
  it('plant eine Mahlzeit mit Pre-Prep-Basis und Add-on ein', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    expect(await screen.findByText('KW 51')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Abend' })[0]!)

    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: SEED_RECIPE_IDS.curry } })
    const toggle = within(dialog).getByRole('switch', { name: /Vorhandene Pre-Prep-Basis verwenden \(spart 6 Min\.\)/ })
    fireEvent.click(toggle)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gebratenes Hähnchen erhöhen' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Einplanen' }))

    await waitFor(async () => {
      const meals = await db.plannedMeals.toArray()
      expect(meals).toHaveLength(1)
      expect(meals[0]).toMatchObject({ date: '2026-12-14', slot: 'dinner', usePrepBase: true, addonSelections: [{ addonId: 'cu-addon-haehnchen', servings: 1 }] })
    })
    expect(await screen.findByText(/Basis · spart 6 Min\./)).toBeTruthy()
  })
})
