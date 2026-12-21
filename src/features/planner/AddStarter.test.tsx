import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db } from '../../db'
import type { Recipe } from '../../types'
import { WeekPlanner } from './WeekPlanner'

const recipe = (id: string, name: string, tags: string[]): Recipe => ({
  id,
  name,
  description: '',
  baseDiet: 'vegetarian',
  servings: 2,
  tags,
  ingredients: [],
  optionalAddons: [],
  usablePrepBases: [],
  steps: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
})

beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.recipes.bulkPut([
    recipe('t-lasagne', 'Gemüse-Lasagne', ['Hauptgericht']),
    recipe('t-soup', 'Kürbissuppe', ['Suppe']),
    recipe('t-curry', 'Linsen-Curry', ['Curry']),
  ])
  await db.plannedMeals.put({ id: 'p1', date: '2026-12-15', slot: 'dinner', recipeId: 't-lasagne', servings: 3, addonSelections: [], usePrepBase: false, updatedAt: '2026-12-01T00:00:00.000Z' })
})
afterEach(cleanup)

describe('Vorspeise im Planer', () => {
  it('fügt eingerückt eine Vorspeise hinzu; Filter „Nur Vorspeisen“ ist abwählbar', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Vorspeise zu Gemüse-Lasagne hinzufügen' }))

    const dialog = await screen.findByRole('dialog', { name: 'Vorspeise hinzufügen' })
    const filter = within(dialog).getByRole('button', { name: /Nur Vorspeisen/ })
    expect(filter.getAttribute('aria-pressed')).toBe('true')
    expect(within(dialog).getByText('Kürbissuppe')).toBeTruthy()
    expect(within(dialog).queryByText('Linsen-Curry')).toBeNull()

    fireEvent.click(filter)
    fireEvent.click(await within(dialog).findByRole('button', { name: /Linsen-Curry/ }))

    const nested = await screen.findByLabelText('Vorspeise zu Gemüse-Lasagne')
    expect(within(nested).getByText('Linsen-Curry')).toBeTruthy()
    expect(within(nested).getByText(/Vorspeise · 3 Port\./)).toBeTruthy()
    await waitFor(async () => expect((await db.plannedMeals.get('p1'))?.menuId).toBeUndefined())
    expect(screen.queryByRole('button', { name: 'Vorspeise zu Gemüse-Lasagne hinzufügen' })).toBeNull()
    expect(await db.menus.count()).toBe(0)
  })
})
