import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, setMyDiet } from '../../db'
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

  it('bietet die Vorspeise auch bei Einträgen ohne Rezept an, auch frei eingetragen', async () => {
    await db.plannedMeals.put({ id: 'p2', date: '2026-12-16', slot: 'dinner', recipeId: '', custom: { name: 'Raclette', ingredients: [] }, servings: 4, addonSelections: [], usePrepBase: false, updatedAt: '2026-12-01T00:00:00.000Z' })
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Vorspeise zu Raclette hinzufügen' }))
    const dialog = await screen.findByRole('dialog', { name: 'Vorspeise hinzufügen' })
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Rezept suchen' }), { target: { value: 'Feldsalat' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /„Feldsalat“ nur eintragen/ }))
    const nested = await screen.findByLabelText('Vorspeise zu Raclette')
    expect(within(nested).getByText('Feldsalat')).toBeTruthy()
    expect(within(nested).getByText(/Vorspeise · 4 Port\./)).toBeTruthy()
  })

  it('öffnet über „Rezept“ die Rezeptansicht statt des Kochmodus', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Rezept öffnen: Gemüse-Lasagne' }))
    await waitFor(() => expect(window.location.hash).toBe('#/recipes/t-lasagne/meal/p1'))
  })
})

describe('Ernährungs-Vorfilter im Planer', () => {
  it('filtert nur die Auswahl – Geplantes bleibt sichtbar', async () => {
    await db.recipes.bulkPut([recipe('t-lasagne', 'Hack-Lasagne', ['Original mit Fleisch']), recipe('t-ramen', 'Schweine-Ramen', ['Original mit Fleisch', 'Suppe'])])
    await setMyDiet('vegetarian')
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Vorspeise zu Hack-Lasagne hinzufügen' }))
    const dialog = await screen.findByRole('dialog', { name: 'Vorspeise hinzufügen' })
    await waitFor(() => expect(within(dialog).queryByText('Schweine-Ramen')).toBeNull())
    expect(within(dialog).getByText('Kürbissuppe')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Alle' }))
    expect(within(dialog).getByText('Schweine-Ramen')).toBeTruthy()
  })
})
