import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, seedIfNeeded } from '../../db'
import { setMealSlot } from '../../db/preferences'
import { SEED_RECIPE_IDS } from '../../seed/initialData'
import { RecipeDetail } from './RecipeDetail'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seedIfNeeded(db)
})
afterEach(cleanup)

describe('RecipeDetail', () => {
  it('plant das Rezept für einen Tag und eine eingeschaltete Mahlzeit ein', async () => {
    await setMealSlot('breakfast', true)
    render(<RecipeDetail recipeId={SEED_RECIPE_IDS.curry} />)
    fireEvent.click(await screen.findByRole('button', { name: /Einplanen/ }))
    const dialog = await screen.findByRole('dialog')
    const slots = within(dialog).getByRole('radiogroup', { name: 'Mahlzeit' })
    await waitFor(() => expect(within(slots).getByRole('radio', { name: 'Frühstück' })).toBeTruthy())
    expect(within(slots).queryByRole('radio', { name: 'Snack' })).toBeNull()
    fireEvent.click(within(dialog).getAllByRole('radio', { name: /Morgen/ })[0]!)
    fireEvent.click(within(slots).getByRole('radio', { name: 'Abend' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Portionen erhöhen' }))
    fireEvent.click(within(dialog).getByRole('button', { name: /Einplanen/ }))
    await waitFor(async () => {
      const meals = await db.plannedMeals.toArray()
      expect(meals).toHaveLength(1)
      expect(meals[0]).toMatchObject({ recipeId: SEED_RECIPE_IDS.curry, slot: 'dinner' })
      expect(meals[0]!.onShoppingList).toBe(false)
    })
    expect(await screen.findByRole('status')).toBeTruthy()
  })

  it('nimmt die gewählten Portionen in den Koch-Modus mit', async () => {
    render(<RecipeDetail recipeId={SEED_RECIPE_IDS.curry} />)
    const more = await screen.findByRole('button', { name: 'Mehr Portionen' })
    await waitFor(() => expect(screen.getByText('2 Portionen')).toBeTruthy())
    fireEvent.click(more)
    fireEvent.click(screen.getByRole('button', { name: /koch/i }))
    expect(location.hash).toBe(`#/recipes/${SEED_RECIPE_IDS.curry}/cook/s3`)
  })

  it('zeigt aus dem Planer geöffnet die Mengen der geplanten Mahlzeit mit Vorspeise', async () => {
    const base = { date: '2026-12-14', slot: 'dinner' as const, servings: 4, addonSelections: [], usePrepBase: false, updatedAt: '' }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'a', recipeId: SEED_RECIPE_IDS.curry },
      { ...base, id: 'b', recipeId: SEED_RECIPE_IDS.soja, starterForMealId: 'a' },
    ])
    render(<RecipeDetail recipeId={SEED_RECIPE_IDS.curry} mealId="a" />)
    const rice = (await screen.findByText('Basmatireis')).closest('li')!
    await waitFor(() => expect(rice.textContent).toContain('225 g'))
    expect(screen.getByText('4 Portionen')).toBeTruthy()
    expect(screen.getByRole('note').textContent).toContain('75 %')
  })
})
