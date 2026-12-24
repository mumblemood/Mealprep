import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db, setMyDiet } from '../../db'
import type { Recipe } from '../../types'
import { RecipeList } from './RecipeList'

const recipe = (id: string, name: string, tags: string[]): Recipe => ({
  id, name, description: '', baseDiet: 'vegetarian', servings: 2, tags, ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '2026-12-01T00:00:00.000Z',
})

beforeEach(async () => {
  sessionStorage.clear()
  await db.delete()
  await db.open()
  await db.recipes.bulkPut([recipe('a', 'Linsen-Curry', ['Vegetarisch', 'Curry']), recipe('b', 'Butter-Chicken', ['Original mit Fleisch', 'Curry'])])
})
afterEach(cleanup)

describe('Rezeptbibliothek mit Ernährungs-Vorfilter', () => {
  it('zeigt nur Passendes und lässt sich für die Sitzung abwählen', async () => {
    await setMyDiet('vegetarian')
    render(<RecipeList />)
    expect(await screen.findByText('Linsen-Curry')).toBeTruthy()
    expect(screen.queryByText('Butter-Chicken')).toBeNull()
    expect(screen.getByText('1 Gericht')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Nur vegetarisch' }))
    expect(await screen.findByText('Butter-Chicken')).toBeTruthy()

    // Neue Wahl in den Optionen greift wieder
    await setMyDiet('vegan')
    await waitFor(() => expect(screen.queryByText('Linsen-Curry')).toBeNull())
  })

  it('zeigt ohne Vorfilter alles und keinen Chip', async () => {
    render(<RecipeList />)
    expect(await screen.findByText('Butter-Chicken')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nur vegetarisch' })).toBeNull()
  })
})
