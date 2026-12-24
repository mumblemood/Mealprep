import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db, setMyDiet } from '../../db'
import type { Recipe } from '../../types'
import { RecipeList } from './RecipeList'
import { RecipeLinkImport } from './RecipeLinkImport'
import { RecipeDetail } from './RecipeDetail'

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

describe('Markdown-Datei importieren', () => {
  it('öffnet den Entwurf und speichert Zutaten, Schritte und Tipps', async () => {
    const { container, unmount } = render(<RecipeList />)
    await screen.findByText('Linsen-Curry')
    const md = '# Ofengemüse\n\n## Zutatenliste\n* **400 g** Karotten\n* **Außerdem:** Olivenöl\n\n## Zubereitung\n### 1. Backen\n* 30 Minuten im Ofen backen.\n\n## Tipps & Tricks\n* **Vortag:** Schmeckt auch kalt.'
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File([md], 'ofengemuese.md')] } })
    await waitFor(() => expect(window.location.hash).toBe('#/recipes/paste'))
    unmount()

    render(<RecipeLinkImport mode="text" />)
    expect(await screen.findByDisplayValue('Ofengemüse')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /speichern/i })[0]!)
    await waitFor(async () => expect((await db.recipes.toArray()).map((r) => r.name)).toContain('Ofengemüse'))
    cleanup()

    const saved = (await db.recipes.toArray()).find((r) => r.name === 'Ofengemüse')!
    render(<RecipeDetail recipeId={saved.id} />)
    expect(await screen.findByRole('heading', { name: 'Tipps & Tricks' })).toBeTruthy()
    expect(screen.getByText('Schmeckt auch kalt.', { exact: false })).toBeTruthy()
    expect(screen.getByText('nach Bedarf')).toBeTruthy()
  })
})
